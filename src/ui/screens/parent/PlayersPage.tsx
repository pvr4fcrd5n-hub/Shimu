/**
 * Jugadores: each child's card with rename (`renameProfile`), a new look (opens `creator` with the
 * profile) and delete (`deleteProfile`) behind a typed confirmation: the parent types the name.
 */
import { useEffect, useState } from 'preact/hooks';
import { grapes, profileList, type ProfileCard } from '../../../core/selectors';
import type { ProfileStage } from '../../../core/types';
import { useApp, usePhotos, useSave } from '../../app/context';
import { Button, EmptyState, Icon, Sheet, TextField, cx, formatNumber, uiSound } from '../../kit';
import { ChildAvatar, Choices, Note, notify } from './common';
import { GrapeWishes } from './GrapeWishes';
import { StoryFamilyCard } from './StoryFamilyCard';
import { WishLine } from './WishLine';
import { PhotosRow } from './PhotosRow';
import { isLinkedSave, reachesLater } from '../../cloud/elsewhere';

/** Estilo de juego (GAME_DESIGN §8): what changes for the player, one line each. */
const STYLES: { value: ProfileStage; label: string; hint: string; icon: 'paw' | 'quests' }[] = [
  { value: 'peque', label: 'Peque (7 a 9)', hint: 'Textos sencillos y se lee en voz alta.', icon: 'paw' },
  { value: 'grande', label: 'Grande (10 o más)', hint: 'Más como una lista de tareas, sin lectura en voz alta y con «Mis metas».', icon: 'quests' },
];

/** Same limit as the creator's name step. */
const NAME_MAX = 12;
const norm = (s: string): string => s.trim().toLocaleLowerCase('es-MX');

export function PlayersPage() {
  const app = useApp();
  const list = useSave(save => profileList(save));
  const wallets = useSave(save => Object.fromEntries(save.order.filter(id => save.profiles[id]).map(id => [id, save.profiles[id].wallet])));
  const goals = useSave(save => {
    const n: Record<string, number> = {};
    for (const t of Object.values(save.family.tasks)) {
      if (t.source !== 'self' || t.assignees === 'all') continue;
      for (const id of t.assignees) n[id] = (n[id] ?? 0) + 1;
    }
    return n;
  });
  const wished = useSave((save, env) => save.order.filter(id => grapes(save, env, id)?.wishes.length));
  const [renaming, setRenaming] = useState<ProfileCard | null>(null);
  const [deleting, setDeleting] = useState<ProfileCard | null>(null);

  const setStage = (p: ProfileCard, stage: ProfileStage): void => {
    if (p.stage === stage) return;
    if (app.ok(app.actions.setProfileStage(p.id, stage)) === null) return;
    const n = goals[p.id] ?? 0;
    const later = p.here ? '' : ` ${reachesLater(p.name)}`;
    notify(stage === 'grande'
      ? { text: `${p.name} ahora juega en modo Grande. Ya puede poner sus metas en «Mi día».${later}`, icon: 'flag', tone: 'lilac' }
      : { text: (n ? `${p.name} ahora juega en modo Peque. Sus metas siguen en «Tareas».` : `${p.name} ahora juega en modo Peque.`) + later, icon: 'paw', tone: 'leaf' });
  };

  if (!list.length) {
    return (
      <EmptyState icon="hug" title="Aún no hay jugadores" text="Cada quien crea su personaje: animalito, colores y nombre."
        action={<Button variant="primary" size="lg" icon="plus" onClick={() => app.ui.open('creator', {})}>Crear un jugador</Button>} />
    );
  }

  return (
    <div class="s-parent__stack">
      <div class="s-parent__players">
        {list.map(p => (
          <article key={p.id} class={cx('s-parent__player', wished.includes(p.id) && 'has-uvas')}>
            <ChildAvatar pid={p.id} size={96} level={p.level} />
            <div class="s-parent__player-info">
              <h3>{p.name}</h3>
              <div class="s-parent__kid-stats">
                <span class="s-parent__player-level"><Icon name="xp" size={22} />Nivel {p.level}</span>
                <span><Icon name="pearl" size={22} />{formatNumber(wallets[p.id]?.pearls ?? 0)}</span>
                <span><Icon name="star" size={22} />{formatNumber(wallets[p.id]?.stars ?? 0)}</span>
              </div>
              <WishLine pid={p.id} />
              {!p.here && <p class="s-parent__away"><Icon name="cloud" size={20} />Juega en otro dispositivo. Los cambios le llegan allá la próxima vez que se conecte.</p>}
            </div>
            <GrapeWishes pid={p.id} name={p.name} />
            <Choices
              class="s-parent__player-style"
              label="Estilo de juego"
              value={p.stage}
              onChange={v => setStage(p, v)}
              cols={1}
              options={STYLES.map(o => ({ value: o.value, label: o.label, hint: o.hint, icon: o.icon, tone: o.value === 'grande' ? 'lilac' : 'leaf' }))}
            />
            <div class="s-parent__player-actions">
              <Button variant="secondary" size="sm" icon="edit" onClick={() => setRenaming(p)}>Nombre</Button>
              <Button variant="secondary" size="sm" icon="outfits" onClick={() => app.ui.open('creator', { profile: p.id })}>Nuevo look</Button>
              <Button variant="ghost" size="sm" icon="trash" class="s-parent__danger-ghost" onClick={() => setDeleting(p)}>Borrar</Button>
              <PhotosRow pid={p.id} name={p.name} />
            </div>
          </article>
        ))}
      </div>
      <Note icon="info" tone="sky">Para agregar a alguien más, usa «Nuevo jugador» en la pantalla de «¿Quién juega hoy?».</Note>
      <StoryFamilyCard />
      <RenameSheet p={renaming} onClose={() => setRenaming(null)} />
      <DeleteSheet p={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}

function RenameSheet({ p, onClose }: { p: ProfileCard | null; onClose: () => void }) {
  const app = useApp();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (p) { setName(p.name); setError(''); } }, [p?.id]);
  const save = (): void => {
    if (!p) return;
    const n = name.trim();
    if (!n) { setError('Escribe un nombre'); uiSound('error'); return; }
    if (app.ok(app.actions.renameProfile(p.id, n)) === null) return;
    notify({ text: p.here ? `Ahora se llama ${n}` : `Ahora se llama ${n}. ${reachesLater(n)}`, icon: 'check', tone: 'leaf' });
    onClose();
  };
  return (
    <Sheet open={!!p} onClose={onClose} title="Cambiar nombre" icon="edit" iconTone="sky" size="sm"
      footer={<Button variant="primary" size="lg" icon="check" block onClick={save}>Guardar</Button>}>
      <TextField label="Nombre" value={name} onInput={v => { setName(v); setError(''); }} maxLength={NAME_MAX} showCount autoFocus error={error || undefined} onEnter={save} />
    </Sheet>
  );
}

function DeleteSheet({ p, onClose }: { p: ProfileCard | null; onClose: () => void }) {
  const app = useApp();
  const [typed, setTyped] = useState('');
  useEffect(() => { setTyped(''); }, [p?.id]);
  const ok = !!p && norm(typed) === norm(p.name);
  const linked = useSave(save => isLinkedSave(save));
  const photos = usePhotos(p?.id ?? null).length;
  const remove = (): void => {
    if (!p || !ok) return;
    if (app.ok(app.actions.deleteProfile(p.id)) === null) return;
    // their photos go too, and only here: a player who is just missing (a backup, another device) finds them again
    for (const f of [...app.photos.list(p.id)]) void app.photos.remove(f.id);
    notify({ text: `Se borró a ${p.name}`, icon: 'trash', tone: 'coral' });
    onClose();
  };
  return (
    <Sheet open={!!p} onClose={onClose} title={p ? `¿Borrar a ${p.name}?` : ''} icon="trash" iconTone="coral" size="sm"
      footer={
        <div class="s-parent-editor__foot">
          <Button variant="secondary" size="md" onClick={onClose}>No, volver</Button>
          <Button variant="warn" size="md" icon="trash" disabled={!ok} onClick={remove} class="s-parent-editor__save">Sí, borrar</Button>
        </div>
      }>
      {p && (
        <div class="s-parent__stack">
          <Note icon="info" tone="coral">
            Se borra todo de <b>{p.name}</b>: perlas, estrellas, ropa, cartas y amigos{linked ? <>, <b>en todos los dispositivos de la familia</b></> : ''}{photos > 0 ? '. También sus fotos de este aparato, que no van en el respaldo' : ''}. <b>No se puede deshacer.</b> Si quieres, guarda antes un respaldo.
          </Note>
          <TextField label={`Escribe «${p.name}» para confirmar`} value={typed} onInput={setTyped} placeholder={p.name} maxLength={20} autoFocus />
        </div>
      )}
    </Sheet>
  );
}
