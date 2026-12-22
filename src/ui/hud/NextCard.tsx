/**
 * The HUD "next step" card: one line + one big button, from `hud().next`. Lumi sits on it.
 */
import type { ComponentChildren } from 'preact';
import type { NextStep } from '../../core/selectors';
import type { LifeQuest, Quest } from '../../core/types';
import { useEffect, useState } from 'preact/hooks';
import { Button, Card, Icon, ProgressBar, cx, isIconName, type IconName, type QuestReward, type Tone } from '../kit';
import { useApp } from '../app/context';
import { Lumi, type LumiMood } from './Lumi';
import { LumiTickle } from './secrets/LumiTickle';
import { goStory } from '../screens/story/go';
import { plural } from './util';

export function questIcon(q: Quest): IconName {
  return isIconName(q.icon) ? q.icon : q.kind === 'island' ? 'explore' : q.kind === 'study' ? 'book' : 'quests';
}

export function questRewards(q: Quest): QuestReward[] {
  const out: QuestReward[] = [];
  if (q.reward.pearls) out.push({ icon: 'pearl', amount: q.reward.pearls, label: 'perlas' });
  if (q.reward.stars) out.push({ icon: 'star', amount: q.reward.stars, label: 'estrellas' });
  if (q.reward.xp && out.length === 0) out.push({ icon: 'xp', amount: q.reward.xp, label: 'experiencia' });
  return out;
}

function Step({ icon, tone, title, sub, action, mood = 'happy', progress, rewards }: { icon: IconName; tone: Tone; title: string; sub?: string; action: ComponentChildren; mood?: LumiMood; progress?: { value: number; max: number }; rewards?: QuestReward[] }) {
  return (
    <div class="h-next">
      <LumiTickle mood={mood} size={58} class="h-next__lumi" />
      <Card hud padding="sm" class="h-step">
        <span class={cx('h-step__medal', `tone-${tone}`)} aria-hidden="true">
          <Icon name={icon} size={38} />
        </span>
        <div class="h-step__text">
          <p class="h-step__title">{title}</p>
          {/* the note and the prizes: stacked, or side by side where the screen is low */}
          <div class="h-step__meta">
            {sub && <p class="h-step__sub">{sub}</p>}
            {rewards && rewards.length > 0 && (
              <span class="h-step__rewards" aria-label={rewards.map(r => `${r.amount} ${r.label ?? ''}`).join(', ')}>
                {rewards.map(r => <span key={r.icon} class="h-step__reward"><Icon name={r.icon} size={20} />{r.amount}</span>)}
              </span>
            )}
          </div>
          {progress && (
            <span class="h-step__prog">
              <ProgressBar value={progress.value} max={progress.max} tone="sky" size="sm" ariaLabel="Avance" />
              <span class="h-step__progtext">{progress.value}/{progress.max}</span>
            </span>
          )}
        </div>
        <div class="h-step__act">{action}</div>
      </Card>
    </div>
  );
}

/** How long the "¡Bien hecho!" card stays before the next task shows (also stops a double tap). */
const DONE_MS = 1400;

/**
 * The next task of the day, done right here. One compact row (the island keeps the screen): the
 * task picture, its title and rewards, and ¡Ya lo hice!. After a tap the card says "¡Bien hecho!"
 * for a moment, so a double tap never ticks off the next task too.
 */
function LifeStep({ q }: { q: LifeQuest }) {
  const app = useApp();
  const [done, setDone] = useState<{ title: string; pending: boolean } | null>(null);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(t);
  }, [done]);
  if (done) {
    return (
      <Step icon="check" tone={done.pending ? 'lilac' : 'leaf'} mood="cheer" title={done.pending ? '¡Anotado!' : '¡Bien hecho!'}
        sub={done.pending ? 'Papás lo van a revisar' : done.title} action={null} />
    );
  }
  const complete = (): void => {
    const r = app.ok(app.actions.completeQuest(q.id));
    if (!r) return;
    setDone({ title: q.title, pending: r.status === 'pending' });
  };
  return (
    <Step icon={questIcon(q)} tone="leaf" title={q.title} sub={q.needsApproval ? 'Papás lo revisan' : undefined} rewards={questRewards(q)}
      action={<Button variant="good" icon="check" sound="success" onClick={complete} class="h-step__done">¡Ya lo hice!</Button>} />
  );
}

export function NextCard({ next }: { next: NextStep }) {
  const app = useApp();
  const { ui, actions } = app;

  switch (next.kind) {
    case 'daily_gift':
      return (
        <Step icon="gift" tone="berry" mood="cheer" title="¡Tu regalo del día!" sub="Lumi te guardó algo"
          action={<Button variant="primary" icon="gift" onClick={() => ui.open('quests', {})}>Abrir</Button>} />
      );
    case 'day_complete':
      return (
        <Step icon="trophy" tone="honey" mood="cheer" title="¡Día completo!" sub="Hiciste todas tus tareas"
          action={<Button variant="good" icon="sparkle" sound="success" onClick={() => app.ok(actions.claimDayComplete())}>¡Festejar!</Button>} />
      );
    case 'boxes':
      return (
        <Step icon="boxSmall" tone="lilac" title={`Tienes ${plural(next.count, 'caja', 'cajas')}`} sub="¿Qué habrá adentro?"
          action={<Button variant="primary" icon="gift" onClick={() => ui.open('box', {})}>Abrir</Button>} />
      );
    case 'claim': {
      if (next.what === 'lighthouse')
        return <Step icon="lighthouse" tone="honey" title="¡Regalo en el Faro!" sub="Lo ganaron entre todos"
          action={<Button variant="primary" icon="next" onClick={() => ui.open('lighthouse', {})}>Ver</Button>} />;
      if (next.what === 'collection')
        return <Step icon="trophy" tone="lilac" title="¡Colección completa!" sub="Reclama tu premio"
          action={<Button variant="primary" icon="next" onClick={() => ui.open('album', { tab: 'collections' })}>Ver</Button>} />;
      return <Step icon="mail" tone="sky" title="Una carta con regalo" sub="Te espera en el Buzón"
        action={<Button variant="primary" icon="mail" onClick={() => ui.open('mail', {})}>Abrir</Button>} />;
    }
    case 'quest': {
      const q = next.quest;
      if (q.kind === 'life') return <LifeStep q={q} />;
      if (q.kind === 'study') {
        return <Step icon={questIcon(q)} tone="sky" title={q.title} sub="Estudio"
          action={<Button variant="primary" icon="next" onClick={() => ui.open('quests', { tab: 'study' })}>Ir</Button>} />;
      }
      return (
        <Step icon={questIcon(q)} tone="sky" title={q.title} progress={{ value: q.progress, max: q.target }}
          action={<Button variant="primary" icon="quests" onClick={() => ui.open('quests', { tab: 'island' })}>Ver</Button>} />
      );
    }
    // the real day is done: the story goes on
    case 'story': {
      const { now } = next;
      if (now.state === 'ready') {
        return <Step icon="lighthouse" tone="lilac" mood="cheer" title={now.chapter ? '¡Se abrió un capítulo!' : 'El secreto del Faro'} sub={now.title}
          action={<Button variant="primary" icon="book" onClick={() => ui.open('story', {})}>Abrir</Button>} />;
      }
      return <Step icon="lighthouse" tone="lilac" title={now.todo} sub={now.need > 1 ? undefined : now.title}
        progress={now.need > 1 ? { value: now.have, max: now.need } : undefined}
        action={<Button variant="primary" icon="explore" onClick={() => goStory(app)}>¡Vamos!</Button>} />;
    }
    case 'done':
    default:
      return (
        <div class="h-done k-hud" role="status">
          <LumiTickle mood="sleepy" size={44} class="h-done__lumi" />
          <span>¡Todo listo por hoy!</span>
        </div>
      );
  }
}
