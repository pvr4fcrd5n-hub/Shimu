import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 2: the cousin who thought there was no room for her. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_tercera: StoryBody = {
  id: 'lu_tercera',
  theatre: true,
  chapters: [
    { from: 1, title: 'La prima de la trenza larga' },
    { from: 7, title: 'La luna vendada' },
    { from: 11, title: 'Lo que dicen los árboles' },
    { from: 14, title: 'Pan, queso, sal' },
    { from: 18, title: 'La cueva de la Tejedora' },
    { from: 23, title: 'Tres voces' },
  ],
  pages: [
    // ── 1. La prima de la trenza larga ──
    {
      text: 'Aquel verano llegó a Valle Escondido la prima {c}, con una maleta llena de libros y una trenza que le llegaba a la cintura. Iba a pasar las vacaciones enteras en casa de la abuela, con las gemelas.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{c} quería mucho a sus primas, pero estar con ellas era como llegar tarde a una película: {a} y {b} se entendían sin hablar, terminaban las frases de la otra, se reían de chistes que nadie había contado en voz alta.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{c} sonreía por fuera y por dentro pensaba: *aquí sobro yo*.\nLas gemelas lo notaron. Y como los secretos pesan menos entre tres, una tarde la llevaron al desván.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Tienes que prometer no gritar —dijo {a}.\n—Y no soltarnos —dijo {b}.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Quitaron la sábana del espejo de plata. {c} contó las lunas talladas en el marco: dos, una frente a la otra. Las gemelas apoyaron las manos al mismo tiempo y el cristal onduló como agua.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{c} sí gritó, solo un poquito. Después cada gemela le tomó una mano —{a} la izquierda, {b} la derecha— y cruzaron las tres, porque las puertas mágicas se abren con magia, pero se cruzan con manos.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 2. La luna vendada ──
    {
      text: 'Lunaria estaba oscura.\nLa gran luna que nunca se ponía apenas se veía: algo la envolvía como una venda gris, y sin su luz los ríos que fluían hacia arriba goteaban cansados y las luciérnagas del tamaño de manzanas dormían apagadas en el pasto.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—¡Volvieron! —Fai, el zorro de cristal, llegó corriendo, y su alegría duró dos segundos—. Y trajeron a alguien nuevo. Qué pena que Lunaria esté así para recibirla.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¿Qué le pasó a la luna? —preguntó {b}.\n—La Tejedora de Sombras. Vive en la única cueva del acantilado a donde la luz de la luna nunca llegó.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Dice que si la luna jamás brilló para ella, no brillará para nadie. Cada noche teje una vuelta más de su manto gris.\n{a} ya estaba caminando. {b} ya estaba pensando. {c} respiró hondo y las siguió.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 3. Lo que dicen los árboles ──
    {
      text: 'El Bosque de los Susurros las estaba esperando. Los árboles, que repiten en voz baja los miedos de quien pasa, no perdieron el tiempo con las gemelas: fueron directo por {c}.\n*No perteneces*, susurraban. *Ellas son dos. Ellas no te necesitan. Sobras.*',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{c} se detuvo con los ojos llenos de lágrimas. Las gemelas no podían callar a los árboles —los susurros de cada quien son de cada quien—, pero podían hacer otra cosa: {a} le tomó la mano izquierda, {b} la derecha, igual que al cruzar el espejo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Los árboles repiten miedos —dijo {a}—, no verdades.\nY el bosque, que no supo qué responder a eso, se quedó callado.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 4. Pan, queso, sal ──
    {
      text: 'Luego vino el Puente de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso. Las gemelas avanzaron como siempre: un, dos, un, dos, un solo corazón.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Pero {c} entró fuera de ritmo, la niebla se abrió bajo su pie y Fai tuvo que jalarla de la trenza para salvarla.\n—No puedo caminar como ustedes —dijo {c} desde la orilla, temblando—. Nadie puede caminar como ustedes.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{b} miró a {a}. {a} miró a {b}. Y por primera vez en su vida, las gemelas entendieron que el problema no era {c}: era que siempre esperaban que el mundo marchara a su paso.\n—Enséñanos el tuyo —dijo {b}.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{c} les enseñó la ronda que cantaba en su escuela, con palmadas: *pan, queso, sal — pan, queso, sal*. Era un ritmo de tres tiempos, imposible para dos, perfecto para tres. Cruzaron el puente cantando y palmeando, y la niebla las sostuvo como si fuera piedra.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 5. La cueva de la Tejedora ──
    {
      text: 'La cueva de la Tejedora era fría y honda. Adentro, una figura de hilos grises tejía sin mirar, y con cada puntada murmuraba: *a mí nunca me invitaron, a mí nunca me alumbró, a mí nadie…*',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Las gemelas hicieron lo que sabían: cantaron la canción de cuna de dos mitades, la que solo existe completa entre las dos.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Pero al oír algo tan perfecto entre dos, la Tejedora tejió más rápido, más apretado, porque le confirmaba lo que siempre creyó: que las canciones completas eran para otros.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Entonces {c} dio un paso al frente.\n—Yo sé lo que se siente —dijo—. Estar junto a algo completo y creer que no hay lugar para ti. Yo lo creí todo este verano.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Pero mira. —Levantó las manos de sus primas, todavía entrelazadas con las suyas—. No hay que ser mitad de algo para pertenecer. Se puede llegar después y caber igual.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 6. Tres voces ──
    {
      text: 'Y {c} empezó a cantar la canción de cuna a su manera: no la primera mitad, no la segunda, sino una tercera voz por encima, una armonía que la canción nunca había tenido y que, al sonar, parecía haber estado esperando desde siempre.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Las gemelas la siguieron. Tres voces. La cueva entera vibró.\nLos dedos de la Tejedora se detuvieron.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'El manto gris, sin nuevas puntadas de tristeza que lo sostuvieran, empezó a deshacerse solo, vuelta por vuelta, allá arriba en el cielo, hasta que la luna quedó libre y su luz entró por primera vez en la historia hasta el fondo de la cueva.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La Tejedora se miró las manos, llenas de hilos de plata sueltos.\n—¿Y ahora qué tejo? —preguntó con una voz pequeñita.\n—Una red para atrapar estrellas fugaces —dijo {a}.\n—Una hamaca para tres —dijo {b}.\n—Lo que quieras —dijo {c}—. Pero téjelo afuera, con nosotras.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Volvieron a casa por el rayo de plata de la luna, que las dejó en el desván justo antes de la cena. {c} encontró en su bolsillo un hilo de plata que brillaba solo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y cuando pasaron frente al espejo, las tres se detuvieron de golpe.\nEn el marco, junto a las dos lunas de siempre, había una tercera luna recién tallada, pequeña y nueva, como si siempre hubiera querido estar ahí.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
  ],
  quiz: [],
};
