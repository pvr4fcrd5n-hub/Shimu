/**
 * Light feedback for game events (shell duty, see docs/UI_BRIEF.md "Who reacts to what"):
 *   reward         on the island: the pearls/stars fly from where the kid tapped into the HUD chip;
 *                  inside a screen: one small toast with the amounts
 *   toast          the core's own kind messages
 *   quest_pending  "Esperando a papás"
 *   letter         "Te llegó una carta"
 *   …a parent's present: "¡Santa dejó un regalo en tu puerta!" (surpriseNotice.ts)
 *   item_new       new clothes or stickers obtained on the island
 *   save_error     a calm note that progress is kept while the game stays open
 * Bigger news are moments (Moments.tsx); sounds and 3D celebrations are the bridge's.
 *
 * Quiet rules: nothing for the kids while the Zona de papás is open (a letter the parent is writing
 * must not pop up "Te llegó una carta" under their fingers); a letter that arrives during a lesson
 * is announced when the lesson closes; no reward / "espera a papás" line over
 * a screen that celebrates its own rewards (`ScreenDef.ownsRewards`) nor on the island, where the
 * HUD card says it. Where toasts sit is the shell's job (Root sets --toast-* so they never cover a
 * screen's header, tabs or main button).
 */
import { useEffect } from 'preact/hooks';
import type { GameEvent, Reward } from '../../core/types';
import { formatNumber, isIconName, rewardBurst, toast, type FxPoint, type IconName, type Tone } from '../kit';
import { useApp } from '../app/context';
import { screenDef } from '../app/screens';
import { recentTap, trackTaps } from './util';
import { surpriseNotice } from './surpriseNotice';

const TOAST_ICON: Record<string, IconName> = { comodin: 'freeze', faro: 'lighthouse' };
const TOAST_TONE: Record<string, Tone> = { info: 'sky', good: 'leaf', warn: 'honey' };

/** "+8 perlas · +1 estrella" */
export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.pearls) parts.push(`+${formatNumber(r.pearls)} ${r.pearls === 1 ? 'perla' : 'perlas'}`);
  if (r.stars) parts.push(`+${formatNumber(r.stars)} ${r.stars === 1 ? 'estrella' : 'estrellas'}`);
  if (!parts.length && r.xp) parts.push(`+${formatNumber(r.xp)} de experiencia`);
  return parts.join(' · ');
}

export function GameToasts() {
  const app = useApp();

  useEffect(() => {
    trackTaps();
    const { game, ui } = app;
    let burstSlot = 0;
    let lastSlotAt = 0;
    const hudShown = (): boolean => ui.get().stack.length === 0 && ui.get().worldReady && !!game.store.get().activeProfile;
    const grownUps = (): boolean => ui.isOpen('parent');
    const topOwnsRewards = (): boolean => { const t = ui.top(); return !!t && !!screenDef(t.id)?.ownsRewards; };
    const fromPoint = (): FxPoint => {
      const tap = recentTap();
      if (tap) return tap;
      // nothing tapped (an Aventura finished by walking…): from just above the player, mid screen
      return { x: window.innerWidth / 2, y: window.innerHeight * 0.5 };
    };

    const onReward = (r: Reward, reason: string): void => {
      if (!r.pearls && !r.stars && !r.xp) return;
      if (hudShown()) {
        const now = performance.now();
        burstSlot = now - lastSlotAt < 900 ? burstSlot + 1 : 0;
        lastSlotAt = now;
        const base = fromPoint();
        const from = { x: base.x, y: base.y - burstSlot * 26 };
        if (r.pearls) rewardBurst({ from, to: 'pearl', icon: 'pearl', amount: r.pearls });
        if (r.stars) rewardBurst({ from: { x: from.x + 24, y: from.y }, to: 'star', icon: 'star', amount: r.stars });
        if (!r.pearls && !r.stars && r.xp && reason !== 'find') rewardBurst({ from, to: 'xp', icon: 'xp', amount: r.xp, count: 3 });
        return;
      }
      // inside a screen the HUD chips are hidden: one quiet line instead, unless the screen
      // celebrates it itself or a moment card will
      if (!r.pearls && !r.stars) return;
      if (grownUps() || topOwnsRewards()) return;
      if (reason === 'day_complete' || reason === 'level_up') return;
      toast({ text: `¡Bien hecho! ${rewardText(r)}`, icon: r.stars ? 'star' : 'pearl', tone: 'honey', id: 'reward', duration: 2200 });
    };

    const letterToast = (from: string): void => {
      toast({ text: `¡Te llegó una carta ${from.startsWith('Capitán ') ? 'del' : from.startsWith('Doctora ') ? 'de la' : 'de'} ${from}!`, icon: 'mail', tone: 'sky', id: 'letter', duration: 3600 });
    };
    // a letter that came in the middle of a lesson or a chat in English (and the passport that follows it): said once it is closed
    const busy = (): boolean => ui.isOpen('lesson') || ui.isOpen('chat') || ui.isOpen('passport');
    let heldLetter: string | null = null;
    const surprise = surpriseNotice(app, () => hudShown() && !ui.get().moments.length);
    const offUi = ui.subscribe(() => {
      surprise();
      if (!heldLetter || busy()) return;
      const from = heldLetter;
      heldLetter = null;
      if (!ui.isOpen('mail') && !grownUps()) letterToast(from);
    });

    const on = (e: GameEvent): void => {
      const pid = game.store.get().activeProfile;
      if ('profile' in e && e.profile !== pid) return;
      switch (e.type) {
        case 'reward':
          onReward(e.reward, e.reason);
          break;
        case 'toast':
          toast({ text: e.text, icon: (e.icon && (TOAST_ICON[e.icon] ?? (isIconName(e.icon) ? e.icon : undefined))) || 'sparkle', tone: TOAST_TONE[e.tone ?? 'info'] ?? 'sky', duration: 3600 });
          break;
        case 'quest_pending':
          if (grownUps() || topOwnsRewards() || hudShown()) break;
          toast({ text: `¡Anotado! “${e.quest.title}” espera a papás.`, icon: 'parent', tone: 'lilac', id: 'pending', duration: 3200 });
          break;
        case 'letter':
          if (e.letter.wrap && e.letter.from.kind === 'parent') { surprise(); break; }
          if (ui.isOpen('mail') || grownUps()) break;
          if (busy()) { heldLetter = e.letter.from.name; break; }
          letterToast(e.letter.from.name);
          break;
        case 'item_new': {
          if (!hudShown() || grownUps()) break; // screens show what they give
          const def = game.data.items[e.item];
          if (!def || (def.kind !== 'outfit' && def.kind !== 'sticker')) break; // finds and fruit have their own line
          toast({ text: `¡Nuevo! ${def.name}`, icon: def.kind === 'outfit' ? 'outfits' : 'sparkle', tone: 'berry', duration: 3200 });
          break;
        }
        case 'save_error':
          toast({ text: e.message, icon: 'save', tone: 'coral', id: 'save-error', duration: 6000 });
          break;
        default:
          break;
      }
    };
    const offBus = game.bus.on(on);
    return () => { offBus(); offUi(); };
  }, [app]);

  return null;
}
