/**
 * Mi casita (`home`, modal): the door of the player's little house. Hello with the avatar as it is
 * dressed now; big doors to Ropa and the Mochila; Decorar is "Próximamente"; the saved looks
 * (tap one to put it on at once, `wearOutfit`).
 */
import { badges } from '../../core/selectors';
import type { EquippedOutfit, SavedOutfit } from '../../core/types';
import { OUTFIT_SLOTS } from '../../core/types';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { Badge, Button, Icon, Panel, cx, toast, uiSound, type IconName, type Tone } from '../kit';
import './Home.css';

const sameOutfit = (a: EquippedOutfit, b: EquippedOutfit): boolean => OUTFIT_SLOTS.every(s => (a[s] ?? null) === (b[s] ?? null));

function Door({ icon, tone, label, hint, count, soon, onClick }: { icon: IconName; tone: Tone; label: string; hint: string; count?: number; soon?: boolean; onClick?: () => void }) {
  return (
    <button type="button" class={cx('s-home__door', `tone-${tone}`, soon && 'is-soon')} onClick={() => { if (soon) { uiSound('error'); toast({ text: '¡Pronto podrás decorar tu casita!', icon: 'sofa', tone: 'peach', id: 'home-soon' }); return; } uiSound('tap'); onClick?.(); }}
      aria-label={soon ? `${label}: próximamente` : label}>
      <span class="s-home__door-icon" aria-hidden="true"><Icon name={icon} size={46} /></span>
      <span class="s-home__door-label">{label}</span>
      {soon ? <span class="s-home__soon">Próximamente</span> : <span class="s-home__door-hint">{hint}</span>}
      {count ? <Badge count={count} class="s-home__door-badge" /> : null}
    </button>
  );
}

function LookButton({ look, index, on, onWear }: { look: SavedOutfit; index: number; on: boolean; onWear: () => void }) {
  const profile = useProfile();
  const thumb = useThumb(profile ? { kind: 'avatar', avatar: profile.avatar, outfit: look.outfit, pose: 'full', size: 112 } : null);
  return (
    <button type="button" class={cx('s-home__look', on && 'is-on')} onClick={onWear} aria-pressed={on} aria-label={`Ponerme el look ${index + 1}`}
      style={{ animationDelay: `${index * 50}ms` }}>
      <span class="s-home__look-pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="t-thumb-wait" />}</span>
      <span class="s-home__look-num">{on ? <><Icon name="check" size={16} mono />Puesto</> : `Look ${index + 1}`}</span>
    </button>
  );
}

function HomeScreen({ close }: ScreenComponentProps<'home'>) {
  const app = useApp();
  const pid = useProfileId();
  const profile = useProfile();
  const b = useSave((s, env) => (pid ? badges(s, env, pid) : null), [pid]);
  const me = useThumb(profile ? { kind: 'avatar', avatar: profile.avatar, outfit: profile.outfit, pose: 'bust', size: 120 } : null);
  if (!profile) return null;
  const looks = profile.savedOutfits;

  const wear = (i: number): void => {
    if (sameOutfit(looks[i].outfit, profile.outfit)) { uiSound('tap'); return; }
    if (!app.ok(app.actions.wearOutfit(i))) return;
    app.audio.sfx('equip');
    toast({ text: `¡Listo! Ya traes tu look ${i + 1}`, icon: 'outfits', tone: 'berry', id: 'home-look', duration: 2200 });
  };

  return (
    <Panel title="Mi casita" icon="home" iconTone="peach" onClose={close} class="s-home">
      <section class="s-home__hello">
        <span class="s-home__me">{me ? <img src={me} alt="" draggable={false} /> : <span class="t-thumb-wait" />}</span>
        <div class="s-home__hello-text">
          <p class="s-home__hi">¡Hola, {profile.name}!</p>
          <p class="s-home__sub">¿Qué quieres hacer en tu casita?</p>
        </div>
      </section>

      <div class="s-home__doors">
        <Door icon="outfits" tone="berry" label="Ropa" hint="Cámbiate de ropa" count={b?.wardrobe || undefined} onClick={() => app.ui.open('wardrobe', {})} />
        <Door icon="bag" tone="honey" label="Mochila" hint="Tus cosas" count={b?.boxes || undefined} onClick={() => app.ui.open('bag', {})} />
        <Door icon="sofa" tone="sky" label="Decorar" hint="Muebles y más" soon />
      </div>

      <section class="s-home__looks" aria-label="Mis looks">
        <h3 class="s-home__h"><Icon name="heart" size={26} />Mis looks</h3>
        {looks.length ? (
          <div class="s-home__look-row u-no-scrollbar">
            {looks.map((l, i) => <LookButton key={i} look={l} index={i} on={sameOutfit(l.outfit, profile.outfit)} onWear={() => wear(i)} />)}
          </div>
        ) : (
          <div class="s-home__nolooks">
            <p>Arma un look en Ropa y guárdalo. Aquí te lo pones con un toque.</p>
            <Button variant="secondary" size="sm" icon="outfits" onClick={() => app.ui.open('wardrobe', { slot: 'looks' })}>Ir a Ropa</Button>
          </div>
        )}
      </section>
    </Panel>
  );
}

defineScreen({ id: 'home', layout: 'modal', component: HomeScreen });
