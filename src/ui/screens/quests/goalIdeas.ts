/**
 * Mis metas: the ideas offered in the "Agregar una meta" sheet, the icons for a goal the player writes
 * themself, and the words for the choices (when it repeats, time of day, effort).
 * Titles are short, neutral (never gendered) and under `CONFIG.limits.taskTitleMax`.
 */
import type { TaskCategory } from '../../../core/types';
import type { IconName } from '../../kit';

export interface GoalIdea {
  id: string;
  title: string;
  icon: IconName;
  category: TaskCategory;
  effort: 1 | 2 | 3;
  timeOfDay?: 'manana' | 'tarde' | 'noche';
}

export const GOAL_IDEAS: GoalIdea[] = [
  { id: 'leer', title: 'Leer 20 minutos', icon: 'book', category: 'lectura', effort: 2, timeOfDay: 'tarde' },
  { id: 'cuarto', title: 'Ordenar mi cuarto', icon: 'broom', category: 'hogar', effort: 2, timeOfDay: 'tarde' },
  { id: 'ingles', title: 'Practicar inglés', icon: 'ingles', category: 'estudio', effort: 2, timeOfDay: 'tarde' },
  { id: 'casa', title: 'Ayudar en casa', icon: 'hand', category: 'familia', effort: 2, timeOfDay: 'tarde' },
  { id: 'ejercicio', title: 'Hacer ejercicio', icon: 'ball', category: 'cuerpo', effort: 2 },
  { id: 'repasar', title: 'Repasar mis apuntes', icon: 'pencil', category: 'estudio', effort: 2, timeOfDay: 'tarde' },
  { id: 'crear', title: 'Dibujar o inventar algo', icon: 'paint', category: 'creatividad', effort: 1 },
  { id: 'musica', title: 'Practicar mi música', icon: 'piano', category: 'creatividad', effort: 2, timeOfDay: 'tarde' },
];

/** Pictures to choose from when the player writes their own goal (the category follows the picture). */
export const OWN_ICONS: { icon: IconName; category: TaskCategory; label: string }[] = [
  { icon: 'star', category: 'otro', label: 'Estrella' },
  { icon: 'book', category: 'lectura', label: 'Libro' },
  { icon: 'broom', category: 'hogar', label: 'Escoba' },
  { icon: 'pencil', category: 'estudio', label: 'Lápiz' },
  { icon: 'ball', category: 'cuerpo', label: 'Pelota' },
  { icon: 'paint', category: 'creatividad', label: 'Pincel' },
  { icon: 'hug', category: 'familia', label: 'Abrazo' },
  { icon: 'sun', category: 'habito', label: 'Sol' },
];

export type Repeat = 'today' | 'daily';
export const REPEATS: { value: Repeat; label: string; icon: IconName; hint: string }[] = [
  { value: 'today', label: 'Solo hoy', icon: 'sun', hint: 'Una vez' },
  { value: 'daily', label: 'Todos los días', icon: 'calendar', hint: 'Cada día' },
];

export type Part = 'manana' | 'tarde' | 'noche' | 'any';
export const PARTS: { value: Part; label: string; icon: IconName }[] = [
  { value: 'manana', label: 'Mañana', icon: 'sun' },
  { value: 'tarde', label: 'Tarde', icon: 'cloud' },
  { value: 'noche', label: 'Noche', icon: 'moon' },
  { value: 'any', label: 'Cuando quiera', icon: 'clock' },
];

export const EFFORT_CHOICES: { value: 1 | 2 | 3; label: string; hint: string }[] = [
  { value: 1, label: 'Rápida', hint: 'Unos minutos' },
  { value: 2, label: 'Normal', hint: 'Un rato' },
  { value: 3, label: 'Grande', hint: 'Mucho esfuerzo' },
];

/** What a repeat reads like on a card. */
export const repeatText = (r: 'today' | 'daily' | 'other'): string => (r === 'today' ? 'Solo hoy' : r === 'daily' ? 'Todos los días' : 'Varios días');
