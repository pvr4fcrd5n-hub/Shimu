/**
 * Estudio: one player's study plan and how it is going. Lessons per day and questions per lesson
 * (steppers, saved at once with `setStudyPlan`), "Refuerzo" (one or two lessons more a day of one subject), the subjects (a switch per study pack: in the plan or
 * not; at least one stays on while there are lessons), and "Cómo va" from the learning engine's
 * `parentReport` in plain words. The words live in `studyText.ts`.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CONFIG } from '../../../core/config';
import { boostCount } from '../../../core/learning';
import { chats, errorText, library, studyPlanInfo, studyToday } from '../../../core/selectors';
import type { StudyPlanPatch } from '../../../core/quests';
import type { ContentPack, ProfileId, SubjectId } from '../../../core/types';
import { useApp, useSave } from '../../app/context';
import { Button, EmptyState, Icon, ProgressBar, Stepper, Toggle, cx, uiSound } from '../../kit';
import { subjectIcon, subjectTone } from '../lesson/shared';
import { Choices, Note, Section, notify } from './common';
import {
  booksLine, boostChip, boostMeaning, boostToast, canSwitchOff, capNote, chatsLine, everyDayLine, groupPacks, lessonsText, minutesText, nextLine, packOn, packsOnCount, perDayHint, perDayToast,
  questionsText, reportView, startNowToast, subjectName, todayLine, waitLine, waitToast,
} from './studyText';

/** Re-render when study content arrives or changes (packs load after launch). */
function useContentTick(): number {
  const app = useApp();
  const [tick, setTick] = useState(0);
  useEffect(() => app.content.subscribe(() => setTick(t => t + 1)), [app]);
  return tick;
}

export function StudyPage() {
  const app = useApp();
  const kids = useSave(save => save.order.filter(id => save.profiles[id]).map(id => ({ id, name: save.profiles[id].name })));
  const active = useSave(save => save.activeProfile);
  const [picked, setPicked] = useState<ProfileId | null>(null);
  const pid = picked && kids.some(k => k.id === picked) ? picked : (active && kids.some(k => k.id === active) ? active : kids[0]?.id ?? null);

  if (!pid) {
    return <EmptyState icon="estudio" title="Aún no hay jugadores" text="Cuando haya jugadores podrás ver y cambiar su plan de estudio aquí." />;
  }
  return (
    <div class="s-parent__stack s-parent-study">
      {kids.length > 1 && (
        <Choices label="¿De quién es el plan?" value={pid} onChange={v => setPicked(v)}
          options={kids.map(k => ({ value: k.id, label: k.name, tone: 'lilac' as const }))} class="s-parent-study__who" />
      )}
      <PlanFor key={pid} pid={pid} app={app} />
    </div>
  );
}

function PlanFor({ pid, app }: { pid: ProfileId; app: ReturnType<typeof useApp> }) {
  const tick = useContentTick();
  const info = useSave((save, env) => studyPlanInfo(save, env, pid), [pid]);
  const profile = useSave(save => save.profiles[pid] ?? null, [pid]);
  const day = useSave((_s, env) => env.day);
  const dsh = useSave(save => save.family.options.dayStartHour);
  // today's study quests as Mi día shows them (null when the player has not opened today yet)
  const todayCount = useSave((save, env) => (save.profiles[pid]?.day.day === env.day ? studyToday(save, env, pid)?.cards.filter(c => !c.extra).length ?? null : null), [pid]);
  // the subject of each lesson of today's "Refuerzo", finished or not
  const extraToday = useSave((save, env) => (studyToday(save, env, pid)?.cards.filter(c => c.extra).map(c => c.subject) ?? []).join(), [pid]).split(',').filter(Boolean) as SubjectId[];
  // keys of today's open lessons: one with a draft on this device is a lesson in progress (a plan change keeps it unless it removes that lesson)
  const openKeys = useSave((save, env) => (studyToday(save, env, pid)?.cards.filter(c => c.status === 'open').map(c => c.key).join('\n') ?? ''), [pid]);
  // unit lists of packs switched off here, so switching one back on restores it instead of 'all'
  const offUnits = useRef<Record<string, string[]>>({});
  const content = useMemo(() => app.content.get(), [tick]);
  const packs = useMemo(() => app.learning.lib.packs().slice(), [tick]);
  const report = useMemo(() => (profile ? reportView(app.learning.parentReport(profile, day, dsh)) : null), [profile, day, dsh, tick]);

  const books = useSave((save, env) => library(save, env, pid), [pid]);
  const talks = useSave((save, env) => chats(save, env, pid), [pid]);

  if (!info || !profile) return null;
  const name = profile.name;
  const stage = profile.stage;
  const known = packs.map(p => p.id);
  const onCount = packsOnCount(info.packs, known);
  const boostSubjects = app.learning.boostOptions(profile);
  const boost: SubjectId | 'none' = app.learning.boostSubject(profile) ?? 'none';
  const boostLessons = boostCount(profile) || 1;
  const inProgress = openKeys !== '' && openKeys.split('\n').some(key => !!app.drafts.loadDraft(pid, key));

  const save = (patch: StudyPlanPatch): boolean => {
    const r = app.actions.setStudyPlan(pid, patch);
    if (!r.ok) {
      uiSound('error');
      notify({ text: errorText(r.error, 'setStudyPlan'), icon: 'info', tone: 'peach' });
      return false;
    }
    return true;
  };

  const setPerDay = (n: number): void => {
    if (n === info.sessionsPerDay) return;
    if (!save({ sessionsPerDay: n })) return;
    notify({ text: perDayToast(name, n, info.maxStudyQuestsPerDay), icon: 'estudio', tone: n === 0 ? 'sky' : 'leaf' });
  };
  const setQuestions = (n: number): void => {
    if (n !== info.questionsPerSession) save({ questionsPerSession: n });
  };
  const toggle = (pack: ContentPack, on: boolean): void => {
    if (!on && !canSwitchOff(info.packs, known, pack.id, info.sessionsPerDay)) {
      uiSound('error');
      notify({ text: 'Deja al menos una materia, o pon 0 lecciones por día.', icon: 'info', tone: 'honey' });
      return;
    }
    const was = info.packs[pack.id];
    const back = offUnits.current[pack.id];
    if (!save({ packs: { [pack.id]: on ? (back && back.length ? back : 'all') : [] } })) return;
    if (!on && Array.isArray(was) && was.length) offUnits.current[pack.id] = was.slice();
    if (on) delete offUnits.current[pack.id];
    notify(on
      ? { text: `${pack.title}: en el plan de ${name}`, icon: 'check', tone: 'leaf' }
      : { text: `${pack.title}: fuera del plan`, icon: 'close', tone: 'sky' });
  };
  // a subject that waits for another one: started now, or back to waiting its turn
  const startNow = (pack: ContentPack, before: string, on: boolean): void => {
    if (!save({ now: { [pack.id]: on } })) return;
    const day = app.game.store.get().profiles[pid]?.day;
    const today = !!day && day.day === app.game.env().day && day.quests.some(q => q.kind === 'study' && q.packId === pack.id && q.status === 'open');
    notify(on
      ? { text: startNowToast(pack.title, today), icon: 'check', tone: 'leaf' }
      : { text: waitToast(pack.title, before), icon: 'calendar', tone: 'sky' });
  };
  const setBoost = (s: SubjectId | 'none', n = 0): void => {
    if (!save(n ? { boostLessons: n as 1 | 2 } : { boost: s })) return;
    const now = app.game.store.get().profiles[pid];
    const today = studyToday(app.game.store.get(), app.game.env(), pid)?.cards.some(c => c.extra && c.status === 'open' && c.subject === s) ?? false;
    notify({ text: boostToast(name, s, now ? boostCount(now) : 0, today), icon: s === 'none' ? 'close' : 'check', tone: s === 'none' ? 'sky' : 'leaf' });
  };
  const allowMore = (): void => {
    if (app.ok(app.actions.setOptions({ maxStudyQuestsPerDay: info.sessionsPerDay })) === null) return;
    notify({ text: `Ahora pueden tener hasta ${lessonsText(info.sessionsPerDay).toLowerCase()} al día`, icon: 'check', tone: 'leaf' });
  };

  // packs that fit the player's play style first, then the others under their own label
  const groups = groupPacks(packs, stage);
  const capped = info.sessionsPerDay > info.maxStudyQuestsPerDay;

  return (
    <>
      {!info.here && (
        <Note icon="info" tone="sky">{name} juega en otro dispositivo. Los cambios le llegan allá la próxima vez que se conecte.</Note>
      )}

      <Section title={`Lecciones de ${name}`} icon="estudio" tone="leaf" class="s-parent-study__plan">
        {inProgress && (
          <Note icon="info" tone="honey" class="s-parent-study__draft">{name} tiene una lección a medias y la termina como está. Solo se pierde si quitas su materia o bajas las lecciones de hoy{extraToday.length ? ' (la de refuerzo, si lo cambias)' : ''}.</Note>
        )}
        <div class="s-parent__two s-parent-study__steppers">
          <Stepper
            label="Lecciones por día"
            value={info.sessionsPerDay}
            min={info.limits.sessionsPerDay.min}
            max={info.limits.sessionsPerDay.max}
            onChange={setPerDay}
            format={lessonsText}
          />
          <Stepper
            label="Preguntas por lección"
            value={info.questionsPerSession}
            min={info.limits.questionsPerSession.min}
            max={info.limits.questionsPerSession.max}
            onChange={setQuestions}
            format={questionsText}
            disabled={info.sessionsPerDay === 0}
          />
        </div>
        <p class="s-parent__muted">{perDayHint(info.sessionsPerDay)} {info.sessionsPerDay > 0 ? minutesText(info.questionsPerSession) : ''}</p>
        {info.perDay > 0 && boostSubjects.length > 0 && (
          <div class="s-parent-study__boost">
            <h4><Icon name="plus" size={22} />Refuerzo</h4>
            <p>Lecciones extra al día de la materia que elijas.</p>
            <Choices label="Refuerzo" hideLabel value={boost} onChange={s => { if (s !== boost) setBoost(s); }}
              options={(['none', ...boostSubjects] as const).map(s => ({ value: s, label: boostChip(s), tone: s === 'none' ? 'lilac' as const : subjectTone(s) }))} />
            {boost !== 'none' && (
              <div class="s-parent-study__more">
                <Choices label="¿Cuántas lecciones más al día?" value={boostLessons} cols={2} onChange={n => { if (n !== boostLessons) setBoost(boost, n); }}
                  options={([1, 2] as const).map(n => ({ value: n, label: `${n} más`, tone: subjectTone(boost) }))} />
                <p>{boostMeaning(boostLessons)}</p>
              </div>
            )}
          </div>
        )}
        {info.perDay > 0 && onCount > 0 && (
          <p class="s-parent-study__today">
            <Icon name="calendar" size={22} />
            <span>{todayCount === null ? everyDayLine(info.perDay, boost === 'none' ? [] : Array<SubjectId>(boostLessons).fill(boost)) : todayLine(todayCount, info.perDay, onCount, extraToday)}</span>
          </p>
        )}
        {capped && (
          <Note icon="info" tone="honey" actions={
            info.sessionsPerDay <= CONFIG.limits.maxStudyQuestsPerDayMax
              ? <Button variant="secondary" size="md" icon="check" onClick={allowMore}>Permitir {lessonsText(info.sessionsPerDay).toLowerCase()}</Button>
              : undefined
          }>
            {capNote(info.sessionsPerDay, info.maxStudyQuestsPerDay)}
          </Note>
        )}
        {info.sessionsPerDay > 0 && onCount === 0 && packs.length > 0 && (
          <Note icon="info" tone="honey">No hay ninguna materia encendida, así que no salen lecciones. Enciende una aquí abajo.</Note>
        )}
      </Section>

      <Section title="Materias" icon="book" tone="sky" class="s-parent-study__subjects">
        {packs.length === 0 ? (
          <p class="s-parent__muted">
            {content.state === 'loading' ? 'Cargando las materias…' : 'Aún no hay materias en este dispositivo. Aparecen solas cuando haya internet.'}
          </p>
        ) : (
          <>
            {groups.map(g => (
              <div key={g.label} class="s-parent-study__group-wrap">
                {g.label && <span class="k-field__label s-parent-study__group">{g.label}</span>}
                <ul class="s-parent-study__packs">
                  {g.packs.map(p => {
                    const on = packOn(info.packs[p.id]);
                    const locked = on && !canSwitchOff(info.packs, known, p.id, info.sessionsPerDay);
                    const sel = info.packs[p.id];
                    const some = Array.isArray(sel) && sel.length > 0 && sel.length < p.units.length;
                    // the subject it would wait for if nobody had started it
                    const beforeId = on ? app.learning.packWaitsFor(profile, p.id, { unstarted: true }) : null;
                    const before = beforeId ? packs.find(x => x.id === beforeId)?.title : undefined;
                    const now = info.startedNow.includes(p.id);
                    const begun = !!before && Object.keys(profile.learning.items).some(k => k.startsWith(`${p.id}/`));
                    const hint = [subjectName(p.subject), p.grade, some ? 'Algunas unidades' : ''].filter(Boolean).join(' · ');
                    return (
                      <li key={p.id} class={cx('s-parent-study__pack', `tone-${subjectTone(p.subject)}`, on && 'is-on')}>
                        <Toggle icon={subjectIcon(p.subject)} label={p.title} hint={hint} checked={on} onChange={v => toggle(p, v)} />
                        {locked && <span class="s-parent-study__lock"><Icon name="lock" size={18} />Es la única materia encendida</span>}
                        {before && (
                          <div class="s-parent-study__wait">
                            <span class={cx('s-parent-study__wait-line', now && 'is-now')}><Icon name={now ? 'check' : 'calendar'} size={22} />{now ? 'En marcha' : waitLine(before, begun)}</span>
                            <Button variant="secondary" size="md" aria-label={`${now ? 'Que espere' : 'Empezar ya'}: ${p.title}`} onClick={() => startNow(p, before, !now)}>
                              {now ? 'Que espere' : 'Empezar ya'}
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p class="s-parent__muted">
              {info.sessionsPerDay > 0
                ? 'Las lecciones del día se reparten entre las materias encendidas. Siempre queda al menos una; para no tener lecciones, pon 0 arriba.'
                : 'Con 0 lecciones por día puedes apagar todas. Lo aprendido no se pierde.'}
            </p>
          </>
        )}
      </Section>

      <Section title={`Cómo va ${name}`} icon="sparkle" tone="honey" class="s-parent-study__report">
        {!report || report.empty ? (
          <Note icon="book" tone="sky">
            {name} aún no termina ninguna lección. Cuando termine la primera, aquí verás qué practicó y qué sigue.
          </Note>
        ) : (
          <>
            {report.week && <p class="s-parent-study__week"><Icon name="calendar" size={22} />{report.week}</p>}
            <ul class="s-parent-study__subjects-list">
              {report.subjects.map(s => (
                <li key={s.packId} class={cx('s-parent-study__card', `tone-${subjectTone(s.subject)}`)}>
                  <header class="s-parent-study__card-head">
                    <span class={cx('s-parent__section-medal', `tone-${subjectTone(s.subject)}`)} aria-hidden="true"><Icon name={subjectIcon(s.subject)} size={26} /></span>
                    <span class="s-parent-study__card-title">
                      <b>{s.title}</b>
                      <span>{subjectName(s.subject)}</span>
                    </span>
                    <span class={cx('s-parent__tag', `tone-${s.level.tone}`)}>{s.level.words}</span>
                  </header>
                  <ProgressBar value={s.pct} max={1} tone={s.level.tone} size="sm" ariaLabel={`${s.title}: ${s.level.words}`} />
                  <p class="s-parent-study__line">
                    <b>Practicó:</b> {s.practised.join(', ')}{s.practisedCount > s.practised.length ? ` y ${s.practisedCount - s.practised.length} más` : ''}.
                  </p>
                  {(() => {
                    const nx = nextLine(s);
                    return nx && <p class="s-parent-study__line"><b>{nx.label}</b>{nx.text ? ` ${nx.text}` : ''}</p>;
                  })()}
                </li>
              ))}
            </ul>
            {report.notStarted.length > 0 && (
              <p class="s-parent__muted">Aún sin empezar: {report.notStarted.join(', ')}.</p>
            )}
            {report.waiting.map(t => <p key={t} class="s-parent__muted">{t}</p>)}
            {report.together.length > 0 && (
              <div class="s-parent-study__together">
                <b>Para repasar juntos</b>
                <ul>{report.together.map(t => <li key={t}>{t}</li>)}</ul>
              </div>
            )}
          </>
        )}
        {books && books.read > 0 && (
          <p class="s-parent-study__books"><Icon name="book" size={22} /><span>{booksLine(books)}</span></p>
        )}
        {talks && talks.stamps > 0 && (
          <p class="s-parent-study__books"><Icon name="ingles" size={22} /><span>{chatsLine(talks)}</span></p>
        )}
      </Section>
    </>
  );
}
