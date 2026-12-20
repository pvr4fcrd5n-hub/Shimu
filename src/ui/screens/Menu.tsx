/**
 * Menu (`menu`, modal), behind the avatar in the HUD: who is playing (level, experiencia, racha),
 * the next level gift to look forward to, and three big rows: Cambiar de jugador, Ajustes, Zona de papás.
 */
import { hud, nextLevelGift } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Icon, Panel, ProgressBar, cx, formatNumber, uiSound, type IconName, type Tone } from '../kit';
import './Menu.css';

function Row({ icon, tone, label, hint, onClick }: { icon: IconName; tone: Tone; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" class="mn-row" onClick={() => { uiSound('tap'); onClick(); }}>
      <span class={cx('mn-row__icon', `tone-${tone}`)} aria-hidden="true"><Icon name={icon} size={34} /></span>
      <span class="mn-row__text">
        <span class="mn-row__label">{label}</span>
        {hint && <span class="mn-row__hint">{hint}</span>}
      </span>
      <Icon name="next" size={26} mono class="mn-row__go" />
    </button>
  );
}

function MenuScreen({ close }: ScreenComponentProps<'menu'>) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((save, env) => (pid ? hud(save, env, pid) : null), [pid]);
  const others = useSave(save => save.order.length - 1);
  const gift = useSave((save, env) => (pid ? nextLevelGift(save, env, pid) : null), [pid]);
  const giftThumb = useThumb(gift ? { kind: 'item', item: gift.item, size: 128 } : null);
  const thumb = useThumb(info ? { kind: 'avatar', avatar: info.profile.avatar, outfit: info.profile.outfit, pose: 'bust', size: 192 } : null);

  const lv = info?.level;
  const s = info?.streak;
  return (
    <Panel title="Menú" icon="home" iconTone="lilac" onClose={close} class="mn-panel">
      {info && lv && (
        <section class="mn-me" aria-label="Tu progreso">
          <AvatarFrame src={thumb} size={92} tone="lilac" level={lv.level} class="mn-me__pic">
            <span class="mn-me__initial">{info.profile.name.slice(0, 1).toUpperCase()}</span>
          </AvatarFrame>
          <div class="mn-me__info">
            <p class="mn-me__name">{info.profile.name}</p>
            {lv.max ? (
              <p class="mn-me__line">¡Llegaste al nivel más alto!</p>
            ) : (
              <>
                <ProgressBar value={lv.into} max={lv.needed} tone="lilac" size="md" ariaLabel="Experiencia para el siguiente nivel" />
                <p class="mn-me__line">Te faltan <b>{formatNumber(Math.max(0, lv.needed - lv.into))}</b> de experiencia para el nivel {lv.level + 1}</p>
              </>
            )}
            {s && (
              <p class="mn-me__chips">
                <span class="mn-tag tone-peach"><Icon name="streak" size={22} />{s.current === 0 ? '¡Empieza tu racha hoy!' : s.current === 1 ? '1 día seguido' : `${s.current} días seguidos`}</span>
                {s.freezes > 0 && <span class="mn-tag tone-sky"><Icon name="freeze" size={22} />{s.freezes === 1 ? '1 Comodín' : `${s.freezes} Comodines`}</span>}
              </p>
            )}
          </div>
        </section>
      )}
      {gift && lv && (
        <section class="mn-gift" aria-label="Tu próximo regalo de nivel">
          <span class="mn-gift__pic" aria-hidden="true">{giftThumb ? <img src={giftThumb} alt="" /> : <Icon name="gift" size={36} />}</span>
          <p class="mn-gift__text">
            <span class="mn-gift__eyebrow">Regalo del nivel {gift.level}</span>
            <b class="mn-gift__name">{gift.name}</b>
            <span class="mn-gift__left">{gift.level - lv.level === 1 ? '¡Te falta 1 nivel!' : `Te faltan ${gift.level - lv.level} niveles`}</span>
          </p>
        </section>
      )}
      <nav class="mn-rows" aria-label="Opciones">
        <Row icon="swap" tone="sky" label="Cambiar de jugador" hint={others > 0 ? '¿Le toca a alguien más?' : 'Crea otro jugador'}
          onClick={() => app.ui.replace('title', { reason: 'switch' })} />
        <Row icon="settings" tone="lilac" label="Ajustes" hint="Sonido, voz e imagen" onClick={() => app.ui.open('settings', {})} />
        <Row icon="parent" tone="honey" label="Zona de papás" hint="Solo para adultos" onClick={() => app.ui.open('parent', {})} />
      </nav>
    </Panel>
  );
}

defineScreen({ id: 'menu', layout: 'modal', component: MenuScreen });
