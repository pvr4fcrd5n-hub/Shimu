/**
 * Starter routines (a parent adds one in a tap) and one-tap task suggestions by category.
 * Effort is honest: 1 = quick (about 2 minutes), 2 = normal, 3 = big effort.
 * Titles are written for the child to read: first person, short, Spanish (Mexico).
 */
import type { TaskSchedule } from '../core/types';
import type { Routine, TaskTemplate } from './schema';

const daily: TaskSchedule = { kind: 'daily' };
const SCHOOL_DAYS: TaskSchedule = { kind: 'weekly', weekdays: [1, 2, 3, 4, 5] };
const WEEKEND: TaskSchedule = { kind: 'weekly', weekdays: [0, 6] };

export const ROUTINES: Routine[] = [
  {
    id: 'vacaciones',
    name: 'Vacaciones',
    desc: 'Un día tranquilo de vacaciones: cama, dientes, lectura y ayudar en casa.',
    tasks: [
      { title: 'Tender la cama', icon: 'bed', category: 'hogar', effort: 1, timeOfDay: 'manana', schedule: daily },
      { title: 'Lavarme los dientes en la mañana', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'manana', schedule: daily },
      { title: 'Leer 20 minutos', icon: 'book', category: 'lectura', effort: 2, timeOfDay: 'tarde', schedule: daily },
      { title: 'Recoger mi cuarto', icon: 'broom', category: 'hogar', effort: 2, timeOfDay: 'tarde', schedule: daily },
      { title: 'Ayudar a poner la mesa', icon: 'plate', category: 'familia', effort: 1, timeOfDay: 'tarde', schedule: daily },
      { title: 'Lavarme los dientes en la noche', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'noche', schedule: daily },
    ],
  },
  {
    id: 'escuela',
    name: 'Días de escuela',
    desc: 'De lunes a viernes: mañana sin prisas, tarea y mochila lista.',
    tasks: [
      { title: 'Vestirme sin ayuda', icon: 'clothes', category: 'habito', effort: 1, timeOfDay: 'manana', schedule: SCHOOL_DAYS },
      { title: 'Lavarme los dientes en la mañana', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'manana', schedule: SCHOOL_DAYS },
      { title: 'Hacer la tarea', icon: 'pencil', category: 'estudio', effort: 3, timeOfDay: 'tarde', schedule: SCHOOL_DAYS },
      { title: 'Preparar mi mochila', icon: 'backpack', category: 'habito', effort: 1, timeOfDay: 'noche', schedule: SCHOOL_DAYS },
      { title: 'Lavarme los dientes en la noche', icon: 'tooth', category: 'cuerpo', effort: 1, timeOfDay: 'noche', schedule: SCHOOL_DAYS },
    ],
  },
  {
    id: 'fin_de_semana',
    name: 'Fin de semana',
    desc: 'Sábado y domingo: ayudar en casa, moverse y jugar en familia.',
    tasks: [
      { title: 'Ayudar a limpiar la casa', icon: 'broom', category: 'hogar', effort: 3, timeOfDay: 'manana', schedule: WEEKEND },
      { title: 'Jugar afuera un rato', icon: 'ball', category: 'cuerpo', effort: 2, timeOfDay: 'tarde', schedule: WEEKEND },
      { title: 'Un juego de mesa en familia', icon: 'dice', category: 'familia', effort: 2, timeOfDay: 'tarde', schedule: WEEKEND },
      { title: 'Leer un cuento', icon: 'book', category: 'lectura', effort: 2, timeOfDay: 'noche', schedule: WEEKEND },
    ],
  },
  {
    id: 'ayudante',
    name: 'Ayudante de casa',
    desc: 'Pequeñas ayudas diarias para que la casa funcione entre todos.',
    tasks: [
      { title: 'Llevar mi plato al fregadero', icon: 'dish', category: 'hogar', effort: 1, timeOfDay: 'tarde', schedule: daily },
      { title: 'Guardar mis juguetes', icon: 'puzzle', category: 'hogar', effort: 1, timeOfDay: 'tarde', schedule: daily },
      { title: 'Poner mi ropa sucia en el cesto', icon: 'clothes', category: 'hogar', effort: 1, timeOfDay: 'noche', schedule: daily },
      { title: 'Regar las plantas de la casa', icon: 'water', category: 'hogar', effort: 1, timeOfDay: 'manana', schedule: { kind: 'weekly', weekdays: [1, 3, 5] } },
    ],
  },
  {
    id: 'buenas_noches',
    name: 'Buenas noches',
    desc: 'Una rutina de noche tranquila, sin pantallas antes de dormir.',
    tasks: [
      { title: 'Bañarme', icon: 'shower', category: 'cuerpo', effort: 2, timeOfDay: 'noche', schedule: daily },
      { title: 'Ponerme la pijama', icon: 'clothes', category: 'habito', effort: 1, timeOfDay: 'noche', schedule: daily },
      { title: 'Apagar pantallas antes de dormir', icon: 'tv', category: 'habito', effort: 2, timeOfDay: 'noche', schedule: daily },
      { title: 'Leer antes de dormir', icon: 'sleep', category: 'lectura', effort: 1, timeOfDay: 'noche', schedule: daily },
    ],
  },
  {
    id: 'mayor',
    name: 'Hermana o hermano mayor',
    desc: 'Para quien ya tiene 10 años o más: su cuarto, lectura larga, ayudar en casa y con los peques.',
    tasks: [
      { title: 'Tender mi cama', icon: 'bed', category: 'hogar', effort: 1, timeOfDay: 'manana', schedule: daily },
      { title: 'Leer 30 minutos', icon: 'book', category: 'lectura', effort: 2, timeOfDay: 'tarde', schedule: daily },
      { title: 'Ordenar mi cuarto', icon: 'broom', category: 'hogar', effort: 2, timeOfDay: 'tarde', schedule: daily },
      { title: 'Ayudar a preparar la comida', icon: 'dish', category: 'familia', effort: 2, timeOfDay: 'tarde', schedule: daily },
      { title: 'Cuidar a los peques un rato', icon: 'hug', category: 'familia', effort: 3, timeOfDay: 'tarde', schedule: daily },
      { title: 'Lavar los trastes', icon: 'dish', category: 'hogar', effort: 2, timeOfDay: 'noche', schedule: daily },
      { title: 'Sacar la basura', icon: 'trashbin', category: 'hogar', effort: 1, timeOfDay: 'noche', schedule: daily },
      { title: 'Dejar todo listo para mañana', icon: 'backpack', category: 'habito', effort: 1, timeOfDay: 'noche', schedule: daily },
    ],
  },
];

const t = (title: string, icon: string, category: TaskTemplate['category'], effort: 1 | 2 | 3,
  timeOfDay?: TaskTemplate['timeOfDay']): TaskTemplate =>
  timeOfDay ? { title, icon, category, effort, timeOfDay, schedule: daily } : { title, icon, category, effort, schedule: daily };

/** One-tap ideas for the parent's task editor, grouped by category. Default schedule: daily. */
export const TASK_SUGGESTIONS: TaskTemplate[] = [
  // hogar
  t('Tender la cama', 'bed', 'hogar', 1, 'manana'),
  t('Recoger mi cuarto', 'broom', 'hogar', 2, 'tarde'),
  t('Sacar la basura con ayuda', 'trashbin', 'hogar', 1),
  t('Secar los trastes', 'dish', 'hogar', 2, 'tarde'),
  t('Doblar mi ropa limpia', 'clothes', 'hogar', 2),
  t('Darle de comer a la mascota', 'paw', 'hogar', 1, 'manana'),
  t('Barrer la entrada', 'broom', 'hogar', 2),
  // estudio
  t('Hacer la tarea', 'pencil', 'estudio', 3, 'tarde'),
  t('Repasar inglés 10 minutos', 'ingles', 'estudio', 2, 'tarde'),
  t('Practicar las tablas', 'mate', 'estudio', 2, 'tarde'),
  t('Practicar mi letra', 'espanol', 'estudio', 2),
  t('Un experimento con papás', 'ciencias', 'estudio', 3),
  // lectura
  t('Leer 20 minutos', 'book', 'lectura', 2, 'tarde'),
  t('Leer en voz alta a alguien', 'book', 'lectura', 2),
  t('Contar el cuento que leí', 'note', 'lectura', 1, 'noche'),
  t('Ir a la biblioteca', 'lectura', 'lectura', 3),
  // cuerpo
  t('Lavarme los dientes', 'tooth', 'cuerpo', 1),
  t('Bañarme', 'shower', 'cuerpo', 2, 'noche'),
  t('Tomar agua', 'glass', 'cuerpo', 1),
  t('Comer una fruta', 'apple', 'cuerpo', 1),
  t('Andar en bici', 'bike', 'cuerpo', 2, 'tarde'),
  t('Jugar afuera 30 minutos', 'ball', 'cuerpo', 2, 'tarde'),
  t('Estirarme o bailar', 'music', 'cuerpo', 1),
  // familia
  t('Ayudar a poner la mesa', 'plate', 'familia', 1, 'tarde'),
  t('Ayudar a cocinar', 'dish', 'familia', 2),
  t('Llamar a los abuelos', 'phone', 'familia', 1),
  t('Un abrazo de buenos días', 'hug', 'familia', 1, 'manana'),
  t('Jugar en equipo en casa', 'dice', 'familia', 2),
  t('Hacer un dibujo para alguien', 'heart', 'familia', 2),
  // creatividad
  t('Dibujar o pintar', 'paint', 'creatividad', 2),
  t('Practicar mi instrumento', 'piano', 'creatividad', 2, 'tarde'),
  t('Construir algo con bloques', 'puzzle', 'creatividad', 2),
  t('Escribir un cuento corto', 'pencil', 'creatividad', 3),
  t('Hacer una manualidad', 'creatividad', 'creatividad', 2),
  // hábito
  t('Vestirme sin ayuda', 'clothes', 'habito', 1, 'manana'),
  t('Preparar mi mochila', 'backpack', 'habito', 1, 'noche'),
  t('Un rato sin pantallas', 'tv', 'habito', 2),
  t('Dormirme a mi hora', 'sleep', 'habito', 1, 'noche'),
  t('Dar gracias por mi día', 'pray', 'habito', 1, 'noche'),
  t('Guardar mis zapatos', 'habito', 'habito', 1),
  // otro
  t('Cuidar una planta', 'tree', 'otro', 1),
  t('Ayudar a un vecino', 'hand', 'otro', 2),
  t('Ordenar mis juguetes para regalar', 'gift', 'otro', 3),
  // para hermanas y hermanos mayores (10 años o más)
  t('Leer un capítulo de mi libro', 'book', 'lectura', 2, 'tarde'),
  t('Ensayar mi instrumento 20 minutos', 'piano', 'creatividad', 2, 'tarde'),
  t('Hacer 20 minutos de ejercicio', 'ball', 'cuerpo', 2),
  t('Ayudar a un peque con su tarea', 'pencil', 'familia', 2, 'tarde'),
  t('Doblar y guardar la ropa limpia', 'clothes', 'hogar', 2),
  t('Regar las plantas', 'water', 'hogar', 1, 'manana'),
  t('Sacar a pasear a la mascota', 'paw', 'cuerpo', 2),
  t('Ordenar mi escritorio', 'broom', 'hogar', 1),
  t('Escribir en mi diario', 'note', 'creatividad', 1, 'noche'),
  t('Repasar mis apuntes 20 minutos', 'estudio', 'estudio', 2, 'tarde'),
  t('Estudiar para mi próximo examen', 'pencil', 'estudio', 3, 'tarde'),
  t('Aprender 5 palabras en inglés', 'ingles', 'estudio', 1),
  t('Preparar mi ropa de mañana', 'clothes', 'habito', 1, 'noche'),
  t('Un rato sin celular', 'phone', 'habito', 2),
  t('Cocinar algo sencillo con ayuda', 'dish', 'familia', 3),
];
