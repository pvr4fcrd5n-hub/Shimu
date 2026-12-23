/**
 * Inicio: what needs the adult now (approvals, Premios to hand over, devices to link), what they can
 * do (six tiles: stars, a letter with a gift, a task, a Premio…) and one card per child
 * (`parentOverview`: today, racha, stars this week, the last 7 days).
 */
import { useEffect, useState } from 'preact/hooks';
import { parentOverview, profileList, type ChildOverview } from '../../../core/selectors';
import { CONFIG } from '../../../core/config';
import { inSeason, weekdayOf } from '../../../core/util/time';
import { useApp, useSave } from '../../app/context';
import { Button, EmptyState, Icon, Ring, confetti, cx, formatNumber, uiSound, type IconName, type Tone } from '../../kit';
import { ChildAvatar, Note, Section, WEEKDAYS, shortDate, type Go, notify } from './common';
import { playsElsewhere } from '../../cloud/elsewhere';
import { agoText } from '../../cloud/model';
import { useNow } from '../../cloud/useCloud';
import { bring } from './NaturalRow';
import { mb } from './VoicesRow';
import { WishLine } from './WishLine';

const LONG_DAY = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** "Ahora no" to the natural voice, on this device (Opciones still has it). */
const LATER = 'shimu-voz-luego';

/** The voice that reads lessons and chores can still be downloaded on this device: how many megabytes, or 0. */
function useVoiceToGet(): [number, () => void] {
  const { natural } = useApp().audio, [bytes, setBytes] = useState(0);
  useEffect(() => {
    let here = true;
    const look = (): void => {
      if (!natural.able || natural.status().state !== 'none') { setBytes(0); return; }
      try { if (localStorage.getItem(LATER)) return; } catch { return; }
      void natural.offer().then(o => { if (here && natural.status().state === 'none') setBytes(o?.left ?? 0); });
    };
    look();
    const off = natural.onChange(look);
    return () => { here = false; off(); };
  }, []);
  return [bytes, () => { setBytes(0); try { localStorage.setItem(LATER, '1'); } catch { /* it asks again next time */ } }];
}

export function HomePage({ go, cloud }: { go: Go; cloud: boolean }) {
  const app = useApp();
  const [voice, notNow] = useVoiceToGet();
  const kids = useSave((save, env) => parentOverview(save, env));
  const today = useSave((_, env) => env.day);
  const linked = useSave(save => !!save.cloud);
  const taskCount = useSave(save => Object.values(save.family.tasks).filter(t => t.active).length);
  const pending = kids.reduce((n, k) => n + k.pendingApprovals, 0);
  const toDeliver = kids.reduce((n, k) => n + k.premiosToDeliver, 0);

  const approveAll = (): void => {
    const save = app.game.store.get();
    const away = kids.some(k => k.pendingApprovals > 0 && playsElsewhere(save, k.id));
    const n = app.ok(app.actions.approveAll());
    if (n === null) return;
    confetti({ count: 50 });
    const text = n === 1 ? '¡Aprobada! Ya recibió su premio.' : `¡${n} aprobadas! Ya recibieron sus premios.`;
    notify({ text: away ? `${n === 1 ? '¡Aprobada!' : `¡${n} aprobadas!`} A quien juega en otro dispositivo le llega cuando se conecte.` : text, icon: 'check', tone: 'leaf' });
  };

  if (!kids.length) {
    return (
      <EmptyState
        icon="parent"
        title="Aún no hay jugadores"
        text="Cada quien crea su personaje. Luego vuelve aquí para ponerles tareas."
        action={<Button variant="primary" size="lg" icon="plus" onClick={() => app.ui.open('creator', {})}>Crear un jugador</Button>}
      />
    );
  }

  // one player on this device, and the site offers the family cloud: the others may be playing somewhere else
  const alone = cloud && !linked && kids.length === 1;

  return (
    <div class="s-parent__stack">
      <p class="s-parent__today">
        <Icon name="calendar" size={24} />Hoy es {LONG_DAY[weekdayOf(today)]} {shortDate(today)}
      </p>

      {inSeason(today, CONFIG.gifts.surprise.card) && (
        <Note icon="gift" tone="coral" class="s-parent__alert"
          actions={<Button variant="primary" size="sm" icon="gift" onClick={() => go('letters', { surprise: true })}>Dejar un regalo</Button>}>
          <b>Regalos de Navidad y Reyes.</b> Déjales un regalo envuelto en su puerta, de parte de quien ustedes quieran.
        </Note>
      )}

      {(pending > 0 || toDeliver > 0 || taskCount === 0 || alone || voice > 0) && (
        <div class="s-parent__alerts">
          {taskCount === 0 && (
            <Note icon="quests" tone="sky" class="s-parent__alert"
              actions={<>
                <Button variant="good" size="sm" icon="plus" onClick={() => go('tasks', { ideas: true })}>Ver rutinas</Button>
                <Button variant="secondary" size="sm" icon="edit" onClick={() => go('tasks', { newTask: true })}>Nueva tarea</Button>
              </>}>
              <b>Aún no hay tareas de casa.</b> Agrega la rutina de vacaciones en un toque o crea las suyas. Las lecciones salen solas.
            </Note>
          )}
          {pending > 0 && (
            <Note icon="check" tone="honey" class="s-parent__alert"
              actions={<>
                <Button variant="good" size="sm" icon="check" onClick={approveAll}>Aprobar todo</Button>
                <Button variant="secondary" size="sm" onClick={() => go('approvals')}>Ver una por una</Button>
              </>}>
              <b>{pending === 1 ? '1 tarea espera tu OK' : `${pending} tareas esperan tu OK`}</b>
            </Note>
          )}
          {toDeliver > 0 && (
            <Note icon="coupon" tone="lilac" class="s-parent__alert"
              actions={<>
                <Button variant="secondary" size="sm" iconRight="next" onClick={() => go('premios')}>Ver premios</Button>
              </>}>
              <b>{toDeliver === 1 ? '1 premio por entregar' : `${toDeliver} premios por entregar`}</b>
            </Note>
          )}
          {alone && (
            <Note icon="cloud" tone="sky" class="s-parent__alert"
              actions={<Button variant="secondary" size="sm" iconRight="next" onClick={() => go('family')}>Enlazar dispositivos</Button>}>
              <b>¿Alguien más juega en otro dispositivo?</b> Enlázalos con un código: podrán visitar sus casitas y tú podrás poner tareas desde tu teléfono.
            </Note>
          )}
          {voice > 0 && (
            <Note icon="speaker" tone="lilac" class="s-parent__alert"
              actions={<>
                <Button variant="good" size="sm" iconRight="next" onClick={() => { bring.now = true; go('options'); }}>Ver la voz</Button>
                <Button variant="secondary" size="sm" onClick={notNow}>Ahora no</Button>
              </>}>
              <b>Las lecciones y las tareas pueden sonar mucho mejor.</b> Descarga la voz natural en este dispositivo ({mb(voice)}, una sola vez).
            </Note>
          )}
        </div>
      )}

      <Section title="¿Qué quieres hacer?" icon="sparkle" tone="honey">
        <div class="s-parent__quick">
          <QuickTile icon="star" tone="honey" label="Dar estrellas" onClick={() => go('letters', { stars: true })} />
          <QuickTile icon="mail" tone="berry" label="Carta con regalo" onClick={() => go('letters')} />
          <QuickTile icon="quests" tone="leaf" label="Nueva tarea" onClick={() => go('tasks', { newTask: true })} />
          <QuickTile icon="coupon" tone="lilac" label="Nuevo premio" onClick={() => go('premios', { newPremio: true })} />
          <QuickTile icon="estudio" tone="sky" label="Lecciones" onClick={() => go('study')} />
          {cloud
            ? <QuickTile icon="cloud" tone="peach" label="Código de familia" onClick={() => go('family')} />
            : <QuickTile icon="settings" tone="peach" label="Opciones" onClick={() => go('options')} />}
        </div>
      </Section>

      <div class="s-parent__kids">
        {kids.map(k => (
          <KidCard key={k.id} k={k} today={today}
            onStars={() => go('letters', { stars: k.id })} onLetter={() => go('letters', { letterTo: k.id })} />
        ))}
      </div>
    </div>
  );
}

/** One thing a parent can do: a coloured medal over two short words. */
function QuickTile({ icon, tone, label, onClick }: { icon: IconName; tone: Tone; label: string; onClick: () => void }) {
  return (
    <button type="button" class="s-parent__tile" onClick={() => { uiSound('tap'); onClick(); }}>
      <span class={cx('s-parent__tile-medal', `tone-${tone}`)} aria-hidden="true"><Icon name={icon} size={30} /></span>
      <span>{label}</span>
    </button>
  );
}

function KidCard({ k, today, onStars, onLetter }: { k: ChildOverview; today: string; onStars: () => void; onLetter: () => void }) {
  // family cloud: a child who plays on another device, and when that device last saved
  const away = useSave(save => { const c = profileList(save).find(p => p.id === k.id); return c && !c.here ? c.seenAt ?? -1 : null; }, [k.id]);
  const now = useNow();
  const t = k.today;
  const settled = t.done + t.pending;
  const left = t.open - t.ownOpen - t.extraOpen; // what Día completo still needs
  const mood = t.total === 0 ? 'Sin tareas hoy'
    : t.claimed ? '¡Día completo!'
    : t.open === 0 ? '¡Terminó por hoy!'
    : t.ready ? 'Día completo por reclamar'
    : settled === 0 ? 'Aún no empieza'
    : `${settled} de ${t.total} hechas`;
  return (
    <article class="s-parent__kid">
      <header class="s-parent__kid-head">
        <ChildAvatar pid={k.id} size={68} level={k.level} />
        <div class="s-parent__kid-name">
          <h3>{k.name}</h3>
          {away !== null && <span class="s-parent__kid-away"><Icon name="cloud" size={18} />En otro dispositivo{away >= 0 ? ` · ${agoText(now, away)}` : ''}</span>}
          <div class="s-parent__kid-stats">
            <span title="Racha"><Icon name="streak" size={22} />{k.streak === 1 ? '1 día' : `${k.streak} días`}</span>
            <span title="Perlas"><Icon name="pearl" size={22} />{formatNumber(k.pearls)}</span>
            <span title="Estrellas"><Icon name="star" size={22} />{formatNumber(k.stars)}</span>
          </div>
        </div>
      </header>

      <div class="s-parent__kid-today">
        <Ring value={t.total ? settled / t.total : 0} size={76} thickness={9} tone={t.claimed || t.ready || (t.total > 0 && t.open === 0) ? 'leaf' : 'honey'}>
          <span class="s-parent__ring-num">{settled}<small>/{t.total}</small></span>
        </Ring>
        <div class="s-parent__kid-mood">
          <b>{mood}</b>
          <ul class="s-parent__kid-tags">
            {t.pending > 0 && <li class="tone-honey"><Icon name="clock" size={18} />{t.pending === 1 ? '1 espera tu OK' : `${t.pending} esperan tu OK`}</li>}
            {t.passed > 0 && <li class="tone-sky"><Icon name="pause" size={18} />{t.passed} «Hoy no»</li>}
            {k.premiosToDeliver > 0 && <li class="tone-lilac"><Icon name="coupon" size={18} />{k.premiosToDeliver} por entregar</li>}
            {t.total > 0 && left > 0 && t.pending === 0 && t.passed === 0 && <li class="tone-paper"><Icon name="quests" size={18} />{left === 1 ? 'Falta 1' : `Faltan ${left}`}</li>}
            {left === 0 && t.extraOpen > 0 && <li class="tone-sky"><Icon name="book" size={18} />{t.extraOpen === 1 ? 'Queda el refuerzo' : `Quedan ${t.extraOpen} lecciones de refuerzo`}</li>}
            {t.ownOpen > 0 && <li class="tone-paper"><Icon name="flag" size={18} />{t.ownOpen === 1 ? '1 meta propia abierta' : `${t.ownOpen} metas propias abiertas`}</li>}
          </ul>
        </div>
      </div>

      <WishLine pid={k.id} />

      <div class="s-parent__week" aria-label={`Últimos 7 días: ${k.stars7} estrellas`}>
        <div class="s-parent__week-head">
          <span>Últimos 7 días</span>
          <span class="s-parent__week-stars"><Icon name="star" size={20} />{formatNumber(k.stars7)}</span>
        </div>
        <ol class="s-parent__week-bars">
          {k.last7.map(d => {
            const s = d.summary;
            const p = s && s.lifeTotal ? Math.min(1, s.lifeDone / s.lifeTotal) : 0;
            const wd = WEEKDAYS.find(w => w.day === weekdayOf(d.day));
            return (
              <li key={d.day} class={cx(d.day === today && 'is-today', !s && 'is-off', s?.complete && 'is-full')}
                title={s ? `${s.lifeDone} de ${s.lifeTotal}` : 'No jugó'}>
                <span class="s-parent__bar"><i style={{ height: `${Math.round(p * 100)}%` }} /></span>
                <span class="s-parent__bar-day">{wd?.short}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <footer class="s-parent__kid-foot">
        <Button variant="primary" tone="honey" size="sm" icon="star" onClick={onStars}>Dar estrellas</Button>
        <Button variant="secondary" size="sm" icon="mail" onClick={onLetter}>Carta</Button>
        <span class="s-parent__kid-bonus">
          {k.bonusStarsLeft > 0 ? `Hoy le puedes dar ${k.bonusStarsLeft} ${k.bonusStarsLeft === 1 ? 'estrella' : 'estrellas'} extra` : 'Ya recibió todas sus estrellas extra de hoy'}
        </span>
      </footer>
    </article>
  );
}

