import { it, on, place } from '../stage';
import { FAI, WEAVER, WEAVER_GRAY } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 2: the cousin with the long braid, and the third voice. Written by a family for their girls; {a}, {b}, {c}… are filled in from their save. */
const home = place('dining');
const attic = place('attic', [it('trunk', -0.8, -0.35, { turn: 14 }), it('hat_boxes', 0.8, -0.35)], { fx: 'dust' });
const atNight = place('attic', [it('trunk', -0.8, -0.35, { turn: 14 }), it('hat_boxes', 0.8, -0.35)], { time: 'night' });
const gray = place('lunaria_gray', [it('lunaria_sign', 0.8, -0.3), it('big_firefly', -0.8, 0.62, { with: { lit: false } }), it('big_firefly', 0.86, 0.5, { size: 0.85, with: { lit: false } })], { time: 'night' });
const forest = place('whispers', [], { time: 'night', fx: 'mist' });
const bridge = place('mist', [], { time: 'night', fx: 'mist' });
const cave = place('loom', [it('big_loom', 0.62, -0.42, { with: { cloth: 'grey' } }), it('yarn', 0.84, 0.36, { color: '#8E8AA6' })], { time: 'night' });
const moonlit = place('loom', [it('big_loom', 0.62, -0.42, { with: { cloth: 'silver' } }), it('yarn', 0.84, 0.36, { color: '#DDE6FF' })], { fx: 'sparkles' });

export const lu_tercera: StoryBody = {
  id: 'lu_tercera',
  theatre: true,
  cast: { fai: FAI, weaver: WEAVER_GRAY, weaver_free: WEAVER },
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
      text: 'Aquel verano llegó a Valle Escondido la prima {c}, con una [maleta|suitcase] llena de libros y una [trenza|braid] que le llegaba a la cintura. Iba a pasar las vacaciones enteras en casa de la abuela, con las gemelas.',
      scene: home([on('c', -0.42, 0.36, { from: 'left', does: 'wave' }), on('a', 0.24, 0.42, { look: 'left', does: 'cheer' }), on('b', 0.6, 0.3, { look: 'left', does: 'wave' }), on('abuela', -0.06, -0.2, { mood: 'happy' })], [it('suitcase', -0.8, 0.56, { turn: 12 })]),
    },
    {
      text: '{c} quería mucho a sus [primas|cousins], pero estar con ellas era como llegar tarde a una película: {a} y {b} se entendían sin hablar, terminaban las frases de la otra, se reían de chistes que nadie había contado en voz alta.',
      scene: home([on('c', -0.52, 0.4, { look: 'right', mood: 'happy' }), on('a', 0.14, 0.36, { look: 'right', does: 'cheer', mood: 'happy' }), on('b', 0.52, 0.42, { look: 'left', does: 'cheer', mood: 'happy' })], [it('suitcase', -0.86, 0.3, { turn: 12 })]),
    },
    {
      text: '{c} sonreía por fuera y por dentro pensaba: *aquí sobro yo*.\nLas gemelas lo notaron. Y como los [secretos|secrets] pesan menos entre tres, una tarde la llevaron al desván.',
      scene: home([on('c', -0.52, 0.5, { does: 'sad', mood: 'sad' }), on('a', 0.02, 0.32, { look: 'left', does: 'think' }), on('b', 0.42, 0.42, { look: 'left', mood: 'surprise' })], [it('suitcase', -0.86, 0.3, { turn: 12 })]),
    },
    {
      text: '—Tienes que prometer no [gritar|scream] —dijo {a}.\n—Y no soltarnos —dijo {b}.',
      scene: attic([on('a', -0.5, 0.3, { look: 'right', does: 'talk' }), on('b', 0.5, 0.3, { look: 'left', does: 'nod' }), on('c', 0, 0.55, { does: 'nod' })], [it('moon_mirror', 0.02, -0.38, { with: { cloth: true } })]),
    },
    {
      text: 'Quitaron la sábana del [espejo|mirror] de plata. {c} contó las [lunas|moons] talladas en el marco: dos, una frente a la otra. Las gemelas apoyaron las manos al mismo tiempo y el cristal onduló como agua.',
      scene: attic([on('a', -0.44, 0.02, { look: 'right', does: 'push' }), on('b', 0.48, 0.02, { look: 'left', does: 'push' }), on('c', -0.66, 0.6, { look: 'right', does: 'surprise' })], [it('moon_mirror', 0.02, -0.38, { with: { ripple: true, cloth: 'floor' } })]),
    },
    {
      text: '{c} sí gritó, solo un poquito. Después cada gemela le tomó una [mano|hand] —{a} la izquierda, {b} la derecha— y cruzaron las tres, porque las puertas mágicas se abren con [magia|magic], pero se cruzan con manos.',
      scene: attic([on('a', -0.36, 0.3, { look: 'right', mood: 'happy' }), on('b', 0.42, 0.3, { look: 'left', mood: 'happy' }), on('c', 0.03, 0.24, { look: 'back', does: 'surprise', mood: 'surprise' })], [it('moon_mirror', 0.02, -0.38, { with: { ripple: true, cloth: 'floor' } })], 'sparkles'),
    },
    // ── 2. La luna vendada ──
    {
      text: 'Lunaria estaba [oscura|dark].\nLa gran luna que nunca se ponía apenas se veía: algo la envolvía como una venda gris, y sin su luz los ríos que fluían hacia arriba goteaban cansados y las [luciérnagas|fireflies] del tamaño de manzanas dormían apagadas en el pasto.',
      scene: gray([on('a', -0.12, 0.4, { from: 'left', does: 'surprise' }), on('b', 0.3, 0.32, { from: 'left', mood: 'sad' }), on('c', -0.54, 0.3, { from: 'left', mood: 'surprise' })]),
    },
    {
      text: '—¡Volvieron! —Fai, el [zorro|fox] de cristal, llegó corriendo, y su alegría duró dos segundos—. Y trajeron a alguien nuevo. Qué pena que Lunaria esté así para recibirla.',
      scene: gray([on('a', -0.24, 0.42, { look: 'right', does: 'wave' }), on('b', 0.08, 0.26, { look: 'right', does: 'cheer' }), on('c', -0.62, 0.3, { look: 'right' }), on('fai', 0.5, 0.36, { from: 'right', look: 'left', does: 'cheer', mood: 'happy' })]),
    },
    {
      text: '—¿Qué le pasó a la [luna|moon]? —preguntó {b}.\n—La Tejedora de Sombras. Vive en la única [cueva|cave] del acantilado a donde la luz de la luna nunca llegó.',
      scene: gray([on('a', -0.3, 0.44, { look: 'right' }), on('b', 0.06, 0.32, { look: 'right', does: 'think' }), on('c', -0.66, 0.3, { look: 'right', mood: 'surprise' }), on('fai', 0.5, 0.4, { look: 'left', does: 'talk', mood: 'sad' })]),
    },
    {
      text: 'Dice que si la luna jamás brilló para ella, no brillará para nadie. Cada [noche|night] teje una vuelta más de su manto gris.\n{a} ya estaba caminando. {b} ya estaba pensando. {c} respiró hondo y las siguió.',
      scene: gray([on('a', 0.66, 0.2, { look: 'right', does: 'hop' }), on('b', 0.1, 0.32, { look: 'right', does: 'think' }), on('c', -0.58, 0.4, { look: 'right' }), on('fai', -0.24, 0.62, { look: 'right' })]),
    },
    // ── 3. Lo que dicen los árboles ──
    {
      text: 'El Bosque de los Susurros las estaba esperando. Los [árboles|trees], que repiten en voz baja los miedos de quien pasa, no perdieron el tiempo con las gemelas: fueron directo por {c}.\n*No perteneces*, susurraban. *Ellas son dos. Ellas no te necesitan. Sobras.*',
      scene: forest([on('c', -0.12, 0.44, { from: 'left', does: 'sad', mood: 'sad' }), on('a', 0.42, 0.22, { from: 'left', look: 'left', mood: 'surprise' }), on('b', 0.76, 0.4, { from: 'left', look: 'left', mood: 'surprise' }), on('fai', -0.64, 0.24, { from: 'left', look: 'right', mood: 'sad' })]),
    },
    {
      text: '{c} se detuvo con los ojos llenos de [lágrimas|tears]. Las gemelas no podían callar a los árboles —los susurros de cada quien son de cada quien—, pero podían hacer otra cosa: {a} le tomó la mano izquierda, {b} la derecha, igual que al cruzar el espejo.',
      scene: forest([on('a', -0.4, 0.4, { look: 'right', does: 'give' }), on('c', 0, 0.44, { mood: 'sad' }), on('b', 0.4, 0.4, { look: 'left', does: 'give' }), on('fai', -0.78, 0.1, { look: 'right' })]),
    },
    {
      text: '—Los árboles repiten miedos —dijo {a}—, no [verdades|truths].\nY el bosque, que no supo qué responder a eso, se quedó callado.',
      scene: forest([on('a', -0.4, 0.42, { does: 'talk', mood: 'happy' }), on('c', 0, 0.44, { mood: 'happy', does: 'nod' }), on('b', 0.4, 0.42, { mood: 'happy' }), on('fai', 0.8, 0.12, { does: 'cheer' })], [], 'hearts'),
    },
    // ── 4. Pan, queso, sal ──
    {
      text: 'Luego vino el [Puente|bridge] de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso. Las gemelas avanzaron como siempre: un, dos, un, dos, un solo corazón.',
      scene: bridge([on('a', 0.06, 0.0, { look: 'right', does: 'hop' }), on('b', 0.4, 0.16, { look: 'right', does: 'hop' }), on('c', -0.82, 0.24, { look: 'right', does: 'think' }), on('fai', 0.84, 0.1, { look: 'left' })]),
    },
    {
      text: 'Pero {c} entró fuera de [ritmo|rhythm], la niebla se abrió bajo su pie y Fai tuvo que jalarla de la trenza para salvarla.\n—No puedo caminar como ustedes —dijo {c} desde la orilla, temblando—. Nadie puede caminar como ustedes.',
      scene: bridge([on('a', 0.06, 0.0, { look: 'left', does: 'surprise' }), on('b', 0.4, 0.16, { look: 'left', does: 'surprise' }), on('c', -0.42, 0.24, { y: -0.34, does: 'surprise', mood: 'surprise' }), on('fai', -0.82, 0.28, { look: 'right', does: 'push' })]),
    },
    {
      text: '{b} miró a {a}. {a} miró a {b}. Y por primera vez en su vida, las gemelas entendieron que el problema no era {c}: era que siempre esperaban que el [mundo|world] marchara a su paso.\n—Enséñanos el tuyo —dijo {b}.',
      scene: bridge([on('a', -0.12, -0.02, { look: 'right', does: 'think' }), on('b', 0.22, 0.12, { look: 'left', does: 'give' }), on('c', -0.82, 0.24, { look: 'right', mood: 'sad' }), on('fai', -0.5, 0.6, { look: 'right' })]),
    },
    {
      text: '{c} les enseñó la [ronda|rhyme] que cantaba en su escuela, con palmadas: *pan, queso, sal — pan, queso, sal*. Era un ritmo de tres tiempos, imposible para dos, perfecto para tres. Cruzaron el puente cantando y palmeando, y la [niebla|mist] las sostuvo como si fuera piedra.',
      scene: bridge([on('a', -0.36, 0.06, { look: 'right', does: 'hop', mood: 'happy' }), on('c', 0.02, 0.16, { look: 'right', does: 'hop', mood: 'happy' }), on('b', 0.4, 0.06, { look: 'right', does: 'hop', mood: 'happy' }), on('fai', 0.82, 0.24, { look: 'left', does: 'cheer' })], [], 'notes'),
    },
    // ── 5. La cueva de la Tejedora ──
    {
      text: 'La cueva de la Tejedora era [fría|cold] y honda. Adentro, una figura de hilos grises tejía sin mirar, y con cada puntada murmuraba: *a mí nunca me invitaron, a mí nunca me alumbró, a mí nadie…*',
      scene: cave([on('a', -0.38, 0.6, { from: 'left', look: 'right' }), on('b', -0.72, 0.62, { from: 'left', look: 'right', mood: 'surprise' }), on('c', -0.56, 0.16, { from: 'left', look: 'right' }), on('fai', -0.88, -0.06, { from: 'left', size: 0.85, look: 'right' }), on('weaver', 0.24, -0.12, { look: 'right', does: 'push', mood: 'sad' })]),
    },
    {
      text: 'Las gemelas hicieron lo que sabían: cantaron la [canción|song] de cuna de dos mitades, la que solo existe completa entre las dos.',
      scene: cave([on('a', -0.26, 0.62, { does: 'talk', mood: 'happy' }), on('b', -0.62, 0.62, { does: 'talk', mood: 'happy' }), on('c', -0.62, 0.02, { look: 'right' }), on('fai', -0.9, -0.1, { size: 0.85, look: 'right' }), on('weaver', 0.24, -0.12, { look: 'right', does: 'push', mood: 'sad' })], [], 'notes'),
    },
    {
      text: 'Pero al oír algo tan perfecto entre dos, la Tejedora tejió más [rápido|fast], más apretado, porque le confirmaba lo que siempre creyó: que las canciones completas eran para otros.',
      scene: cave([on('a', -0.3, 0.62, { look: 'right', mood: 'sad' }), on('b', -0.68, 0.62, { look: 'right', mood: 'surprise' }), on('c', -0.5, 0.06, { look: 'right', does: 'think' }), on('fai', -0.9, -0.1, { size: 0.85, look: 'right' }), on('weaver', 0.26, -0.12, { look: 'right', does: 'push', mood: 'angry' })], [it('yarn', 0.5, 0.6, { color: '#8E8AA6', size: 1.3 })]),
    },
    {
      text: 'Entonces {c} dio un paso al frente.\n—Yo sé lo que se siente —dijo—. Estar junto a algo completo y creer que no hay lugar para ti. Yo lo creí todo este [verano|summer].',
      scene: cave([on('a', -0.54, 0.62, { look: 'right' }), on('b', -0.86, 0.56, { look: 'right' }), on('c', -0.14, 0.5, { look: 'right', does: 'talk' }), on('fai', -0.9, -0.1, { size: 0.85, look: 'right' }), on('weaver', 0.32, -0.12, { look: 'left', mood: 'sad', does: 'think' })]),
    },
    {
      text: 'Pero mira. —Levantó las [manos|hands] de sus primas, todavía entrelazadas con las suyas—. No hay que ser mitad de algo para pertenecer. Se puede llegar después y caber igual.',
      scene: cave([on('a', -0.72, 0.6, { does: 'cheer' }), on('c', -0.38, 0.6, { does: 'cheer', mood: 'happy' }), on('b', -0.04, 0.6, { does: 'cheer' }), on('fai', -0.9, -0.1, { size: 0.85, look: 'right' }), on('weaver', 0.34, -0.14, { look: 'left', mood: 'surprise' })]),
    },
    // ── 6. Tres voces ──
    {
      text: 'Y {c} empezó a cantar la canción de cuna a su manera: no la primera mitad, no la segunda, sino una tercera [voz|voice] por encima, una armonía que la canción nunca había tenido y que, al sonar, parecía haber estado esperando desde siempre.',
      scene: cave([on('a', -0.74, 0.56, { look: 'right', mood: 'surprise' }), on('c', -0.38, 0.64, { does: 'talk', mood: 'happy' }), on('b', -0.03, 0.56, { look: 'left', mood: 'happy' }), on('fai', -0.9, -0.1, { size: 0.85, look: 'right' }), on('weaver', 0.34, -0.14, { look: 'left', mood: 'surprise', does: 'think' })], [], 'notes'),
    },
    {
      text: 'Las gemelas la siguieron. Tres voces. La cueva entera vibró.\nLos [dedos|fingers] de la Tejedora se detuvieron.',
      scene: cave([on('a', -0.73, 0.56, { does: 'dance', mood: 'happy' }), on('c', -0.38, 0.62, { does: 'dance', mood: 'happy' }), on('b', -0.03, 0.56, { does: 'dance', mood: 'happy' }), on('fai', -0.9, -0.1, { size: 0.85, does: 'dance' }), on('weaver', 0.34, -0.14, { mood: 'surprise', does: 'surprise' })], [], 'notes'),
    },
    {
      text: 'El manto gris, sin nuevas puntadas de tristeza que lo sostuvieran, empezó a deshacerse solo, vuelta por vuelta, allá arriba en el cielo, hasta que la luna quedó libre y su [luz|light] entró por primera vez en la historia hasta el fondo de la [cueva|cave].',
      scene: moonlit([on('a', -0.72, 0.54, { does: 'surprise', mood: 'happy' }), on('c', -0.37, 0.6, { does: 'surprise', mood: 'happy' }), on('b', -0.02, 0.54, { does: 'surprise', mood: 'happy' }), on('fai', -0.88, 0.0, { size: 0.85, does: 'cheer' }), on('weaver', 0.32, -0.14, { mood: 'surprise', does: 'surprise' })], [], 'lights'),
    },
    {
      text: 'La Tejedora se miró las manos, llenas de [hilos de plata|silver threads] sueltos.\n—¿Y ahora qué tejo? —preguntó con una voz pequeñita.\n—Una red para atrapar estrellas fugaces —dijo {a}.\n—Una [hamaca|hammock] para tres —dijo {b}.\n—Lo que quieras —dijo {c}—. Pero téjelo afuera, con nosotras.',
      scene: moonlit([on('a', -0.66, 0.5, { look: 'right', does: 'talk', mood: 'happy' }), on('c', -0.3, 0.58, { look: 'right', does: 'talk', mood: 'happy' }), on('b', 0.56, 0.58, { look: 'left', does: 'talk', mood: 'happy' }), on('fai', -0.88, 0.0, { size: 0.85, does: 'nod' }), on('weaver_free', 0.18, -0.08, { mood: 'happy', does: 'give' })], [it('silver_thread', 0.18, 0.4, { size: 1.2 })]),
    },
    {
      text: 'Volvieron a casa por el rayo de plata de la luna, que las dejó en el desván justo antes de la cena. {c} encontró en su bolsillo un [hilo de plata|silver thread] que brillaba solo.',
      scene: atNight([on('a', -0.4, 0.2, { from: 'above', mood: 'happy' }), on('b', 0.42, 0.2, { from: 'above', mood: 'happy' }), on('c', 0, 0.36, { from: 'above', does: 'give', mood: 'surprise' })], [it('moon_ray', 0, 0.1), it('silver_thread', 0.16, 0.7), it('moon_mirror', 0.02, -0.6, { size: 0.9, with: { cloth: 'floor' } })], 'sparkles'),
    },
    {
      text: 'Y cuando pasaron frente al espejo, las tres se detuvieron de golpe.\nEn el marco, junto a las dos lunas de siempre, había una [tercera luna|third moon] recién tallada, pequeña y nueva, como si siempre hubiera querido estar ahí.',
      scene: atNight([on('a', -0.76, 0.24, { look: 'right', does: 'surprise', mood: 'happy' }), on('c', -0.42, 0.42, { look: 'right', does: 'surprise', mood: 'happy' }), on('b', 0.56, 0.3, { look: 'left', does: 'surprise', mood: 'happy' })], [it('moon_mirror', 0.04, -0.3, { with: { moons: 3 } })], 'sparkles'),
    },
  ],
  quiz: [
    { ask: '¿Qué traía {c} en su maleta?', right: 'Libros', wrong: ['Juguetes', 'Zapatos'], page: 1 },
    { ask: '¿Cómo se cruzan las puertas mágicas?', right: 'Tomándose de las manos', wrong: ['Corriendo muy rápido', 'Con los ojos cerrados'], page: 6 },
    { ask: '¿Quién tejió el manto gris que tapa la luna?', right: 'La Tejedora de Sombras', wrong: ['Fai, el zorro de cristal', 'El Coleccionista de Luces'], page: 9 },
    { ask: '¿Qué le decían los árboles a {c}?', right: 'Que sobraba', wrong: ['Que cantara más fuerte', 'Que ya era hora de cenar'], page: 11 },
    { ask: '¿Qué repiten los árboles, según {a}?', right: 'Miedos, no verdades', wrong: ['Chistes muy viejos', 'Los nombres de las estrellas'], page: 13 },
    { ask: '¿Con qué ronda cruzaron el puente las tres?', right: 'Pan, queso, sal', wrong: ['Sol, luna, mar', 'Uno, dos, uno, dos'], page: 17 },
    { ask: '¿Por qué estaba triste la Tejedora?', right: 'Porque nunca la invitaron', wrong: ['Porque perdió su aguja', 'Porque tenía hambre'], page: 18 },
    { ask: '¿Qué hizo {c} con la canción de cuna?', right: 'Le puso una tercera voz', wrong: ['Se le olvidó la letra', 'La cantó al revés'], page: 23 },
    { ask: '¿Qué había de nuevo en el marco del espejo?', right: 'Una tercera luna', wrong: ['Una grieta', 'El nombre de la abuela'], page: 28 },
  ],
};
