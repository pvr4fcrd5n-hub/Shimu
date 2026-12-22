/**
 * Globo de Capitán Brisa (`map`, full): every island as a big postcard. Open → Volar, current →
 * Estás aquí, locked → stars missing with a bar, soon → Próximamente, out of season → when it returns.
 */
import { useEffect, useRef } from 'preact/hooks';
import { islandList, type IslandInfo } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfile, useProfileId, useSave, useThumb } from '../app/context';
import { AvatarFrame, Button, Chip, Icon, Panel, ProgressBar, cx, formatNumber, uiSound } from '../kit';
import { IslandArt } from './map/IslandArt';
import { monthDay, worked } from './quests/shared';
import './Map.css';

function MapScreen({ props, close }: ScreenComponentProps<'map'>) {
  const pid = useProfileId();
  const profile = useProfile();
  const islands = useSave((s, env) => (pid ? islandList(s, env, pid) : []), [pid]);
  const brisa = useThumb({ kind: 'npc', npc: 'brisa', size: 160 });
  if (!profile) return null;
  const openCount = islands.filter(i => i.state === 'open' && !i.current).length;
  return (
    <Panel
      title="¡A volar!"
      icon="balloon"
      iconTone="sky"
      onClose={close}
      class="s-map"
      headerExtra={<Chip icon="star" value={profile.wallet.stars} label="Estrellas" size="sm" fxTarget="star" />}
    >
      <div class="s-map__captain">
        <AvatarFrame src={brisa} label="Capitán Brisa" size={68} tone="sky" class="s-map__brisa" />
        <p class="s-map__say">
          <b>Capitán Brisa</b>
          {openCount ? '¡Viento a favor! Elige una isla y despegamos.' : 'Junta estrellas haciendo tus tareas y abrimos nuevas islas.'}
        </p>
      </div>
      <div class="s-map__grid">
        {islands.map((isl, i) => <IslandCard key={isl.id} isl={isl} index={i} marked={isl.id === props.mark && !isl.current} />)}
      </div>
    </Panel>
  );
}

function IslandCard({ isl, index, marked }: { isl: IslandInfo; index: number; marked: boolean }) {
  const app = useApp();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (marked) ref.current?.scrollIntoView({ block: 'center' }); }, []);
  const fly = (): void => {
    if (!worked(app, app.actions.travel(isl.id))) return;
    app.ui.home();
  };
  const shake = (): void => {
    const el = ref.current;
    if (!el) return;
    uiSound('error');
    el.classList.remove('is-shake');
    void el.offsetWidth;
    el.classList.add('is-shake');
  };
  const have = Math.max(0, isl.stars - isl.starsMissing);
  const state = isl.current ? 'current' : isl.state;
  return (
    <article ref={ref} class={cx('s-map__card', `is-${state}`, marked && 'is-marked')} style={{ animationDelay: `${index * 60}ms` }} aria-label={isl.name}>
      <div class="s-map__pic" onClick={isl.state === 'locked' ? shake : undefined}>
        <IslandArt id={isl.id} accent={isl.accent} />
        {(isl.state === 'locked' || isl.state === 'soon') && <span class="s-map__clouds" aria-hidden="true" />}
        {marked && <span class="s-map__here s-map__story"><Icon name="lighthouse" size={22} />La historia sigue aquí</span>}
        {isl.state === 'locked' && <span class="s-map__lock" aria-hidden="true"><Icon name="lock" size={36} /></span>}
        {isl.state === 'soon' && <span class="s-map__ribbon">Próximamente</span>}
        {isl.current && <span class="s-map__here"><Icon name="pin" size={22} />Estás aquí</span>}
        {isl.state === 'open' && !isl.visited && !isl.current && !marked && <span class="s-map__new">¡Nueva!</span>}
      </div>
      <div class="s-map__info">
        <h3 class="s-map__name">{isl.name}</h3>
        <p class="s-map__tag">{isl.tagline}</p>
        <div class="s-map__act">
          {isl.current ? (
            <p class="s-map__note is-here"><Icon name="check" size={24} />Ya estás en esta isla.</p>
          ) : isl.state === 'open' ? (
            <Button variant="primary" size="lg" icon="balloon" onClick={fly} block>Volar</Button>
          ) : isl.state === 'locked' ? (
            <div class="s-map__need">
              <p class="s-map__note"><Icon name="star" size={24} />Te faltan <b>{formatNumber(isl.starsMissing)}</b> estrellas</p>
              <ProgressBar value={have} max={isl.stars} tone="honey" size="sm" valueText={`${formatNumber(have)}/${formatNumber(isl.stars)}`} ariaLabel="Estrellas para abrirla" />
            </div>
          ) : isl.state === 'soon' ? (
            <p class="s-map__note"><Icon name="sparkle" size={24} />El Capitán está preparando este viaje.</p>
          ) : (
            <p class="s-map__note"><Icon name="calendar" size={24} />
              {isl.season ? `Abre del ${monthDay(isl.season.from)} al ${monthDay(isl.season.to)}.` : 'Ahorita está cerrada. ¡Vuelve pronto!'}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

defineScreen({ id: 'map', layout: 'full', component: MapScreen });
