/**
 * Jugadores: each child's card with rename (`renameProfile`), a new look (opens `creator` with the
 * profile) and delete (`deleteProfile`) behind a typed confirmation: the parent types the name.
 */
import { useEffect, useState } from 'preact/hooks';
import { profileList, type ProfileCard } from '../../../core/selectors';
import { useApp, useSave } from '../../app/context';
import { Button, EmptyState, Icon, Sheet, TextField, formatNumber, uiSound } from '../../kit';
import { ChildAvatar, Note, notify } from './common';

/** Same limit as the creator's name step. */
const NAME_MAX = 12;
const norm = (s: string): string => s.trim().toLocaleLowerCase('es-MX');

export function PlayersPage() {
  const app = useApp();
  const list = useSave(save => profileList(save));
  const wallets = useSave(save => Object.fromEntries(save.order.filter(id => save.profiles[id]).map(id => [id, save.profiles[id].wallet])));
  const [renaming, setRenaming] = useState<ProfileCard | null>(null);
  const [deleting, setDeleting] = useState<ProfileCard | null>(null);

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
          <article key={p.id} class="s-parent__player">
            <ChildAvatar pid={p.id} size={96} level={p.level} />
            <div class="s-parent__player-info">
              <h3>{p.name}</h3>
              <div class="s-parent__kid-stats">
                <span class="s-parent__player-level"><Icon name="xp" size={22} />Nivel {p.level}</span>
                <span><Icon name="pearl" size={22} />{formatNumber(wallets[p.id]?.pearls ?? 0)}</span>
                <span><Icon name="star" size={22} />{formatNumber(wallets[p.id]?.stars ?? 0)}</span>
              </div>
            </div>
            <div class="s-parent__player-actions">
              <Button variant="secondary" size="sm" icon="edit" onClick={() => setRenaming(p)}>Nombre</Button>
              <Button variant="secondary" size="sm" icon="outfits" onClick={() => app.ui.open('creator', { profile: p.id })}>Nuevo look</Button>
              <Button variant="ghost" size="sm" icon="trash" class="s-parent__danger-ghost" onClick={() => setDeleting(p)}>Borrar</Button>
            </div>
          </article>
        ))}
      </div>
      <Note icon="info" tone="sky">Para agregar a alguien más, usa «Nuevo jugador» en la pantalla de «¿Quién juega hoy?».</Note>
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
    notify({ text: `Ahora se llama ${n}`, icon: 'check', tone: 'leaf' });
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
  const remove = (): void => {
    if (!p || !ok) return;
    if (app.ok(app.actions.deleteProfile(p.id)) === null) return;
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
            Se borra todo de <b>{p.name}</b>: perlas, estrellas, ropa, cartas y amigos. <b>No se puede deshacer.</b> Si quieres, guarda antes un respaldo.
          </Note>
          <TextField label={`Escribe «${p.name}» para confirmar`} value={typed} onInput={setTyped} placeholder={p.name} maxLength={20} autoFocus />
        </div>
      )}
    </Sheet>
  );
}
