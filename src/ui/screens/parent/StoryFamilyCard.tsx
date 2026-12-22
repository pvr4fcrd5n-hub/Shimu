/**
 * Jugadores → "Cuentos de Lunaria: ¿quién es quién?": the family in its own stories. A heroine is a
 * player or only a name; the others are names. Saved as the other options are (`setOptions`), when a
 * chip is tapped or a field is left. The names live only in the family's save (its devices and, if they use it, its cloud).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { profileList, storyFamily } from '../../../core/selectors';
import type { Heroine, StoryFamily } from '../../../core/types';
import { BOOK_NAMES, familyCast, familyNames } from '../../../data/stories/family';
import { storyText } from '../../../data/stories/read';
import { useApp, useSave } from '../../app/context';
import { Icon, TextField, cx, uiSound } from '../../kit';
import { ChildAvatar, Section } from './common';

const MAX = 18;
type Role = 'a' | 'b' | 'c';
type Named = 'bro' | 'pa' | 'ma' | 'fox' | 'boy';

const ROLES: { key: Role; label: string }[] = [
  { key: 'a', label: 'La gemela que trepa árboles' },
  { key: 'b', label: 'La gemela que colecciona palabras' },
  { key: 'c', label: 'La prima mayor' },
];
const NAMED: { key: Named; label: string; book: string; hint?: (typed: string) => string }[] = [
  { key: 'bro', label: 'El hermano mayor', book: BOOK_NAMES.bro },
  { key: 'pa', label: 'Papá', book: 'papá', hint: n => `Solo el nombre; el cuento dirá «papá ${n || 'Luis'}»` },
  { key: 'ma', label: 'Mamá', book: 'mamá', hint: n => `Solo el nombre; el cuento dirá «mamá ${n || 'Rosa'}»` },
  { key: 'fox', label: 'El zorrito de cristal (su nombre nuevo)', book: BOOK_NAMES.fox },
  { key: 'boy', label: 'El chico de los espejos', book: BOOK_NAMES.boy },
];

const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, MAX);
/** "papá Luis" typed whole is "Luis": the story puts the "papá". */
const bare = (k: Named, s: string): string => (k === 'pa' ? s.replace(/^pap[aá]\s+/i, '') : k === 'ma' ? s.replace(/^mam[aá]\s+/i, '') : s);

/** The family with one part changed; what is empty goes back to the book's own. */
export function withPart<K extends keyof StoryFamily>(f: StoryFamily, k: K, v: StoryFamily[K] | null): StoryFamily {
  const out = { ...f };
  if (v) out[k] = v; else delete out[k];
  return out;
}

/** A player takes a part. Nobody is two people: if they had another one, whoever had this one takes that. */
export function takePart(f: StoryFamily, k: Role, id: string): StoryFamily {
  const had = (['a', 'b', 'c'] as const).find(r => { const h = f[r]; return r !== k && !!h && 'id' in h && h.id === id; });
  const out = withPart(f, k, { id });
  return had ? withPart(out, had, f[k] ?? null) : out;
}

export function StoryFamilyCard() {
  const app = useApp();
  const list = useSave(save => profileList(save));
  const set = useSave(save => save.family.options.storyFamily ?? {});
  const view = useSave(save => storyFamily(save));
  const save = (f: StoryFamily): void => { app.ok(app.actions.setOptions({ storyFamily: f })); };
  const names = familyNames(familyCast(view), '');

  return (
    <Section title="Cuentos de Lunaria: ¿quién es quién?" icon="moon" tone="lilac" class="s-parent__kin">
      <p class="s-parent__muted">En estos cuentos de la Biblioteca Mágica sale su familia. Los nombres solo se guardan en sus dispositivos y en su nube de familia.</p>
      {ROLES.map(r => (
        <HeroineRow key={r.key} role={r.key} label={r.label} players={list} chosen={set[r.key]} now={view[r.key]}
          onPlayer={id => { const h = set[r.key]; save(h && 'id' in h && h.id === id ? withPart(set, r.key, null) : takePart(set, r.key, id)); }}
          onName={name => save(withPart(set, r.key, name ? { name } : null))} />
      ))}
      <div class="s-parent__kin-names">
        {NAMED.map(n => <NameField key={n.key} label={n.label} saved={set[n.key] ?? ''} placeholder={n.book} hint={n.hint}
          clean={s => tidy(bare(n.key, s))} onSave={v => save(withPart(set, n.key, v || null))} />)}
      </div>
      <p class="s-parent__kin-say"><Icon name="book" size={26} /><span>Así se lee: <b>«{storyText('{a} y {b} cruzaron el espejo con {papa}.', names)}»</b></span></p>
    </Section>
  );
}

function HeroineRow({ role, label, players, chosen, now, onPlayer, onName }: {
  role: Role; label: string; players: { id: string; name: string }[]; chosen: Heroine | undefined; now: { id: string | null; name: string };
  onPlayer: (id: string) => void; onName: (name: string) => void;
}) {
  const named = !!chosen && 'name' in chosen;
  const auto = !named && !(chosen && 'id' in chosen && chosen.id === now.id);
  const [typing, setTyping] = useState(false);
  const other = named || typing;
  return (
    <div class="s-parent__choices" data-role={role}>
      <span class="k-field__label" id={`kin-${role}`}>{label}</span>
      <div class="s-parent__choice-row" role="radiogroup" aria-labelledby={`kin-${role}`}>
        {players.map(p => {
          const on = !other && now.id === p.id;
          return (
            <button key={p.id} type="button" role="radio" aria-checked={on} class={cx('s-parent__choice tone-lilac', on && 'is-on', on && auto && 'is-auto')}
              onClick={() => { uiSound('tap'); setTyping(false); onPlayer(p.id); }}>
              <ChildAvatar pid={p.id} size={40} />
              <span class="s-parent__choice-text"><span class="s-parent__choice-label">{p.name}</span>{on && auto && <span class="s-parent__choice-hint">automático</span>}</span>
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={other} class={cx('s-parent__choice tone-lilac', other && 'is-on')}
          onClick={() => { uiSound('tap'); if (named) { setTyping(false); onName(''); } else setTyping(t => !t); }}>
          <Icon name="pencil" size={26} /><span class="s-parent__choice-label">Otro nombre</span>
        </button>
      </div>
      {other && <NameField label="¿Cómo se llama?" saved={chosen && 'name' in chosen ? chosen.name : ''} placeholder={BOOK_NAMES[role]} clean={tidy} focus={!named}
        onSave={v => { onName(v); setTyping(false); }} />}
      {!other && auto && !now.id && <p class="s-parent__muted">Automático: el cuento le dice «{BOOK_NAMES[role]}».</p>}
    </div>
  );
}

/** A name that is saved when the field is left (or on Enter), if it changed. */
function NameField({ label, saved, placeholder, hint, clean, focus, onSave }: {
  label: string; saved: string; placeholder: string; hint?: (typed: string) => string; clean: (s: string) => string; focus?: boolean; onSave: (v: string) => void;
}) {
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  // (the page can be closed with the keyboard still up: that counts as leaving the field)
  const last = useRef<() => void>(() => { /* set below */ });
  const done = (): void => { const v = clean(text); setText(v); if (v !== saved) onSave(v); };
  last.current = () => { const v = clean(text); if (v !== saved) onSave(v); };
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) box.current?.querySelector('input')?.focus(); return () => last.current(); }, []);
  return (
    <div ref={box} onFocusOut={done}>
      <TextField label={label} value={text} onInput={setText} placeholder={placeholder} hint={hint?.(clean(text))} maxLength={MAX + 6}
        onEnter={() => (document.activeElement as HTMLElement | null)?.blur()} />
    </div>
  );
}
