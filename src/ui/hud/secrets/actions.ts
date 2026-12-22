/** What the HUD and the bridge do with a secret: count it, show its card, pay a wish, give a boot. */
import { WISHES, type PressId } from '../../../data/secrets';
import type { App } from '../../app/context';
import { secretHud, type SecretCard } from './state';

/** Counts a secret for the player who is here now; the first time its card is shown (after `wait` ms, if something else is being read). */
export function foundSecret(app: App, id: string, wait = 0): void {
  const r = app.actions.seeSecret(id);
  if (!r.ok || !r.value.first) return;
  const def = app.game.data.secrets?.secrets.find(s => s.id === id);
  if (!def) return;
  const card: SecretCard = { kind: 'secret', id, title: def.title, line: def.line, reward: r.value.reward, found: r.value.found, total: r.value.total }, who = app.game.store.get().activeProfile;
  const show = (): void => { if (app.game.store.get().activeProfile === who) { app.audio.sfx('rare'); showCard(card); } };
  if (wait) window.setTimeout(show, wait); else show();
}
export const showCard = (card: SecretCard): void => secretHud.set({ cards: [...secretHud.get().cards, card] });

/** The extra button was pressed. A pearl is paid here, before the fountain answers. */
export function pressSecret(app: App, id: PressId): void {
  if (id !== 'deseo') { app.world.playSecret(id); return; }
  const r = app.actions.throwPearl();
  if (!r.ok) { app.ok(r); return; }
  wishLine = r.value.wish.line;
  app.world.playSecret('deseo', Math.max(0, WISHES.findIndex(w => w.id === r.value.wish.id)));
}
let wishLine = '';
/** What the wish that is ending says (once). */
export const takeWish = (): string => { const was = wishLine; wishLine = ''; return was; };

/** The answer to «¿Me la regalas?». */
export function answerBoot(app: App, yes: boolean): void {
  secretHud.set({ ask: false });
  if (!yes) { app.world.playSecret('pulpo', -1); return; }
  const r = app.actions.giveBoot();
  if (!r.ok) { app.ok(r); return; }
  app.world.playSecret('pulpo', r.value.boots);
}
