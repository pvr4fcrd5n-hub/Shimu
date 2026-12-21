/**
 * Zona de papás (`parent`, full): the one area for the adult. A PIN gate first (create one on the
 * first visit, then a 3-step welcome); then nine pages: Inicio, Tareas, Estudio, Aprobar, Premios,
 * Cartas, Jugadores, Opciones, Respaldo, and Familia (the family cloud) only when this site offers
 * the cloud or the device is linked. Phone: washi tabs under the title. Tablet: a side rail.
 *
 * The unlock lives in this component only: closing the screen (or reopening it) always asks for
 * the PIN again, and so does coming back to the app after a few minutes away.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { approvals, premiosToDeliver } from '../../core/selectors';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useSave } from '../app/context';
import { Badge, Icon, IconButton, Panel, Tabs, cx, uiSound, type IconName } from '../kit';
import { notify, type PageIntent, type ParentPage } from './parent/common';
import { Gate } from './parent/Gate';
import { Welcome } from './parent/Welcome';
import { HomePage } from './parent/HomePage';
import { TasksPage } from './parent/TasksPage';
import { StudyPage } from './parent/StudyPage';
import { ApprovalsPage } from './parent/ApprovalsPage';
import { PremiosPage } from './parent/PremiosPage';
import { LettersPage } from './parent/LettersPage';
import { PlayersPage } from './parent/PlayersPage';
import { OptionsPage } from './parent/OptionsPage';
import { BackupPage } from './parent/BackupPage';
import { FamilyPage } from './parent/FamilyPage';
import { useCloudOffer } from '../cloud/useCloud';
import { pickerScreen } from '../cloud/launch';
import './Parent.css';

/** Away from the app this long (ms) → the PIN is asked again. */
const RELOCK_AFTER = 2 * 60 * 1000;

const NAV: { id: ParentPage; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Inicio', icon: 'home' },
  { id: 'tasks', label: 'Tareas', icon: 'quests' },
  { id: 'study', label: 'Estudio', icon: 'estudio' },
  { id: 'approvals', label: 'Aprobar', icon: 'check' },
  { id: 'premios', label: 'Premios', icon: 'coupon' },
  { id: 'letters', label: 'Cartas', icon: 'mail' },
  { id: 'players', label: 'Jugadores', icon: 'hug' },
  { id: 'family', label: 'Familia', icon: 'cloud' },
  { id: 'options', label: 'Opciones', icon: 'settings' },
  { id: 'backup', label: 'Respaldo', icon: 'save' },
];

function ParentScreen({ props, close }: ScreenComponentProps<'parent'>) {
  const app = useApp();
  const hasPin = useSave(save => save.family.pin !== null);
  const setupDone = useSave(save => save.family.setupDone);
  const [unlocked, setUnlocked] = useState(false);
  const [page, setPage] = useState<ParentPage>(props.page ?? 'home');
  const [intent, setIntent] = useState<PageIntent>({ key: 0 });
  const bodyRef = useRef<HTMLDivElement>(null);

  // the PIN was cleared (forgot → reset, a restored backup without one): lock again
  useEffect(() => { if (!hasPin) setUnlocked(false); }, [hasPin]);

  // leaving the app for a while locks the zone again
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = (): void => {
      if (document.visibilityState === 'hidden') hiddenAt = performance.now();
      else if (hiddenAt && performance.now() - hiddenAt > RELOCK_AFTER) setUnlocked(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const go = (p: ParentPage, extra: Omit<PageIntent, 'key'> = {}): void => {
    setPage(p);
    setIntent(i => ({ ...extra, key: i.key + 1 }));
    const body = bodyRef.current?.closest('.k-panel')?.querySelector('.k-panel__body');
    if (body) body.scrollTop = 0;
  };

  // closing with nobody playing (a player was deleted): back to the picker, like at launch
  const exit = (): void => {
    const save = app.game.store.get();
    const below = app.ui.get().stack.slice(0, -1).map(e => e.id);
    if (save.activeProfile || below.includes('title') || below.includes('creator')) { close(); return; }
    app.ui.home();
    app.ui.open(pickerScreen(app), {});
  };

  // phone tabs scroll sideways: keep the current one in view (e.g. after "Carta" on Inicio)
  useEffect(() => {
    const tab = document.getElementById(`s-parent-tab-${page}`);
    const row = tab?.closest('.k-tabs') as HTMLElement | null;
    if (!tab || !row || row.scrollWidth <= row.clientWidth) return;
    const left = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [page, unlocked, setupDone]);

  // soft fade on the side where more tabs wait, so a child or parent sees the row scrolls
  useEffect(() => {
    const row = document.getElementById(`s-parent-tab-${page}`)?.closest('.k-tabs') as HTMLElement | null;
    if (!row) return;
    const mark = (): void => {
      row.dataset.moreL = row.scrollLeft > 6 ? '1' : '0';
      row.dataset.moreR = row.scrollLeft + row.clientWidth < row.scrollWidth - 6 ? '1' : '0';
    };
    mark();
    row.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', mark);
    return () => { row.removeEventListener('scroll', mark); window.removeEventListener('resize', mark); };
  }, [page, unlocked, setupDone]);

  const pending = useSave(save => approvals(save).length);
  const toDeliver = useSave(save => premiosToDeliver(save).length);
  const counts: Partial<Record<ParentPage, number>> = { approvals: pending, premios: toDeliver };
  // family cloud: one same-origin ping once the zone is unlocked; "Familia" only when offered or linked
  const cloudShown = useCloudOffer(unlocked && hasPin);
  const nav = NAV.filter(n => n.id !== 'family' || cloudShown);

  if (!unlocked || !hasPin) {
    return <Gate hasPin={hasPin} setupDone={setupDone} onClose={exit} onUnlock={() => setUnlocked(true)} />;
  }

  if (!setupDone) {
    return (
      <Panel title="Zona de papás" icon="parent" iconTone="honey" onClose={exit} class="s-parent is-welcome">
        <Welcome onDone={() => { go('home'); }} />
      </Panel>
    );
  }

  const lock = (): void => {
    uiSound('close');
    setUnlocked(false);
    notify({ text: 'Zona de papás cerrada con llave', icon: 'lock', tone: 'honey' });
  };

  return (
    <Panel
      title="Zona de papás"
      icon="parent"
      iconTone="honey"
      onClose={exit}
      class="s-parent"
      headerExtra={<IconButton icon="lock" label="Cerrar con llave" size="sm" onClick={lock} sound={false} />}
      tabs={
        <Tabs
          class="s-parent__tabs"
          label="Secciones"
          tone="honey"
          items={nav.map(n => ({ id: n.id, label: n.label, icon: n.icon, count: counts[n.id] || undefined }))}
          value={page}
          onChange={p => go(p)}
          idBase="s-parent"
        />
      }
    >
      <div class="s-parent__layout" ref={bodyRef}>
        <nav class="s-parent__rail" aria-label="Secciones">
          {nav.map(n => (
            <button
              key={n.id}
              type="button"
              class={cx('s-parent__rail-btn', page === n.id && 'is-on')}
              aria-current={page === n.id ? 'page' : undefined}
              onClick={() => { if (page !== n.id) { uiSound('tap'); go(n.id); } }}
            >
              <Icon name={n.icon} size={28} />
              <span>{n.label}</span>
              {counts[n.id] ? <Badge count={counts[n.id]} class="s-parent__rail-badge" /> : null}
            </button>
          ))}
        </nav>
        <div class="s-parent__page" key={page} role="tabpanel" id={`s-parent-panel-${page}`} aria-labelledby={`s-parent-tab-${page}`}>
          {page === 'home' && <HomePage go={go} cloud={cloudShown} />}
          {page === 'tasks' && <TasksPage intent={intent} />}
          {page === 'study' && <StudyPage />}
          {page === 'approvals' && <ApprovalsPage />}
          {page === 'premios' && <PremiosPage intent={intent} />}
          {page === 'letters' && <LettersPage intent={intent} />}
          {page === 'players' && <PlayersPage />}
          {page === 'family' && <FamilyPage />}
          {page === 'options' && <OptionsPage />}
          {page === 'backup' && <BackupPage status={app.game.status} />}
        </div>
      </div>
    </Panel>
  );
}

defineScreen({ id: 'parent', layout: 'full', ownsRewards: true, component: ParentScreen });
