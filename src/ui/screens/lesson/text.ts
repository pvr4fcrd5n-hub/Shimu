/** The lesson screen's own words (Spanish, Mexico): warm, short, never gendered. */

/** The teacher's closing line on the summary, by stars (always kind). */
export function closingLine(stars: 1 | 2 | 3, name: string, exam: boolean): string {
  if (exam) {
    if (stars === 3) return `¡Qué examen, ${name}! Se nota todo lo que has practicado.`;
    if (stars === 2) return `¡Muy bien, ${name}! Ya sabes mucho. Repasamos lo que falta.`;
    return `¡Gracias por tu esfuerzo, ${name}! Con un poco de repaso te va a salir.`;
  }
  if (stars === 3) return `¡Qué maravilla, ${name}! Lo hiciste increíble.`;
  if (stars === 2) return `¡Muy bien, ${name}! Cada día te sale mejor.`;
  return `¡Gracias por practicar, ${name}! Así es como se aprende.`;
}

/** What the teacher says when a lesson opens. */
export function openingLine(name: string, resumed: boolean): string {
  return resumed ? `¡Hola otra vez, ${name}! Seguimos donde te quedaste.` : `¡Hola, ${name}! ¿Empezamos?`;
}

/** The teacher's inviting line on the island (Talk), before "Estudiar: …". */
export const INVITE_LINES = [
  '¿Estudiamos un ratito? Tengo una lección lista para ti.',
  '¡Qué bueno que llegas! Te preparé una lección cortita.',
  '¿Le damos? Tengo una lección muy divertida para ti.',
];

export const TEXT = {
  check: 'Comprobar',
  lookUp: 'Mira arriba cómo va.',
  next: 'Seguir',
  understood: '¡Entendido!',
  readDone: 'Ya lo leí',
  readCalm: 'Lee con calma',
  chat: 'Una plática',
  sheetFirst: 'Lee toda la hoja. Luego llenamos los huecos.',
  sheet: 'Llena los huecos',
  seeReading: 'Ver la lectura',
  done: '¡Listo!',
  almost: 'Casi…',
  noted: '¡Anotado!',
  notedSub: 'Vamos con la siguiente.',
  comesBack: 'La vemos otra vez al ratito.',
  rightWas: 'Así es:',
  leaveTitle: '¿Salir de la lección?',
  leaveText: 'Guardamos tu avance para después.',
  leaveYes: 'Salir',
  leaveNo: 'Quedarme',
  resumed: 'Seguimos donde te quedaste',
  finished: '¡Lección terminada!',
  review: 'Para repasar',
  memoryTip: 'Toca dos cartas para encontrar su pareja.',
  hintFrom: 'Una pista',
  loading: 'Preparando tu lección…',
} as const;
