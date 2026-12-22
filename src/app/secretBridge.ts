/**
 * The secrets' part of the bridge (Secretos): the save tells the world what this player has found, the
 * world tells the rules what happened, and both tell the HUD what to say (src/ui/hud/secrets).
 */
import { secretBook, whisper } from '../core/selectors';
import { SAY, SPEAKERS, type SpeakerId } from '../data/secrets';
import { isSfxName } from '../audio/sfx';
import type { SecretCue, SecretLook } from '../engine/api';
import type { App } from '../ui/app/context';
import { foundSecret, showCard, takeWish } from '../ui/hud/secrets/actions';
import { secretHud, takeTitleSong } from '../ui/hud/secrets/state';
import { prefersReducedMotion, toast } from '../ui/kit';

export interface SecretBridge {
  /** The save, the open screens or the island may have changed. */
  sync(): void;
  dispose(): void;
}

export function startSecrets(app: App): SecretBridge {
  const { game, world, ui, audio, actions } = app;
  let key = '', who: string | null = null, sayTimer = 0, seq = 1, over = false;
  const hush = (): void => { window.clearTimeout(sayTimer); secretHud.set({ say: null }); };

  const say = (speaker: string, text: string, hold: number): void => {
    window.clearTimeout(sayTimer);
    secretHud.set({ say: { key: seq++, who: speaker, text } });
    const voice = (SPEAKERS[speaker as SpeakerId] as { voice?: string } | undefined)?.voice;
    // (a snore is only read)
    if (text !== SAY.sheepSleep) app.say(text.replace(/[«»]/g, ''), speaker === 'borrego' ? 'en' : 'es', voice ? { who: voice } : undefined);
    sayTimer = window.setTimeout(() => secretHud.set({ say: null }), hold * 1000);
  };

  const cue = (c: SecretCue): void => {
    if (over) return;
    switch (c.what) {
      case 'near':
        if (c.id === 'pulpo' && !secretHud.get().ask) { audio.sfx('talkOpen'); app.say(SAY.bootAsk, 'es', { who: SPEAKERS.tentaculo.voice }); }
        secretHud.set({ near: c.id === 'pulpo' ? null : c.id, ask: c.id === 'pulpo' });
        break;
      case 'scene': secretHud.set({ scene: c.on }); break;
      case 'say': say(c.who, c.text, c.hold); break;
      case 'hush': hush(); takeWish(); break;
      case 'sound': if (isSfxName(c.name)) audio.sfx(c.name, { pitch: 2 ** ((c.pitch ?? 0) / 12), gain: c.gain ?? 1 }); break;
      case 'done':
        // (the result of a wish is read first, and then the card)
        if (c.id === 'deseo') { const text = takeWish(); if (text) toast({ text, icon: 'pearl', tone: 'sky', id: 'wish', duration: 3200 }); foundSecret(app, c.id, text ? 3300 : 0); break; }
        foundSecret(app, c.id);
        break;
      case 'duck': {
        const r = actions.findDuck(c.id), d = game.data.secrets?.ducks.find(q => q.id === c.id);
        if (r.ok && r.value.first && d) { audio.sfx(r.value.prize ? 'unlock' : 'sticker'); showCard({ kind: 'duck', id: d.id, name: d.name, costume: d.costume, found: r.value.found, total: r.value.total, prize: r.value.prize }); }
        break;
      }
      case 'bigDuck': actions.seeBigDuck(); break;
    }
  };
  const off = world.on('secret', cue);

  return {
    sync(): void {
      if (over) return;
      const save = game.store.get(), pid = save.activeProfile, p = pid ? save.profiles[pid] : undefined;
      if (pid !== who) { who = pid; key = ''; hush(); secretHud.clear(); secretHud.set({ cards: [] }); }
      if (!p || !pid) { if (key !== 'none') { key = 'none'; world.setSecrets(null); } return; }
      const env = game.env(), book = secretBook(save, env, pid), boot = game.data.secrets?.boots.item ?? '';
      if (book) {
        const look: SecretLook = {
          seen: book.found.map(f => f.id), ducks: book.ducks.filter(d => d.found).map(d => d.id), bigDuck: book.bigDuck,
          boots: book.boots, hasBoot: (p.inventory[boot] ?? 0) > 0, whisper: whisper(save, env, pid), calm: prefersReducedMotion(),
        };
        const k = JSON.stringify(look);
        if (k !== key) { key = k; world.setSecrets(look); }
      }
      // the title sang for whoever comes in next
      if (!ui.get().stack.length && ui.get().worldReady && takeTitleSong()) foundSecret(app, 'titulo');
    },
    dispose(): void { over = true; window.clearTimeout(sayTimer); off(); secretHud.clear(); },
  };
}
