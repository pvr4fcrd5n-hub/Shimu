/**
 * A scene of "El secreto del Faro" (`scene`, bare, world mode 'story'): somebody speaks, a tap goes on.
 *   lines     the kit's SpeechBubble with the face of who speaks; the 3D world is told who and how (`world.story`)
 *   cues      something happens in the world (the colour jumps out, the lamp fills…): it goes on when it was
 *             seen (`storyDone`), or after `cueMaxMs` whatever happens
 *   asks      the answers are big buttons; a wrong guess gets its reply and the question comes back
 *   clues     a card held up with "¡Pista!", that flies into the notebook with the next tap
 * Only the end of the scene closes the step (`sceneSeen`): left in the middle, it is told again from the start.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../core/config';
import { storyAt } from '../../core/campaign';
import { campaign, readAloud } from '../../core/selectors';
import type { ItemId, NpcId } from '../../core/types';
import type { SfxName } from '../../audio';
import type { Beat, Clue, Feel, SceneCue, Voice } from '../../data/campaign/types';
import { islandLayout } from '../../data/islands';
import { defineScreen, type ScreenComponentProps } from '../app/screens';
import { useApp, useProfileId, useSave, useThumb } from '../app/context';
import { Button, Icon, IconButton, Sheet, SpeechBubble, cx, uiSound, type SpeechChoice, type Tone } from '../kit';
import { NpcPortrait, npcTone } from './shop/parts';
import { Face, HIDDEN, isFace, sparkOf, type UltraLook } from './story/Faces';
import { sceneLook, useSpecs } from './story/ultraLook';
import { Rainbow, colorAt } from './story/Rainbow';
import { ClueCard } from './story/ClueCard';
import { STAGE, placeOn } from './story/go';
import './Scene.css';

const CUE_SFX: Record<SceneCue, SfxName | null> = { gift: 'gift', pop: 'popUp', lamp: 'unlock', peek: 'rustle', puff: 'whoosh', dance: 'chime', snore: 'bubble', dark: 'close', beam: 'dayComplete', glint: 'glint', bloom: 'bloom' };
const TONE: Record<string, Tone> = { lumi: 'honey', bruma: 'paper', rojo: 'coral', naranja: 'peach', amarillo: 'honey', verde: 'leaf', azul: 'sky', anil: 'lilac', violeta: 'berry', ultra: 'lilac' };
/** A clue's way into the notebook. */
const FLY_MS = 620;
/** The last line goes, and only then the island takes taps again. */
const REST_MS = 420;
/** Answers come up under a finger that taps through the lines: they are taken only after it rested this long. */
const ASK_MS = 550;

type Speech = Extract<Beat, { say: string }>;
type Ask = Extract<Beat, { ask: string }>;
/** Scenes seen to their end since the game was opened: those can be skipped (a sister had just watched). */
const seen = new Set<string>();

/** Every line somebody says in some beats, answers included. */
const linesOf = (beats: readonly Beat[]): { text: string; who: Voice }[] => beats.flatMap(b => ('ask' in b ? [{ text: b.ask, who: b.who }, ...b.options.flatMap(o => linesOf(o.reply))] : 'say' in b ? [{ text: b.say, who: b.who }] : []));

function SceneScreen({ props, close }: ScreenComponentProps<'scene'>) {
  const app = useApp();
  const { world, audio } = app;
  const pid = useProfileId();
  const aloud = useSave(s => (pid ? readAloud(s, pid) : false), [pid]);
  const book = useSave((s, env) => (pid ? campaign(s, env, pid) : null), [pid]);
  // the scene as it was when it opened: the save moves on while it ends
  const scene = useMemo(() => {
    const p = pid ? app.game.store.get().profiles[pid] : undefined;
    const at = p && storyAt(app.game.data, p);
    if (!p || !at?.chapter || (!props.opening && !(at.step && at.met))) return null;
    const step = props.opening ? null : at.step!;
    const layout = islandLayout(p.world.island), place = step?.place;
    const spot = place && (step!.island ?? at.chapter.island) === p.world.island && layout ? placeOn(layout, place) : null;
    const me = world.playerPos(), near = !!spot && Math.hypot(spot.at.x - me.x, spot.at.z - me.z) < STAGE;
    return {
      key: `${at.ch}:${step ? at.st : 'opening'}`, chapter: at.ch, number: at.ch + 1, title: at.chapter.title, step: at.st, goal: step?.goal,
      beats: step ? step.scene : at.chapter.opening, spark: at.chapter.spark ?? at.chapter.guest, gift: step?.gift?.items ?? [],
      clues: at.chapter.clues, at: near ? place! : step?.goal.type === 'follow' ? { at: step.goal.at[step.goal.at.length - 1]! } : null,
      last: !!step && at.st === at.chapter.steps.length - 1,
    };
  }, []);

  const specs = useSpecs(pid);
  const [queue, setQueue] = useState<Beat[]>(scene?.beats.slice() ?? []);
  const [i, setI] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [clue, setClue] = useState<{ c: Clue; fly: boolean } | null>(null);
  const [gift, setGift] = useState(false);
  const [notes, setNotes] = useState(false);
  const [got, setGot] = useState(0); // bumps the notebook
  const ended = useRef(false);
  /** When the answers came up or were last tapped; not up yet = Infinity, so a tap in their very first frame is not taken either. */
  const tapped = useRef(Infinity);
  const [over, setOver] = useState(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void): void => { timers.current.push(window.setTimeout(fn, ms)); };

  useEffect(() => {
    if (!scene) { close(); return; }
    world.story({ op: 'open', at: scene.at });
    audio.sfx('talkOpen');
    audio.prepare(linesOf(scene.beats).map(l => ({ text: l.text, lang: 'es' as const, who: l.who })));
    return () => { timers.current.forEach(clearTimeout); world.story({ op: 'close' }); audio.stopSay(); };
  }, []);

  const beat = queue[i];
  useEffect(() => {
    if (!beat) return;
    const offs: (() => void)[] = [];
    const cue = 'cue' in beat ? beat.cue : undefined;
    if (cue) {
      setWaiting(true);
      let over = false;
      const done = (): void => { if (over) return; over = true; tapped.current = performance.now(); if ('who' in beat) setWaiting(false); else next(); };
      offs.push(world.on('storyDone', e => { if (e.cue === cue) done(); }));
      const late = window.setTimeout(done, CONFIG.campaign.cueMaxMs);
      offs.push(() => { over = true; window.clearTimeout(late); });
      const own = 'who' in beat && sparkOf(beat.who) ? sparkOf(beat.who)!.id : scene?.spark;
      const sfx = cue === 'pop' && own === HIDDEN?.id ? 'seen' : CUE_SFX[cue];
      if (sfx) audio.sfx(sfx);
      if (cue === 'gift') setGift(true);
      world.story({ op: 'cue', cue, ...(own ? { spark: own } : {}) });
    } else setWaiting(false);
    if ('who' in beat) {
      const text = 'ask' in beat ? beat.ask : beat.say;
      world.story({ op: 'say', who: beat.who, feel: beat.feel ?? 'happy' });
      if (aloud) app.say(text, 'es', { who: beat.who });
    }
    return () => { for (const f of offs) f(); };
  }, [i, queue]);

  // the answers stand higher than a line does: the world looks for its people in what is left
  const foot = useRef<HTMLDivElement>(null), asks = !!beat && 'ask' in beat && !waiting;
  useLayoutEffect(() => {
    const el = foot.current;
    const cover = (px: number | null): void => { const c = px === null ? null : { bottom: px }; if (JSON.stringify(app.ui.get().cover ?? null) !== JSON.stringify(c)) app.ui.set({ cover: c }); };
    if (!asks || !el) { cover(null); return; }
    const measure = (): void => { const h = Math.round(window.innerHeight - (el.firstElementChild ?? el).getBoundingClientRect().top + 8); cover(h > insetsOf(window.innerWidth, window.innerHeight).bottom ? h : null); };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => { ro.disconnect(); cover(null); };
  }, [asks, i]);

  if (!scene || !beat) return null;

  function finish(then?: () => void): void {
    if (ended.current) return;
    ended.current = true;
    seen.add(scene!.key);
    if (props.opening) app.ok(app.actions.startChapter());
    else app.ok(app.actions.sceneSeen({ chapter: scene!.chapter, step: scene!.step }));
    if (then) { then(); return; }
    // (a finger that taps on and on must not press what lies under the last line)
    setOver(true);
    later(REST_MS, close);
  }
  function next(): void {
    if (clue && !clue.fly) {
      const c = clue.c;
      setClue({ c, fly: true });
      audio.sfx('page');
      later(FLY_MS, () => { setClue(cur => (cur?.c.id === c.id ? null : cur)); setGot(n => n + 1); });
    }
    setGift(false);
    tapped.current = Infinity;
    if (i + 1 < queue.length) setI(i + 1); else finish();
  }
  const answer = (b: Ask, k: number): void => {
    const o = b.options[k];
    if (!o) return;
    tapped.current = Infinity;
    setQueue([...queue.slice(0, i + 1), ...o.reply, ...(o.again ? [b] : []), ...queue.slice(i + 1)]);
    setI(i + 1);
  };
  const typed = (): void => {
    tapped.current = performance.now();
    if (!('say' in beat) || !beat.clue) return;
    const c = scene.clues.find(x => x.id === beat.clue);
    if (c && clue?.c.id !== c.id) { setClue({ c, fly: false }); audio.sfx('found'); }
  };

  const lastBeat = i === queue.length - 1;
  // after talking to a friend, the usual chat is one tap away
  const friend = lastBeat && !scene.last && scene.goal?.type === 'meet' && scene.at && 'npc' in scene.at ? scene.at.npc : null;
  const talk = beat as Speech | Ask;
  const speaks = 'who' in beat;
  const choices: SpeechChoice[] | undefined = !speaks || waiting ? undefined
    : 'ask' in beat ? beat.options.map((o, k) => ({ value: String(k), label: o.text, variant: 'secondary' as const }))
    : friend ? [{ value: 'on', label: '¡Seguir!', icon: 'explore' as const, variant: 'primary' as const }, { value: 'talk', label: 'Platicar', icon: 'heart' as const, variant: 'secondary' as const }]
    : undefined;
  const look = speaks && beat.who === HIDDEN?.id ? sceneLook(app.game.data.campaign, scene.chapter, scene.step, queue.slice(0, i + 1), specs) : 'whole';
  const text = !speaks ? '' : 'ask' in beat ? beat.ask : beat.say;

  return (
    <div class={cx('s-scene', over && 'is-over')} data-scene={scene.key} data-beat={i} data-of={queue.length} data-wait={waiting ? '' : undefined}>
      <div class="s-scene__top">
        <button type="button" class="s-scene__notes k-hud" key={`n${got}`} data-got={got || undefined} onClick={() => { uiSound('open'); setNotes(true); }} aria-label="Mis pistas">
          <Icon name="search" size={30} /><span>Pistas</span>
        </button>
        <span class="s-scene__title k-hud"><small>Capítulo {scene.number}</small>{scene.title}</span>
        {seen.has(scene.key) && <Button size="sm" variant="secondary" hud icon="next" onClick={() => finish()}>Saltar</Button>}
        <IconButton icon="close" label="Luego" hud onClick={close} sound="close" />
      </div>

      <div class="s-scene__mid">
        {gift && <Gift items={scene.gift.map(g => g.item)} />}
        {clue && (
          <div class={cx('s-scene__clue', clue.fly && 'is-flying')} role="status" key={clue.c.id}>
            <b class="u-washi">¡Pista!</b>
            <ClueCard clue={clue.c} />
          </div>
        )}
      </div>

      <div class="s-scene__bottom" ref={foot}>
        {speaks && (
          <SpeechBubble
            key={`${i}#${text}`}
            name={talk.as ?? nameOf(app.game.data.npcs[talk.who as NpcId]?.name, talk.who)}
            text={text}
            tone={TONE[talk.who] ?? npcTone(talk.who as NpcId)}
            avatar={<Portrait who={talk.who} feel={talk.feel ?? 'happy'} look={look} />}
            choices={choices}
            onChoice={v => {
              const was = tapped.current;
              tapped.current = performance.now();
              if (tapped.current - was < ASK_MS) return;
              if ('ask' in beat) answer(beat, Number(v));
              else if (v === 'talk' && friend) finish(() => app.ui.replace('talk', { npc: friend }));
              else next();
            }}
            onNext={choices || waiting ? undefined : next}
            onTyped={typed}
            onSpeak={() => app.say(text, 'es', { who: talk.who })}
            class={cx('s-scene__say', 'ask' in beat && 'is-ask')}
          />
        )}
      </div>

      <Sheet open={notes} onClose={() => setNotes(false)} title="Mis pistas" icon="search" iconTone="lilac" size="md">
        <Notes lamp={book?.now.lamp ?? []} hidden={!!book?.now.hidden} look={specs ? 'whole' : 'lines'} clues={book?.clues ?? []} />
      </Sheet>
    </div>
  );
}

/** The part of the screen that the title and a line of the bubble cover. */
function insetsOf(w: number, h: number): { top: number; bottom: number } {
  return w > h ? { top: 84, bottom: Math.round(Math.min(300, h * 0.36)) } : { top: 96, bottom: Math.round(Math.min(360, h * 0.38)) };
}

const nameOf = (npc: string | undefined, who: Voice): string => npc ?? sparkOf(who)?.name ?? (who === 'bruma' ? 'Bruma' : 'Lumi');

function Portrait({ who, feel, look }: { who: Voice; feel: Feel; look: UltraLook }) {
  return isFace(who) ? <span class="s-scene__face"><Face who={who} feel={feel} size={92} look={look} /></span> : <NpcPortrait npc={who} size={88} />;
}

/** What the notebook says, without leaving the scene: some answers are in there. */
function Notes({ lamp, hidden, look, clues }: { lamp: boolean[]; hidden: boolean; look: UltraLook; clues: Clue[] }) {
  const app = useApp();
  const [face, setFace] = useState<number | null>(null);
  const s = face === null ? null : colorAt(face);
  return (
    <div class="s-scene__sheet">
      <Rainbow lamp={lamp} hidden={hidden} look={look} picked={face} onPick={k => { uiSound('tap'); setFace(k); app.say(colorAt(k).english, 'en'); }} />
      <p class="s-scene__color" style={{ '--c': s?.colors[2] }}>{s ? <><b>{s.name}</b> <span lang="en">{s.english}</span></> : 'Toca una carita.'}</p>
      {clues.length > 0 ? <div class="s-scene__clues" role="list">{clues.map((c, k) => <ClueCard key={c.id} clue={c} i={k} />)}</div> : <p class="s-scene__color">Todavía no hay pistas.</p>}
    </div>
  );
}

function Gift({ items }: { items: ItemId[] }) {
  if (!items.length) return null;
  return <div class="s-scene__gift k-hud" role="status">{items.map(id => <GiftItem key={id} item={id} big={items.length === 1} />)}</div>;
}
function GiftItem({ item, big }: { item: ItemId; big: boolean }) {
  const app = useApp();
  const url = useThumb({ kind: 'item', item, size: 256 });
  return <span class={cx('s-scene__gift-item', big && 'is-big')}><span>{url && <img src={url} alt="" draggable={false} />}</span><b>{app.game.data.items[item]?.name}</b></span>;
}

defineScreen({
  id: 'scene',
  layout: 'bare',
  ownsRewards: true,
  world: 'story',
  insets: insetsOf,
  component: SceneScreen,
});
