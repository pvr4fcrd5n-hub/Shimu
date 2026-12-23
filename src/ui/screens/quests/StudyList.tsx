/**
 * Mi día → Estudio: today's study quests of the active player (`selectors.studyToday`).
 *   card     subject colour and icon, title, "Con <maestro> · N preguntas", rewards, status; a done
 *            card shows its stars (and the grade of an exam when the family shows grades).
 *   action   "Empezar" opens `lesson` with the quest; "Seguir" when a draft of that lesson exists.
 *   extra    when every lesson is done: "Práctica extra" (says whether it still pays today) opens a
 *            practice of the skills studied today.
 *   empty    no packs or no lessons today: "Hoy no hay lecciones. ¡A jugar!".
 */
import { studyToday, type StudyCard } from '../../../core/selectors';
import type { StudyQuest } from '../../../core/types';
import { useApp, useProfileId, useSave } from '../../app/context';
import { EmptyState, Icon, QuestCard, cx } from '../../kit';
import { shortTitle, subjectIcon, subjectTone } from '../lesson/shared';
import { rewardChips, useReader } from './shared';
import './StudyList.css';

/** `quests` is the quest log's study list (kept for the call site); the cards come from studyToday. */
export function StudyList(_: { quests?: StudyQuest[] }) {
  const app = useApp();
  const pid = useProfileId();
  const info = useSave((s, env) => (pid ? studyToday(s, env, pid) : null), [pid]);
  const showGrade = useSave(s => s.family.options.showGradeToChild, []);

  if (!pid || !info || !info.cards.length) {
    return (
      <div class="s-study">
        <EmptyState icon="book" title="Hoy no hay lecciones. ¡A jugar!" text="Cuando tus papás preparen una lección, aparece aquí." class="s-study__empty" />
      </div>
    );
  }

  const open = info.cards.filter(c => c.status === 'open');
  const settled = info.cards.filter(c => c.status !== 'open');
  const draftOf = (c: StudyCard): boolean => !!app.drafts.loadDraft(pid, c.key);

  // extra practice: a pack studied today (taking turns; not one that waits for another), its skills from today's lessons
  const me = app.game.store.get().profiles[pid];
  const packs = [...new Set(info.cards.map(c => c.packId))].filter(id => !me || !app.learning.packWaitsFor(me, id));
  const packId = packs[(info.extraLeft + packs.length) % packs.length] ?? '';
  const ofPack = info.cards.filter(c => c.packId === packId);
  const practice = {
    packId,
    skills: [...new Set(ofPack.flatMap(c => c.skills))],
    mode: 'review' as const,
    questions: ofPack[0]?.questions ?? 8,
  };
  const practiceDraft = !!app.drafts.loadDraft(pid, `practice:${packId}`);
  const packTitle = app.learning.lib.pack(packId)?.title;

  const read = useReader();
  let n = 0;
  return (
    <div class="s-study">
      <div class="s-quests__grid s-study__grid">
        {open.map(c => {
          const resume = draftOf(c);
          return (
            <div key={c.key} class="s-quests__card s-study__card" style={{ animationDelay: `${Math.min(n++, 8) * 45}ms` }}>
              {c.mode === 'exam' && <span class="s-study__tag">Examen</span>}
              {c.extra && <span class="s-study__tag is-extra">Refuerzo</span>}
              <QuestCard
                icon={subjectIcon(c.subject)}
                tone={subjectTone(c.subject)}
                title={shortTitle(c.title)}
                subtitle={resume ? `Con ${c.npcName} · ya empezaste` : `Con ${c.npcName} · ${c.questions} preguntas`}
                onSpeak={read(shortTitle(c.title), `Con ${c.npcName}`)}
                rewards={rewardChips(c.reward)}
                status="open"
                primaryLabel={resume ? 'Seguir' : 'Empezar'}
                primaryIcon={resume ? 'next' : 'book'}
                onPrimary={() => app.ui.open('lesson', { quest: c.id })}
              />
            </div>
          );
        })}

        {!open.length && packs.length > 0 && (
          <div class="s-quests__card s-study__card s-study__extra" style={{ animationDelay: '0ms' }}>
            <QuestCard
              icon="star"
              tone="honey"
              title="Práctica extra"
              subtitle={info.extraPays
                ? `¡Lecciones listas! Repasa${packTitle ? ` ${packTitle}` : ''} y gana otro premio.`
                : '¡Lecciones listas! Hoy ya no da premios, pero tu cerebro sí gana.'}
              rewards={info.extraPays ? rewardChips(info.extraReward) : undefined}
              status="open"
              primaryLabel={practiceDraft ? 'Seguir' : 'Practicar'}
              primaryIcon={practiceDraft ? 'next' : 'book'}
              onPrimary={() => app.ui.open('lesson', { practice })}
            />
          </div>
        )}

        {settled.map(c => (
          <div key={c.key} class={cx('s-quests__card s-study__card is-done is-settled', c.stars && 'has-stars')} style={{ animationDelay: `${Math.min(n++, 8) * 45}ms` }}>
            <QuestCard
              icon={subjectIcon(c.subject)}
              tone={subjectTone(c.subject)}
              title={shortTitle(c.title)}
              subtitle={`Con ${c.npcName}${c.mode === 'exam' && showGrade && typeof c.grade === 'number' ? ` · Calificación: ${c.grade}` : ''}`}
              status={c.status === 'open' ? 'open' : c.status === 'passed' ? 'passed' : 'done'}
              class="s-quests__settled"
            />
            {c.stars && (
              <span class="s-study__stars" aria-label={`${c.stars} de 3 estrellas`}>
                {[1, 2, 3].map(k => <Icon key={k} name="star" size={22} class={cx('s-study__star', k <= c.stars! && 'is-on')} />)}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
