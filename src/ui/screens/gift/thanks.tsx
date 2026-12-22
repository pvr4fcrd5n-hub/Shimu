/** "Dar las gracias": the four phrases as little postcards, on the table (Present.tsx) and in the Buzón (a sheet). */
import { useState } from 'preact/hooks';
import { present } from '../../../core/selectors';
import { useApp, useProfileId, useSave } from '../../app/context';
import { Button, Sheet, confetti, toast, type Tone } from '../../kit';
import { Postcard, useCalm } from './shared';

const TONES: Tone[] = ['berry', 'honey', 'sky', 'leaf'];
export const thanksLine = (name: string): string => `${name} lo va a leer en su Buzón.`;

/** `onSent` after the letter is on its way. */
export function Thanks({ letter, onSent }: { letter: string; onSent: () => void }) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? present(s, env, pid, letter) : null), [pid, letter]);
  const calm = useCalm();
  const send = calm((i: number): void => {
    if (!app.ok(app.actions.thankGift(letter, i))) return;
    app.audio.gift('card');
    app.audio.sfx('letter');
    onSent();
  });
  return <div class="gf-thanks">{(info?.thanks ?? []).map((t, i) => <Postcard key={i} text={t} tone={TONES[i % TONES.length]} onClick={() => send(i)} />)}</div>;
}

/** In the Buzón: a button under an opened present, while the giver can still be thanked. */
export function ThankButton({ letter }: { letter: string }) {
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? present(s, env, pid, letter) : null), [pid, letter]);
  const [open, setOpen] = useState(false);
  if (!info) return null;
  return (
    <>
      {info.canThank && <Button icon="heart" size="md" onClick={() => setOpen(true)} class="s-mail__take">Dar las gracias</Button>}
      <Sheet open={open} onClose={() => setOpen(false)} title={`Gracias, ${info.from.name}`} icon="heart" iconTone="berry" size="sm">
        <Thanks letter={letter} onSent={() => { setOpen(false); confetti({ count: 40 }); toast({ text: thanksLine(info.from.name), icon: 'mail', tone: 'berry', id: 'gift-thanks' }); }} />
      </Sheet>
    </>
  );
}
