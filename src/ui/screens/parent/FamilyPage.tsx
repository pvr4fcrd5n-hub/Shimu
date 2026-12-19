/**
 * Familia (Zona de papás): the family cloud for parents (docs/FAMILY_CLOUD.md §5, §7). The tab exists
 * only when the site offers the cloud or this device is linked (Parent.tsx).
 *  - Not linked: what the cloud does, "Crear código de familia" (confirm → `app.cloud.create`) and
 *    "Tengo un código" (the shared JoinWithCode, then the shared "¿Quién juega aquí?").
 *  - Linked: the code (big, grouped, "Copiar"), the quiet status line and "Sincronizar ahora", the
 *    players (here / on another device with "Traer aquí"), saved progress ("Usar este avance",
 *    "Descartar"), a folded "Más opciones" (unlink, delete the family) and the line about the PIN.
 * Every action shows progress; failures are `cloudErrorText(error, flow)` inline, with "Reintentar".
 * The family code is never logged.
 *
 * `FamilyPage` is connected; `FamilyView` is the same page from plain data (the ui gallery shows
 * every state with it).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { cloudErrorText, cloudParked, unpackPlayer, type CloudClientStatus, type CloudError, type CloudFlow, type CloudResult, type CloudSyncReport } from '../../../core/cloud';
import { CONFIG } from '../../../core/config';
import { cloudInfo } from '../../../core/selectors';
import type { ProfileId, SaveFile } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, EmptyState, Icon, Sheet, Spinner, cx, uiSound, type IconName } from '../../kit';
import { JoinWithCode, type JoinResult } from '../../cloud/JoinWithCode';
import { WhoPlaysHere, bringText, initialAvatar } from '../../cloud/WhoPlaysHere';
import { agoText, familyModel, furtherAlong, namesText, progressFacts, waitingText, type ProgressFacts } from '../../cloud/model';
import { useCloudStatus, useNow } from '../../cloud/useCloud';
import { ChildAvatar, Note, Section, notify, shortDate } from './common';
import '../../cloud/cloud.css';

// ───────────── data ─────────────

export interface FamilyPlayer {
  id: ProfileId;
  name: string;
  level: number;
  here: boolean;
  /** For a copy: when its device last uploaded it (this device's clock), or null. */
  seenAt: number | null;
  /** Messages for this player waiting for its device. */
  waiting: number;
}

export interface ParkedCard {
  id: ProfileId;
  name: string;
  at: number;
  /** The saved copy (this device's, set aside by a move), to compare with the family's. */
  mine?: ProgressFacts | null;
  /** The family's copy as this device last saw it. */
  family?: ProgressFacts | null;
}

/** What the page can do (the client's flows, and two small things of the device). */
export interface FamilyActions {
  create(): Promise<CloudResult<unknown>>;
  syncNow(): Promise<CloudResult<CloudSyncReport>>;
  bringHere(id: ProfileId): Promise<CloudResult>;
  useParked(id: ProfileId): Promise<CloudResult>;
  dropParked(id: ProfileId): Promise<CloudResult>;
  unlink(opts?: { discardParked?: boolean }): Promise<CloudResult>;
  deleteFamily(opts?: { discardParked?: boolean }): Promise<CloudResult>;
  /** Put the code on the clipboard; false when the browser would not. */
  copy(text: string): Promise<boolean>;
}

type Ask =
  | { k: 'create' } | { k: 'reupload' } | { k: 'bring'; id: ProfileId } | { k: 'use'; id: ProfileId } | { k: 'drop'; id: ProfileId }
  | { k: 'unlink' } | { k: 'delete1' } | { k: 'delete2' };

/** Where a failure is shown: 'intro', 'sync', 'gone', 'more', `player:<id>`, `parked:<id>`. */
interface Failure { at: string; flow: CloudFlow; error: CloudError; retry?: () => void }

/** For the gallery: start the page in a given state. */
export interface FamilyInitial {
  step?: 'intro' | 'join' | 'who';
  ask?: Ask;
  busy?: string;
  more?: boolean;
  failure?: Omit<Failure, 'retry'>;
  syncNote?: string;
  copied?: boolean;
}

export interface FamilyViewProps {
  status: CloudClientStatus;
  now: number;
  players: FamilyPlayer[];
  parked: ParkedCard[];
  act: FamilyActions;
  avatar?: (p: { id: ProfileId; name: string }, size: number) => ComponentChildren;
  /** The join step ("Tengo un código"): call `done` after a join, `cancel` to go back. */
  renderJoin: (done: (r: JoinResult) => void, cancel: () => void) => ComponentChildren;
  /** The "¿Quién juega aquí?" step after a join. */
  renderWho: (done: () => void) => ComponentChildren;
  initial?: FamilyInitial;
}

// ───────────── the page from plain data ─────────────

const LINES: { icon: IconName; tone: string; text: string }[] = [
  { icon: 'phone', tone: 'sky', text: 'Cada quien juega en su dispositivo.' },
  { icon: 'home', tone: 'peach', text: 'Ven las casitas y el avance de los demás.' },
  { icon: 'check', tone: 'leaf', text: 'Pon tareas y aprueba desde tu teléfono.' },
];

export function FamilyView({ status, now, players, parked, act, avatar = initialAvatar, renderJoin, renderWho, initial = {} }: FamilyViewProps) {
  const m = familyModel(status, now);
  const [step, setStep] = useState<'intro' | 'join' | 'who'>(initial.step ?? 'intro');
  const [ask, setAsk] = useState<Ask | null>(initial.ask ?? null);
  const [busy, setBusy] = useState<string | null>(initial.busy ?? null);
  const [more, setMore] = useState(initial.more ?? false);
  const [fail, setFail] = useState<Failure | null>(initial.failure ?? null);
  const [syncNote, setSyncNote] = useState<string | null>(initial.syncNote ?? null);
  const [copied, setCopied] = useState(initial.copied ?? false);
  const [joined, setJoined] = useState<JoinResult | null>(null);
  const codeRef = useRef<HTMLSpanElement>(null);
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);

  // a linked device leaves the join/who steps behind once they are done; an unlinked one starts over
  useEffect(() => { if (!status.linked && step === 'who') setStep('intro'); }, [status.linked]);
  // "¡Copiado!" belongs to one code: a new family (or none) starts with "Copiar" again
  const firstCode = useRef(status.info.code);
  useEffect(() => {
    if (status.info.code === firstCode.current) return;
    firstCode.current = status.info.code;
    setCopied(false);
  }, [status.info.code]);
  useEffect(() => {
    if (!syncNote) return;
    const t = setTimeout(() => { if (live.current) setSyncNote(null); }, 5000);
    return () => clearTimeout(t);
  }, [syncNote]);

  const nameOf = (id: ProfileId): string => players.find(p => p.id === id)?.name ?? parked.find(p => p.id === id)?.name ?? '';
  const errAt = (at: string): Failure | null => (fail && fail.at === at ? fail : null);

  /** Run one flow: busy while it runs, the dialog closes after, a failure shows where it belongs. */
  const run = async <T,>(key: string, at: string, flow: CloudFlow, fn: () => Promise<CloudResult<T>>, ok: (v: T) => void): Promise<void> => {
    if (busy) return;
    setBusy(key);
    setFail(null);
    const r = await fn();
    if (!live.current) return;
    setBusy(null);
    setAsk(null);
    if (r.ok) ok(r.value);
    else if (at === 'sync' && (r.error === 'offline' || r.error === 'not_found')) {
      // the status line says it already ("Sin conexión. Se intenta solo." / the gone card): no red card on top
      setSyncNote(null);
    } else {
      uiSound('error');
      setFail({ at, flow, error: r.error, retry: () => { void run(key, at, flow, fn, ok); } });
    }
  };

  const create = (): Promise<void> => run('create', 'intro', 'create', () => act.create(), () => {
    uiSound('success');
    notify({ text: '¡Listo! Ya tienen código de familia.', icon: 'cloud', tone: 'leaf' });
  });
  const reupload = (): Promise<void> => run('reupload', 'gone', 'create', () => act.create(), () => {
    uiSound('success');
    notify({ text: 'La familia está otra vez en la nube, con un código nuevo.', icon: 'cloud', tone: 'leaf' });
  });
  const sync = (): Promise<void> => run('sync', 'sync', 'sync', () => act.syncNow(), rep => {
    setSyncNote(rep.changed ? 'Listo: llegaron cambios.' : 'Listo: todo está al día.');
  });
  const bring = (id: ProfileId): Promise<void> => run(`bring:${id}`, `player:${id}`, 'bringHere', () => act.bringHere(id), () => {
    uiSound('success');
    notify({ text: `${nameOf(id)} ya juega aquí.`, icon: 'home', tone: 'leaf' });
  });
  const useIt = (id: ProfileId): Promise<void> => run(`use:${id}`, `parked:${id}`, 'useParked', () => act.useParked(id), () => {
    uiSound('success');
    notify({ text: `${nameOf(id)} sigue aquí con el avance guardado.`, icon: 'check', tone: 'leaf' });
  });
  const drop = (id: ProfileId): Promise<void> => run(`drop:${id}`, `parked:${id}`, 'useParked', () => act.dropParked(id), () => {
    notify({ text: 'Se descartó el avance guardado.', icon: 'trash', tone: 'coral' });
  });
  const unlink = (): Promise<void> => run('unlink', status.problem === 'gone' ? 'gone' : 'more', 'unlink', () => act.unlink({ discardParked: parked.length > 0 }), () => {
    setMore(false);
    setStep('intro');
    notify({ text: 'Este dispositivo ya no está en la familia.', icon: 'cloud', tone: 'sky' });
  });
  const remove = (): Promise<void> => run('delete', 'more', 'deleteFamily', () => act.deleteFamily({ discardParked: parked.length > 0 }), () => {
    setMore(false);
    setStep('intro');
    notify({ text: 'Se borró la familia de la nube.', icon: 'trash', tone: 'coral' });
  });

  const copy = async (): Promise<void> => {
    const ok = await act.copy(status.info.codeText);
    if (!live.current) return;
    if (ok) {
      setCopied(true);
      uiSound('success');
      notify({ text: 'Código copiado.', icon: 'check', tone: 'leaf' });
    } else {
      uiSound('error');
      // the code is selectable: select it so a long press offers "Copiar"
      const el = codeRef.current;
      if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(r); }
      notify({ text: 'No se pudo copiar. Mantén presionado el código para copiarlo.', icon: 'info', tone: 'honey' });
    }
  };

  const FailNote = ({ at }: { at: string }) => {
    const f = errAt(at);
    if (!f) return null;
    return (
      <Note icon="info" tone="coral" class="s-family__fail"
        actions={f.retry && f.error !== 'not_allowed' && f.error !== 'already_done'
          ? <Button variant="secondary" size="sm" icon="refresh" onClick={f.retry}>Reintentar</Button> : undefined}>
        {cloudErrorText(f.error, f.flow)}
      </Note>
    );
  };

  // ── not linked ──
  if (m.view === 'checking') {
    return <div class="s-family__checking"><Spinner showLabel label="Buscando la nube de familia…" /></div>;
  }
  if (m.view === 'unavailable') {
    return <EmptyState icon="cloud" title="La nube de familia no está disponible aquí" text="Shimu funciona completo en este dispositivo sin ella." />;
  }

  if (step === 'join' && !status.linked) {
    return <div class="s-family__step">{renderJoin(r => { setJoined(r); setStep('who'); }, () => setStep('intro'))}</div>;
  }
  if (step === 'who' && status.linked) {
    return (
      <div class="s-family__step s-parent__stack">
        {joined && joined.parked.length > 0 && (
          <Note icon="save" tone="honey">
            La familia ya tenía a <b>{namesText(joined.parked.map(nameOf))}</b>. Se queda la versión de la familia; la de este dispositivo quedó como «avance guardado».
          </Note>
        )}
        {renderWho(() => { setJoined(null); setStep('intro'); })}
      </div>
    );
  }

  if (m.view === 'intro') {
    return (
      <div class="s-parent__stack s-family">
        <section class="s-family__intro">
          <header class="s-family__intro-head">
            <span class="s-family__intro-medal tone-sky" aria-hidden="true"><Icon name="cloud" size={56} /></span>
            <h3 class="s-family__intro-title">Nube de familia</h3>
          </header>
          <ul class="s-family__lines">
            {LINES.map(l => (
              <li key={l.text}><span class={cx('s-family__line-icon', `tone-${l.tone}`)} aria-hidden="true"><Icon name={l.icon} size={28} /></span>{l.text}</li>
            ))}
          </ul>
          <p class="s-family__privacy"><Icon name="lock" size={22} />Se guarda bajo un código secreto de tu familia. Sin cuentas ni correos.</p>
          <div class="s-family__intro-actions">
            <Button variant="primary" size="lg" icon="plus" busy={busy === 'create'} onClick={() => setAsk({ k: 'create' })}>Crear código de familia</Button>
            <Button variant="secondary" size="lg" icon="key" disabled={busy !== null} onClick={() => { setFail(null); setStep('join'); }}>Tengo un código</Button>
          </div>
          <FailNote at="intro" />
        </section>
        <ConfirmDialog
          open={ask?.k === 'create'}
          title="¿Crear el código de familia?"
          message="Este dispositivo será el primero de la familia. Sus jugadores se guardan en la nube."
          icon="cloud"
          iconTone="sky"
          confirmLabel="Sí, crear"
          confirmIcon="plus"
          busy={busy === 'create'}
          onConfirm={() => { void create(); }}
          onCancel={() => { if (!busy) setAsk(null); }}
        />
      </div>
    );
  }

  // ── linked ──
  const here = players.filter(p => p.here);
  const elsewhere = players.filter(p => !p.here);
  const line = m.line;
  const askName = ask && 'id' in ask ? nameOf(ask.id) : '';
  const parkedNames = namesText(parked.map(p => p.name));
  const awayNames = namesText(elsewhere.map(p => p.name));
  /** What leaving means here: a parents' device only stops seeing the family. */
  const unlinkText = here.length === 0
    ? 'Este dispositivo deja de ver a la familia. Los niños siguen jugando en sus dispositivos.'
    : elsewhere.length
      ? `${namesText(here.map(p => p.name))} se ${here.length === 1 ? 'queda' : 'quedan'} aquí y ${here.length === 1 ? 'sigue' : 'siguen'} jugando sin nube. ${awayNames} ya no se ${elsewhere.length === 1 ? 'verá' : 'verán'} aquí, pero ${elsewhere.length === 1 ? 'sigue' : 'siguen'} en la familia con todo su avance.`
      : `${namesText(here.map(p => p.name))} se ${here.length === 1 ? 'queda' : 'quedan'} aquí y ${here.length === 1 ? 'sigue' : 'siguen'} jugando sin nube.`;
  /** Who goes up with a new code, and who does not (they play on another device and keep everything there). */
  const reuploadText = `Se crea un código nuevo con ${namesText(here.map(p => p.name))}.${elsewhere.length
    ? ` ${awayNames} ${elsewhere.length === 1 ? 'juega' : 'juegan'} en otro dispositivo y no se ${elsewhere.length === 1 ? 'sube' : 'suben'} desde aquí: ${elsewhere.length === 1 ? 'conserva' : 'conservan'} su avance allá. En ese dispositivo toca «Desconectar» y luego «Tengo un código» con el código nuevo.`
    : ' En los demás dispositivos: «Desconectar» y luego «Tengo un código» con el código nuevo.'}`;
  /** The "Usar este avance" confirmation says which copy went further. */
  const askParked = ask?.k === 'use' || ask?.k === 'drop' ? parked.find(p => p.id === ask.id) : undefined;
  const useAhead = askParked ? furtherAlong(askParked.mine ?? null, askParked.family ?? null) : 'same';
  const useHint = useAhead === 'b' ? ' Ojo: el de la familia va más adelante.' : useAhead === 'a' ? ' Este avance guardado va más adelante.' : '';

  return (
    <div class="s-parent__stack s-family">
      {m.showCode && (
        <Section title="Código de familia" icon="key" tone="honey">
          <div class="s-family__code-row">
            <span class="s-family__code" ref={codeRef} aria-label={`Código de familia: ${status.info.codeText.split('').join(' ')}`}>
              <span>{status.info.code.slice(0, 5)}</span><span class="s-family__code-dash" aria-hidden="true">–</span><span>{status.info.code.slice(5)}</span>
            </span>
            <Button variant={copied ? 'good' : 'primary'} size="md" icon={copied ? 'check' : 'note'} onClick={() => { void copy(); }}>{copied ? '¡Copiado!' : 'Copiar'}</Button>
          </div>
          <p class="s-parent__muted">Para sumar otro dispositivo: abre Shimu ahí, toca «Ya tenemos familia» y escribe este código.</p>
        </Section>
      )}

      {line && !m.gone && (
        <div class={cx('s-family__status', `tone-${line.tone}`, `is-${line.kind}`)} role="status">
          <span class="s-family__status-cloud" aria-hidden="true"><Icon name="cloud" size={30} /></span>
          <span class="s-family__status-text">{line.text}</span>
          {m.canSync && (
            <Button variant="secondary" size="sm" icon="refresh" busy={busy === 'sync' || line.kind === 'syncing'} disabled={busy !== null && busy !== 'sync'} onClick={() => { void sync(); }} class="s-family__sync">
              Sincronizar ahora
            </Button>
          )}
        </div>
      )}
      {syncNote && <p class="s-family__sync-note" role="status"><Icon name="check" size={20} />{syncNote}</p>}
      <FailNote at="sync" />

      {m.gone && (
        // one card says it all (the status line and a failed round's note stay out of the way)
        <Note icon="cloud" tone="coral" class="s-family__gone"
          actions={<>
            {here.length > 0 && (
              <Button variant="primary" size="md" icon="cloud" busy={busy === 'reupload'} disabled={busy !== null && busy !== 'reupload'} onClick={() => setAsk({ k: 'reupload' })}>Subir la familia otra vez</Button>
            )}
            <Button variant={here.length > 0 ? 'secondary' : 'primary'} size="md" disabled={busy !== null} busy={busy === 'unlink'} onClick={() => setAsk({ k: 'unlink' })}>Desconectar</Button>
          </>}>
          <b class="s-family__gone-title">{line?.text ?? 'Esta familia ya no está en la nube.'}</b>
          {here.length > 0
            ? ' Quizá se borró desde otro dispositivo. Puedes subirla otra vez con un código nuevo, o desconectar este dispositivo: sus jugadores se quedan aquí.'
            : ' Quizá se borró desde otro dispositivo. Aquí no juega nadie: para volver a juntarse, súbanla otra vez desde un dispositivo donde jueguen los niños (Zona de papás → Familia) y aquí desconecta y escribe el código nuevo.'}
        </Note>
      )}
      <FailNote at="gone" />

      {m.showPlayers && (
        <Section title="Jugadores" icon="hug" tone="lilac">
          {players.length === 0 && <p class="s-parent__muted">Aún no hay jugadores en la familia.</p>}
          <ul class="s-family__players">
            {[...here, ...elsewhere].map(p => (
              <li key={p.id} class={cx('s-family__player', p.here ? 'is-here' : 'is-away')}>
                {avatar(p, 64)}
                <div class="s-family__player-info">
                  <span class="s-family__player-name">{p.name} <span class="s-family__player-level">· Nivel {p.level}</span></span>
                  <span class="s-family__player-where">
                    {p.here
                      ? <><Icon name="check" size={20} />Juega aquí</>
                      : <>Juega en otro dispositivo{p.seenAt !== null ? ` · actualizado ${agoText(now, p.seenAt)}` : ''}</>}
                  </span>
                  {!p.here && p.waiting > 0 && <span class="s-family__player-wait"><Icon name="mail" size={20} />{waitingText(p.waiting)}</span>}
                </div>
                {!p.here && !m.gone && (
                  <Button variant="secondary" size="sm" icon="home" class="s-family__player-bring"
                    busy={busy === `bring:${p.id}`} disabled={busy !== null && busy !== `bring:${p.id}`}
                    onClick={() => setAsk({ k: 'bring', id: p.id })}>Traer aquí</Button>
                )}
                {errAt(`player:${p.id}`) && <div class="s-family__player-fail"><FailNote at={`player:${p.id}`} /></div>}
              </li>
            ))}
          </ul>
          {m.waiting > 0 && elsewhere.every(p => p.waiting === 0) && <p class="s-parent__muted">{waitingText(m.waiting)}</p>}
        </Section>
      )}

      {parked.length > 0 && (
        <Section title="Avance guardado" icon="save" tone="honey">
          <p class="s-parent__muted">Avance de este dispositivo que se apartó cuando alguien empezó a jugar en otro lado. Elige qué hacer con él.</p>
          {parked.map(p => (
            <div key={p.id} class="s-family__parked">
              {avatar(p, 56)}
              <div class="s-family__parked-info">
                <span class="s-family__player-name">{p.name}</span>
                <span class="s-parent__muted">Guardado {agoText(now, p.at)}</span>
              </div>
              <ParkedCompare p={p} seenAt={players.find(x => x.id === p.id)?.seenAt ?? null} now={now} />
              <div class="s-family__parked-actions">
                {!m.gone && (
                  <Button variant="secondary" size="sm" icon="check" busy={busy === `use:${p.id}`} disabled={busy !== null && busy !== `use:${p.id}`} onClick={() => setAsk({ k: 'use', id: p.id })}>Usar este avance</Button>
                )}
                <Button variant="ghost" size="sm" icon="trash" class="s-parent__danger-ghost" busy={busy === `drop:${p.id}`} disabled={busy !== null && busy !== `drop:${p.id}`} onClick={() => setAsk({ k: 'drop', id: p.id })}>Descartar</Button>
              </div>
              {errAt(`parked:${p.id}`) && <div class="s-family__player-fail"><FailNote at={`parked:${p.id}`} /></div>}
            </div>
          ))}
        </Section>
      )}

      {m.showMore && (
        <div class="s-family__more">
          <Button variant="ghost" size="md" icon={more ? 'up' : 'down'} aria-expanded={more} onClick={() => setMore(v => !v)} class="s-family__more-toggle">Más opciones</Button>
          {more && (
            <div class="s-parent__stack">
              <Section title="Desconectar este dispositivo" icon="cloud" tone="sky">
                <p class="s-parent__muted">{unlinkText}</p>
                <Button variant="secondary" size="md" icon="cloud" disabled={busy !== null} busy={busy === 'unlink'} onClick={() => setAsk({ k: 'unlink' })}>Desconectar</Button>
              </Section>
              {m.canDeleteFamily && (
                <Section title="Borrar la familia de la nube" icon="trash" tone="coral" class="s-parent__danger-zone">
                  <p class="s-parent__muted">Se borra lo que la familia guardó en la nube. Cada dispositivo se queda con sus propios jugadores.</p>
                  <Button variant="warn" size="md" icon="trash" disabled={busy !== null} busy={busy === 'delete'} onClick={() => setAsk({ k: 'delete1' })}>Borrar familia</Button>
                </Section>
              )}
              <FailNote at="more" />
            </div>
          )}
        </div>
      )}

      <Note icon="lock" tone="sky">El PIN es el mismo en todos los dispositivos de la familia.</Note>

      {/* ── confirmations ── */}
      <ConfirmDialog
        open={ask?.k === 'bring'}
        title={`¿Traer a ${askName} aquí?`}
        message={bringText(askName)}
        icon="home" iconTone="sky" confirmLabel="Sí, traer"
        busy={!!busy?.startsWith('bring:')}
        onConfirm={() => { if (ask?.k === 'bring') void bring(ask.id); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
      <ConfirmDialog
        open={ask?.k === 'use'}
        title={`¿Usar este avance de ${askName}?`}
        message={`${askName} jugará aquí con este avance guardado y dejará de jugar en el otro dispositivo. Lo que avanzó allá desde entonces se reemplaza.${useHint}`}
        icon="save" iconTone="honey" confirmLabel="Sí, usar"
        busy={!!busy?.startsWith('use:')}
        onConfirm={() => { if (ask?.k === 'use') void useIt(ask.id); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
      <ConfirmDialog
        open={ask?.k === 'drop'}
        title="¿Descartar este avance?"
        message={`${askName} sigue con el avance que tiene la familia. Este avance guardado se borra de este dispositivo.${useAhead === 'a' ? ' Ojo: este avance guardado va más adelante.' : ''}`}
        icon="trash" iconTone="coral" confirmLabel="Sí, descartar" confirmVariant="warn"
        busy={!!busy?.startsWith('drop:')}
        onConfirm={() => { if (ask?.k === 'drop') void drop(ask.id); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
      <ConfirmDialog
        open={ask?.k === 'reupload'}
        title="¿Subir la familia otra vez?"
        message={reuploadText}
        icon="cloud" iconTone="sky" confirmLabel="Sí, subir" confirmIcon="cloud"
        busy={busy === 'reupload'}
        onConfirm={() => { void reupload(); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
      <ConfirmDialog
        open={ask?.k === 'unlink'}
        title={parked.length ? 'Hay avance guardado' : '¿Desconectar este dispositivo?'}
        message={parked.length
          ? `El avance guardado de ${parkedNames} vive solo en este dispositivo. Si lo quieres, primero elige «Usar este avance». ¿Descartarlo y desconectar?`
          : unlinkText}
        icon="cloud" iconTone={parked.length ? 'coral' : 'sky'}
        confirmLabel={parked.length ? 'Sí, descartar' : 'Desconectar'}
        confirmVariant={parked.length ? 'warn' : 'primary'}
        busy={busy === 'unlink'}
        onConfirm={() => { void unlink(); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
      <ConfirmDialog
        open={ask?.k === 'delete1'}
        title="¿Borrar la familia de la nube?"
        message="Se borra lo que la familia guardó en la nube. Cada dispositivo se queda con sus propios jugadores y sigue jugando sin nube."
        icon="trash" iconTone="coral" confirmLabel="Sí, seguir" confirmVariant="warn"
        onConfirm={() => setAsk({ k: 'delete2' })}
        onCancel={() => setAsk(null)}
      />
      <DeleteFinal
        open={ask?.k === 'delete2'}
        text={parked.length
          ? `Los demás dispositivos dejarán de sincronizar. El avance guardado de ${parkedNames} también se descarta.`
          : 'Los demás dispositivos dejarán de sincronizar. Para volver a juntarse, hay que crear un código nuevo.'}
        busy={busy === 'delete'}
        onConfirm={() => { void remove(); }}
        onCancel={() => { if (!busy) setAsk(null); }}
      />
    </div>
  );
}

/** The two copies of a parked player side by side (level, stars, last day played), the one further along marked. */
function ParkedCompare({ p, seenAt, now }: { p: ParkedCard; seenAt: number | null; now: number }) {
  if (!p.mine && !p.family) return null;
  const ahead = furtherAlong(p.mine ?? null, p.family ?? null);
  const col = (title: string, f: ProgressFacts | null | undefined, sub: string, on: boolean) => (
    <div class={cx('s-family__copy', on && 'is-ahead')}>
      <span class="s-family__copy-title">{title}</span>
      <span class="s-family__copy-sub">{sub}</span>
      {f ? (
        <ul class="s-family__copy-facts">
          <li><Icon name="xp" size={20} />Nivel {f.level}</li>
          <li><Icon name="star" size={20} />{f.stars} {f.stars === 1 ? 'estrella' : 'estrellas'}</li>
          {f.lastDay && <li><Icon name="calendar" size={20} />Jugó el {shortDate(f.lastDay)}</li>}
        </ul>
      ) : <span class="s-parent__muted">No se puede leer.</span>}
      {on && <span class="s-family__copy-ahead"><Icon name="check" size={18} />Va más adelante</span>}
    </div>
  );
  return (
    <div class="s-family__compare">
      {col('Este avance guardado', p.mine, 'Solo en este dispositivo', ahead === 'a')}
      {col('El de la familia', p.family, seenAt !== null ? `El que se juega ahora · actualizado ${agoText(now, seenAt)}` : 'El que se juega ahora', ahead === 'b')}
    </div>
  );
}

/** How long the last "Sí, borrar" ignores taps after its sheet opens (a fast double tap on the first step must never reach it). */
const DELETE_ARM_MS = 1200;

/**
 * The second, final confirmation of deleting the family: laid out unlike the first one (the safe
 * button sits where the finger was, the destructive one on the other side) and its "Sí, borrar"
 * wakes up only after a moment.
 */
function DeleteFinal({ open, text, busy, onConfirm, onCancel }: { open: boolean; text: string; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    setArmed(false);
    if (!open) return undefined;
    const t = setTimeout(() => setArmed(true), DELETE_ARM_MS);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <Sheet open={open} onClose={() => { if (!busy) onCancel(); }} size="sm" hideClose label="¿Seguro? No se puede deshacer" initialFocus="[data-keep]" class="k-confirm s-family__final">
      <div class="k-confirm__inner">
        <span class="k-confirm__medal tone-coral" aria-hidden="true"><Icon name="trash" size={52} /></span>
        <h2 class="k-confirm__title">¿Seguro? No se puede deshacer</h2>
        <div class="k-confirm__msg">{text}</div>
        <div class="k-confirm__actions s-family__final-actions">
          <Button variant="warn" size="md" icon="trash" onClick={() => { if (armed) onConfirm(); }} disabled={!armed && !busy} busy={busy} sound="success" class="s-family__final-yes">
            Sí, borrar
          </Button>
          <Button variant="primary" size="md" onClick={onCancel} disabled={busy} data-keep="">
            No, volver
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

// ───────────── connected ─────────────

/** The page's players and saved progress, from the save. */
export function familyData(save: SaveFile): { players: FamilyPlayer[]; parked: ParkedCard[] } {
  const info = cloudInfo(save);
  const outbox = save.cloud?.outbox ?? [];
  const players = info.players.map(p => ({
    id: p.card.id, name: p.card.name, level: p.card.level, here: p.here, seenAt: p.seenAt,
    waiting: outbox.filter(c => c.to === p.card.id).length,
  }));
  const parked: ParkedCard[] = [];
  for (const id of Object.keys(save.cloud?.parked ?? {})) {
    const p = cloudParked(save, id);
    if (!p) continue;
    const mine = unpackPlayer(p.data, id);
    parked.push({
      id, name: save.profiles[id]?.name ?? p.card?.name ?? '', at: p.at,
      mine: progressFacts(mine.ok ? mine.value : p.card), family: progressFacts(save.profiles[id]),
    });
  }
  return { players, parked };
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall back below */ }
  // older browsers: a hidden field, selected, copied, removed
  const ta = document.createElement('textarea');
  try {
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}

export function FamilyPage() {
  const app = useApp();
  const status = useCloudStatus();
  const now = useNow();
  const data = useSave(save => familyData(save));
  const room = useSave(save => save.order.length < CONFIG.limits.maxProfiles);

  const act: FamilyActions = {
    create: () => app.cloud.create(),
    syncNow: () => app.cloud.syncNow(),
    bringHere: id => app.cloud.bringHere(id),
    useParked: id => app.cloud.useParked(id),
    dropParked: id => Promise.resolve(app.actions.cloudDropParked(id)),
    unlink: o => app.cloud.unlink(o),
    deleteFamily: o => app.cloud.deleteFamily(o),
    copy: copyText,
  };

  return (
    <FamilyView
      status={status}
      now={now}
      players={data.players}
      parked={data.parked}
      act={act}
      avatar={(p, size) => (app.game.store.get().profiles[p.id] ? <ChildAvatar pid={p.id} size={size} /> : initialAvatar(p, size))}
      renderJoin={(done, cancel) => <JoinWithCode onJoined={done} onCancel={cancel} />}
      renderWho={done => (
        <WhoPlaysHere
          unlocked
          onNewPlayer={room ? () => app.ui.open('creator', {}) : undefined}
          onDone={() => done()}
        />
      )}
    />
  );
}
