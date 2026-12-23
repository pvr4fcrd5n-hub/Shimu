/** The words of "Regalo sorpresa" (SurpriseForm.tsx): days, who it is from as a grown-up says it, and what will happen. */
import type { GiftGiver } from '../../../data/schema';
import type { DayKey } from '../../../core/types';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "25 de diciembre" */
export const longDate = (day: DayKey): string => `${+day.slice(8)} de ${MONTHS[+day.slice(5, 7) - 1]}`;

/** "Luna", "Luna y Sol", "Luna, Sol e Inés" */
export function names(list: string[]): string {
  const last = list[list.length - 1] ?? '';
  return list.length < 2 ? last : `${list.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(last.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) ? 'e' : 'y'} ${last}`;
}

/** "Santa", "los Reyes Magos", "sus papás": to the parent, about the child. */
export const ofThem = (g: Pick<GiftGiver, 'of'>, typed: string): string => (g.of || typed).replace(/^tus /, 'sus ');
/** The chip of the giver. */
export const giverLabel = (g: Pick<GiftGiver, 'name'>): string => (g.name ? g.name.replace(/^Tus a/, 'A') : 'Otro…');

export const startHour = (h: number): string => `${h % 12 || 12}:00\u00a0${h < 12 ? 'a.\u00a0m.' : 'p.\u00a0m.'}`;

export interface Plan {
  /** Who gets one, and which of them play on another device. */
  kids: string[];
  away: string[];
  /** null = now. */
  day: DayKey | null;
}
const door = (p: Plan): string => (p.kids.length > 1 ? 'en la puerta de cada quien' : `en la puerta de ${p.kids[0] ?? ''}`);
const allAway = (p: Plan): boolean => p.away.length === p.kids.length;

/** Under "¿Cuándo aparece?" */
export function whenLine(p: Plan, hour: number): string {
  if (p.day) return `Estará ${door(p)} el ${longDate(p.day)}, desde que empiece su día (${startHour(hour)}).`;
  return allAway(p) ? `Aparece ${door(p)} en cuanto su dispositivo se conecte.` : `Aparece ahora mismo ${door(p)}.`;
}
/** Their device has to hear of it in time. '' = nobody plays on another one, or the line above said it. */
export function awayLine(p: Plan): string {
  if (!p.away.length || (!p.day && allAway(p))) return '';
  const who = `${names(p.away)} ${p.away.length > 1 ? 'juegan' : 'juega'} en otro dispositivo`;
  return p.day ? `${who}: necesita internet una vez antes de ese día para recibirlo.` : `${who}: ahí aparece en cuanto se conecte.`;
}
/** The whole of it in a sentence, before it is left. */
export function confirmLine(p: Plan, thing: string, from: string): string {
  const many = p.kids.length > 1, at = many ? 'en la puerta de cada quien' : 'en su puerta';
  const when = p.day ? `Aparecerá ${at} el ${longDate(p.day)}. No ${many ? 'verán' : 'verá'} nada antes.` : allAway(p) ? `Aparece ${at} en cuanto su dispositivo se conecte.` : `Aparece ${at} ahora mismo.`;
  return `${thing} para ${names(p.kids)}, de parte de ${from}. ${when}`;
}
export const doneLine = (p: Plan): string => (p.day ? `Listo. Es un secreto hasta el ${longDate(p.day)}.` : allAway(p) ? 'Listo. Aparece en cuanto su dispositivo se conecte.' : `Listo. Ya está ${door(p)}.`);
