import { it, on, place } from '../stage';
import { COLLECTOR, ECHO, FAI, SWALLOWER, WEAVER } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 3: the one who swallowed names. Written by a family for their girls; {a}, {bro}, {Mama}… are filled in from their save. */
const hall = place('dining', [], { time: 'night' });
const dinner = place('dining', [it('dinner_table', 0.12, -0.05, { with: { meal: 'soup' } })], { time: 'night' });
const atNight = place('attic', [it('trunk', -0.84, -0.4, { turn: 14 }), it('hat_boxes', 0.86, -0.4)], { time: 'night' });
const gray = place('lunaria_gray', [it('big_firefly', -0.9, 0.86, { size: 0.8, with: { lit: false } })]);
const forest = place('whispers', [], { time: 'night', fx: 'mist' });
const bridge = place('mist', [], { time: 'night', fx: 'mist' });
const valley = place('silence', [], { time: 'night' });
const awake = place('silence', [], { fx: 'lights' });

export const lu_traganombres: StoryBody = {
  id: 'lu_traganombres',
  theatre: true,
  cast: { fox: FAI, collector: COLLECTOR, weaver: WEAVER, swallower: SWALLOWER, echo: ECHO },
  chapters: [
    { from: 1, title: 'Un zorro en la cena' },
    { from: 11, title: 'Todos de la mano' },
    { from: 16, title: 'Los miedos de los grandes' },
    { from: 21, title: 'La canción completa' },
    { from: 25, title: 'El Valle del Silencio' },
    { from: 32, title: 'Un nombre para Eco' },
  ],
  pages: [
    // ── 1. Un zorro en la cena ──
    {
      text: 'En casa de la abuela, los [secretos|secrets] duraban poco.\nTodo el verano, {a}, {b} y {c} habían subido al desván "a ordenar".',
      scene: hall([on('a', -0.52, 0.2, { look: 'left', does: 'hop' }), on('b', -0.18, 0.36, { look: 'left', does: 'hop' }), on('c', 0.18, 0.2, { look: 'left', does: 'think' })]),
    },
    {
      text: '{bro}, el hermano mayor, las miraba por encima de su [teléfono|phone]:\n—Ustedes tres traman algo.\nUna noche, a mitad de la cena, la respuesta bajó rodando por las [escaleras|stairs].',
      scene: dinner([on('a', -0.16, -0.46), on('b', 0.14, -0.46), on('c', 0.44, -0.46), on('papa', -0.54, -0.16, { look: 'right', mood: 'happy' }), on('mama', 0.86, -0.16, { look: 'left', mood: 'happy' }), on('bro', 0.6, 0.56, { look: 'left', does: 'think' })], [it('phone', 0.38, 0.66, { y: 0.34 })]),
    },
    {
      text: 'Un [zorro|fox]. Un zorro de cristal, transparente como el hielo, que patinó por el pasillo, chocó con la pata de la mesa e hizo volar la [jarra|jug] de agua.',
      scene: dinner([on('fox', -0.42, 0.5, { from: 'left', look: 'right', does: 'surprise' }), on('a', -0.16, -0.46, { mood: 'surprise' }), on('b', 0.14, -0.46, { mood: 'surprise' }), on('c', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.54, -0.16, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.16, { look: 'left', mood: 'surprise' }), on('bro', 0.6, 0.56, { look: 'left', does: 'surprise' })], [it('water_jug', 0.14, 0.3, { y: 1.2, turn: 24 })]),
    },
    {
      text: '{Mama} se levantó de un brinco. {Papa} atrapó la jarra en el aire. {bro} se quedó con el [tenedor|fork] a medio camino de la boca.\n—¡Fai! —gritaron las tres niñas al mismo tiempo.',
      scene: dinner([on('fox', -0.76, 0.56, { look: 'right', does: 'sit' }), on('a', -0.16, -0.46, { does: 'cheer' }), on('b', 0.14, -0.46, { does: 'cheer' }), on('c', 0.44, -0.46, { does: 'cheer' }), on('papa', -0.32, 0.4, { does: 'cheer', mood: 'surprise' }), on('mama', 0.86, -0.16, { look: 'left', y: 0.16, does: 'surprise', mood: 'surprise' }), on('bro', 0.6, 0.56, { does: 'eat', mood: 'surprise' })], [it('water_jug', -0.3, 0.44, { y: 1.5 })]),
    },
    {
      text: '—¡Ya no me llamo Fai! —jadeó el zorro—. Cuando un zorro de Lunaria encuentra una familia, estrena [nombre|name] nuevo. Ahora me llamo {fox}. Bueno… me llamaba. ¡Me lo quieren quitar! ¡Miren!',
      scene: dinner([on('fox', -0.12, 0.62, { does: 'talk', mood: 'sad' }), on('a', -0.16, -0.46), on('b', 0.14, -0.46), on('c', 0.44, -0.46), on('papa', -0.54, 0.0, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.12, { look: 'left', mood: 'surprise' }), on('bro', 0.56, 0.56, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'Levantó la [cola|tail]: la puntita ya no brillaba. Se estaba volviendo gris y borrosa, como un dibujo a medio borrar.\n—Es el Traganombres —explicó, temblando—. Se está tragando los nombres de Lunaria, uno por uno.',
      scene: dinner([on('fox', -0.12, 0.62, { look: 'right', does: 'sad', mood: 'sad' }), on('a', -0.16, -0.46, { mood: 'sad' }), on('b', 0.14, -0.46, { mood: 'sad' }), on('c', 0.44, -0.46, { mood: 'sad' }), on('papa', -0.54, 0.0, { look: 'right', does: 'think' }), on('mama', 0.86, -0.12, { look: 'left', mood: 'surprise' }), on('bro', 0.56, 0.56, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'Y cuando pierdes tu nombre, los demás te olvidan. Y cuando todos te olvidan… desapareces. El mío es el más nuevo y el más [brillante|bright] de todos. Por eso me persigue a mí primero.',
      scene: dinner([on('fox', 0.02, 0.62, { does: 'talk', mood: 'sad' }), on('a', -0.32, 0.62, { look: 'right', does: 'give' }), on('b', 0.14, -0.46, { mood: 'sad' }), on('c', 0.44, -0.46, { mood: 'sad' }), on('papa', -0.6, 0.0, { look: 'right', does: 'think' }), on('mama', 0.86, -0.12, { look: 'left', mood: 'sad' }), on('bro', 0.56, 0.56, { look: 'left' })]),
    },
    {
      text: 'Hubo que confesarlo todo: el espejo, las dos lunas, el Coleccionista, la Tejedora. Las niñas hablaban una encima de la otra. {Papa} escuchaba con los brazos cruzados y una [ceja|eyebrow] cada vez más alta.',
      scene: dinner([on('a', -0.16, 0.66, { look: 'left', does: 'talk' }), on('b', 0.16, 0.66, { look: 'left', does: 'talk' }), on('c', 0.48, 0.66, { look: 'left', does: 'talk' }), on('fox', 0.82, 0.5, { look: 'left', does: 'nod' }), on('papa', -0.62, 0.36, { look: 'right', does: 'think' }), on('mama', 0.3, -0.46, { mood: 'surprise' }), on('bro', -0.1, -0.46, { mood: 'surprise' })]),
    },
    {
      text: '—A ver si entendí. ¿Hay un [mundo mágico|magic world] arriba de esta casa y me entero hoy? —Se puso de pie—. ¿Qué necesitas, zorro?',
      scene: dinner([on('papa', -0.36, 0.54, { does: 'talk' }), on('fox', 0.06, 0.64, { look: 'left', does: 'think' }), on('a', 0.4, 0.64, { look: 'left' }), on('b', 0.7, 0.64, { look: 'left' }), on('c', 0.86, 0.2, { look: 'left' }), on('mama', 0.3, -0.46, { mood: 'happy' }), on('bro', -0.1, -0.46)]),
    },
    {
      text: '—A todos —dijo {fox}—. Esta vez, a todos. Hay cosas que ni tres niñas [valientes|brave] pueden arreglar solas.\n—Yo ya estoy grande para cuentos —dijo {bro}.\nNadie le contestó, pero {mama} ya le estaba pasando su chamarra.',
      scene: dinner([on('fox', 0.0, 0.62, { does: 'talk' }), on('papa', -0.4, 0.5, { look: 'right', does: 'nod' }), on('a', 0.32, 0.64, { mood: 'happy' }), on('c', 0.18, -0.46), on('b', 0.46, -0.46), on('bro', 0.7, 0.4, { look: 'right', does: 'think' }), on('mama', 0.94, -0.02, { look: 'left', does: 'give', mood: 'happy' })]),
    },
    // ── 2. Todos de la mano ──
    {
      text: 'Subieron al desván en fila. Frente al [espejo|mirror], {mama} se quedó muy quieta, mirando las lunas de plata del marco como quien saluda a alguien después de mucho tiempo. Nadie lo notó. Casi nadie: {c} sí.',
      scene: atNight([on('mama', -0.42, 0.1, { look: 'right', does: 'think', mood: 'happy' }), on('c', -0.76, 0.24, { look: 'right', mood: 'surprise' }), on('a', 0.52, 0.12, { look: 'left' }), on('b', 0.82, 0.24, { look: 'left' }), on('bro', -0.46, 0.7, { look: 'right' }), on('papa', 0.62, 0.68, { look: 'left' }), on('fox', 0.0, 0.7, { look: 'back' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 3 } })]),
    },
    {
      text: '—Todos de la mano —ordenó {a}—. Las [puerta|door]s mágicas se abren con [magia|magic], pero se cruzan con manos.\nLas gemelas tocaron las lunas, el cristal onduló como agua, y la cadena completa pasó al otro lado. {Papa} cruzó al final:\n—Yo cierro la puerta.',
      scene: atNight([on('a', -0.44, -0.04, { look: 'right', does: 'push' }), on('b', 0.52, -0.04, { look: 'left', does: 'push' }), on('fox', -0.76, 0.42, { look: 'right' }), on('c', -0.42, 0.52, { look: 'right', mood: 'happy' }), on('mama', -0.06, 0.62, { mood: 'happy' }), on('bro', 0.32, 0.6, { look: 'right' }), on('papa', 0.74, 0.5, { does: 'nod' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 3, ripple: true } })], 'sparkles'),
    },
    {
      text: 'Lunaria estaba enferma de [gris|gray]. Había manchas de silencio por todas partes: luciérnagas parpadeando transparentes, un [río|river] detenido a media subida porque ya no recordaba hacia dónde fluía.',
      scene: gray([on('a', -0.3, 0.66, { from: 'left', mood: 'surprise' }), on('b', 0.02, 0.66, { from: 'left', mood: 'sad' }), on('c', 0.34, 0.66, { from: 'left', mood: 'surprise' }), on('fox', 0.68, 0.56, { from: 'left', mood: 'sad', look: 'left' }), on('papa', -0.62, 0.22, { from: 'left', mood: 'surprise' }), on('mama', -0.22, 0.16, { from: 'left', mood: 'sad' }), on('bro', 0.18, 0.16, { from: 'left', mood: 'surprise' })]),
    },
    {
      text: 'En el camino encontraron a la Tejedora, tejiendo a toda velocidad [redes|nets] de plata para atrapar los [nombres|names] al vuelo antes de que el Traganombres los alcanzara, y al Coleccionista, que los iba guardando en sus frascos.',
      scene: gray([on('a', -0.84, 0.7, { look: 'right' }), on('b', -0.55, 0.74, { look: 'right' }), on('c', -0.27, 0.72, { look: 'right' }), on('fox', 0.0, 0.74, { look: 'right' }), on('papa', -0.82, 0.18, { look: 'right' }), on('mama', -0.5, 0.2, { look: 'right' }), on('bro', -0.2, 0.18, { look: 'right' }), on('weaver', 0.34, 0.44, { does: 'push', look: 'left' }), on('collector', 0.68, -0.42, { mood: 'happy' })], [it('silver_net', 0.1, -0.36, { y: 0.5 }), it('jar', 0.86, 0.66, { with: { full: 'name' } })]),
    },
    {
      text: '—Antes guardaba [estrellas|stars] por soledad —dijo el gigante—. Ahora guardo nombres por [amor|love]. Pero no damos abasto. Dense prisa.',
      scene: gray([on('a', -0.84, 0.7, { look: 'right' }), on('b', -0.55, 0.74, { look: 'right', does: 'nod' }), on('c', -0.27, 0.72, { look: 'right' }), on('fox', 0.0, 0.74, { look: 'right' }), on('papa', -0.82, 0.18, { look: 'right', does: 'nod' }), on('mama', -0.5, 0.2, { look: 'right' }), on('bro', -0.2, 0.18, { look: 'right' }), on('weaver', 0.88, 0.4, { does: 'push', look: 'right' }), on('collector', 0.4, -0.34, { does: 'talk', mood: 'happy' })], [it('name_fish', -0.06, -0.3, { y: 1.7 }), it('jar', 0.44, 0.7, { with: { full: 'name' } })]),
    },
    // ── 3. Los miedos de los grandes ──
    {
      text: 'El Bosque de los Susurros los dejó pasar casi a todos en paz. A los grandes, no. Los [árboles|trees] fueron directo por {papa}:\n*No vas a poder protegerlos de todo*, susurraban. *Un día van a crecer.*',
      scene: forest([on('papa', 0.02, 0.42, { from: 'left', does: 'sad', mood: 'sad' }), on('a', -0.38, 0.62, { from: 'left', look: 'right' }), on('b', -0.72, 0.6, { from: 'left', look: 'right' }), on('c', -0.52, 0.14, { from: 'left', look: 'right' }), on('mama', 0.44, 0.16, { from: 'left', look: 'left', mood: 'sad' }), on('bro', 0.78, 0.26, { from: 'left', look: 'left' }), on('fox', 0.5, 0.68, { from: 'left', look: 'left' })]),
    },
    {
      text: 'Las niñas se quedaron heladas. ¿Los papás también tenían [miedos|fears]? {Papa} se detuvo, respiró hondo y lo dijo él mismo, en voz alta, antes que los árboles:\n—Es verdad. No voy a poder protegerlos de todo. Por eso les enseño a ser [valientes|brave].',
      scene: forest([on('papa', 0.02, 0.42, { does: 'talk', mood: 'happy' }), on('a', -0.38, 0.62, { look: 'right', mood: 'surprise' }), on('b', -0.72, 0.6, { look: 'right', mood: 'surprise' }), on('c', -0.52, 0.14, { look: 'right', mood: 'surprise' }), on('mama', 0.44, 0.16, { look: 'left', mood: 'happy' }), on('bro', 0.78, 0.26, { look: 'left', mood: 'surprise' }), on('fox', 0.5, 0.68, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'Y el [bosque|forest], que solo sabe repetir lo que uno esconde, se quedó sin nada que decir.',
      scene: forest([on('papa', 0.02, 0.42, { does: 'cheer', mood: 'happy' }), on('a', -0.36, 0.62, { look: 'right', does: 'cheer' }), on('b', -0.7, 0.6, { look: 'right', does: 'cheer' }), on('c', -0.52, 0.14, { look: 'right', does: 'cheer' }), on('mama', 0.44, 0.16, { look: 'left', does: 'nod', mood: 'happy' }), on('bro', 0.78, 0.26, { look: 'left', does: 'nod' }), on('fox', 0.5, 0.68, { look: 'left', does: 'cheer' })], [], 'hearts'),
    },
    {
      text: 'A {mama} le susurraron: *van a crecer y ya no te van a necesitar*. Ella sonrió:\n—Ojalá. Para eso los estamos criando. Pero [volver|come back], van a volver siempre.',
      scene: forest([on('mama', 0.04, 0.44, { does: 'talk', mood: 'happy' }), on('a', -0.36, 0.62, { look: 'right', mood: 'happy' }), on('b', -0.7, 0.6, { look: 'right', mood: 'happy' }), on('c', 0.46, 0.62, { look: 'left', mood: 'happy' }), on('papa', -0.44, 0.12, { look: 'right', mood: 'happy' }), on('bro', 0.78, 0.26, { look: 'left' }), on('fox', 0.84, 0.72, { look: 'left' })], [], 'hearts'),
    },
    {
      text: 'Solo {bro} escuchó el suyo en [silencio|silence] —*te crees muy grande y te vas a quedar fuera de todo*— y no dijo nada. Apretó el paso.',
      scene: forest([on('bro', 0.62, 0.6, { mood: 'sad', does: 'sad' }), on('mama', -0.14, 0.2, { look: 'right', mood: 'sad' }), on('papa', -0.5, 0.12, { look: 'right' }), on('a', -0.3, 0.68, { look: 'right' }), on('b', -0.62, 0.64, { look: 'right' }), on('c', 0.16, 0.62, { look: 'right', does: 'think' }), on('fox', -0.92, 0.26, { look: 'right' })]),
    },
    // ── 4. La canción completa ──
    {
      text: 'En el Puente de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso, seis personas eran demasiadas: al primer intento la niebla se abrió y {bro} alcanzó a jalar a {c} por el [brazo|arm] justo a tiempo. Entonces {mama} empezó a cantar.',
      scene: bridge([on('c', -0.4, 0.3, { y: -0.36, mood: 'surprise', does: 'surprise' }), on('bro', -0.76, 0.32, { look: 'right', does: 'push' }), on('papa', -0.86, -0.16, { look: 'right', mood: 'surprise' }), on('a', 0.04, -0.02, { look: 'left', does: 'surprise' }), on('b', 0.36, 0.12, { look: 'left', does: 'surprise' }), on('mama', 0.76, 0.0, { does: 'talk', mood: 'happy' }), on('fox', 0.74, 0.56, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'La canción de cuna. Completa. La mitad de {a}, la mitad de {b} y, por encima, la armonía de {c}, todo en una sola voz. La niebla se endureció como [piedra|stone] bajo el compás y la [familia|family] entera cruzó marchando al ritmo de la canción.',
      scene: bridge([on('papa', -0.44, -0.12, { look: 'right', does: 'hop' }), on('mama', -0.06, -0.12, { look: 'right', does: 'hop', mood: 'happy' }), on('bro', 0.34, -0.12, { look: 'right', does: 'hop' }), on('b', -0.54, 0.32, { look: 'right', does: 'hop', mood: 'happy' }), on('a', -0.22, 0.32, { look: 'right', does: 'hop', mood: 'happy' }), on('c', 0.12, 0.32, { look: 'right', does: 'hop', mood: 'happy' }), on('fox', 0.46, 0.32, { look: 'right', does: 'hop' })], [], 'notes'),
    },
    {
      text: '—¿¡Cómo te la sabes toda!? —explotó {a} en la otra orilla.\n—¿Quién creen que encontró ese espejo primero, hace muchos veranos, cuando la abuela era la mamá y yo era la [niña|girl]? —dijo {mama}, acomodándose el cabello—. ¿Y quién creen que le enseñó a cada gemela su mitad?',
      scene: bridge([on('a', 0.3, 0.12, { look: 'right', does: 'talk', mood: 'surprise' }), on('mama', 0.72, 0.02, { look: 'left', does: 'talk', mood: 'happy' }), on('b', -0.04, 0.32, { look: 'right', mood: 'surprise' }), on('c', -0.36, 0.12, { look: 'right', mood: 'surprise' }), on('bro', -0.7, 0.36, { look: 'right' }), on('papa', -0.86, -0.12, { look: 'right', does: 'think' }), on('fox', 0.8, 0.56, { look: 'left' })]),
    },
    {
      text: '—¿Por qué solo una [mitad|half] a cada una? —preguntó {b}.\n—Para que la cantaran juntas.\n—Sabía que olías a conocida —murmuró {fox}.',
      scene: bridge([on('a', 0.26, 0.3, { look: 'right', mood: 'happy' }), on('b', 0.36, -0.12, { look: 'right', does: 'think' }), on('mama', 0.74, 0.02, { look: 'left', does: 'give', mood: 'happy' }), on('c', -0.1, 0.12, { look: 'right', mood: 'happy' }), on('bro', -0.7, 0.36, { look: 'right', mood: 'happy' }), on('papa', -0.86, -0.12, { look: 'right', mood: 'happy' }), on('fox', 0.62, 0.58, { look: 'right', does: 'talk' })]),
    },
    // ── 5. El Valle del Silencio ──
    {
      text: 'El Valle del Silencio empezaba donde morían los [sonidos|sounds]. Los pasos dejaron de sonar.',
      scene: valley([on('a', -0.12, 0.66, { from: 'left', look: 'right' }), on('b', -0.42, 0.68, { from: 'left', look: 'right' }), on('c', 0.18, 0.64, { from: 'left', look: 'right' }), on('fox', -0.76, 0.66, { from: 'left', look: 'right', mood: 'sad' }), on('papa', -0.2, 0.22, { from: 'left', look: 'right' }), on('mama', -0.56, 0.22, { from: 'left', look: 'right' }), on('bro', 0.18, 0.2, { from: 'left', look: 'right' })]),
    },
    {
      text: 'Ahí, en el fondo, estaba el Traganombres: enorme, gris, sin forma fija, todo boca y dos [ojos|eyes] tristes, y dentro de él flotaban débilmente los nombres tragados, como [peces|fish] de luz en agua turbia.',
      scene: valley([on('a', -0.36, 0.68, { look: 'right', mood: 'surprise' }), on('b', -0.08, 0.7, { look: 'right', mood: 'surprise' }), on('c', -0.64, 0.62, { look: 'right', mood: 'surprise' }), on('fox', -0.93, 0.72, { look: 'right', mood: 'sad' }), on('papa', -0.36, 0.2, { look: 'right', mood: 'surprise' }), on('mama', -0.78, 0.16, { look: 'right', mood: 'surprise' }), on('bro', 0.0, 0.24, { look: 'right', mood: 'surprise' }), on('swallower', 0.5, -0.28, { mood: 'sad' })]),
    },
    {
      text: '[Al ver|seeing] a {fox}, se lanzó.',
      scene: valley([on('fox', -0.5, 0.62, { look: 'right', does: 'surprise', mood: 'surprise' }), on('swallower', 0.24, 0.16, { size: 1.15, mood: 'angry', look: 'left', does: 'push' }), on('a', -0.84, 0.66, { look: 'right', mood: 'surprise' }), on('b', -0.84, 0.18, { look: 'right', mood: 'surprise' }), on('c', -0.56, 0.12, { look: 'right', mood: 'surprise' })]),
    },
    {
      text: 'La familia se cerró como un [muro|wall] alrededor del zorro, y todos gritaron a la vez:\n—¡{FOX}!',
      scene: valley([on('fox', -0.52, 0.42, { does: 'surprise', mood: 'happy' }), on('a', -0.2, 0.56, { look: 'right', does: 'cheer', mood: 'angry' }), on('b', -0.49, 0.88, { look: 'right', does: 'cheer', mood: 'angry' }), on('c', -0.82, 0.62, { look: 'right', does: 'cheer', mood: 'angry' }), on('papa', -0.2, 0.08, { look: 'right', does: 'cheer', mood: 'angry' }), on('mama', -0.56, -0.02, { look: 'right', does: 'cheer', mood: 'angry' }), on('bro', -0.88, 0.14, { look: 'right', does: 'cheer', mood: 'angry' }), on('swallower', 0.5, -0.1, { mood: 'surprise', does: 'surprise' })]),
    },
    {
      text: 'El Traganombres frenó en seco, como si le hubieran lanzado una piedra enorme. Porque hay un secreto que él conocía mejor que nadie: un nombre dicho por muchas [voces|voices] que lo quieren pesa demasiado para tragárselo.',
      scene: valley([on('fox', -0.52, 0.42, { mood: 'happy' }), on('a', -0.2, 0.56, { look: 'right', does: 'cheer', mood: 'happy' }), on('b', -0.49, 0.88, { look: 'right', does: 'cheer', mood: 'happy' }), on('c', -0.82, 0.62, { look: 'right', does: 'cheer', mood: 'happy' }), on('papa', -0.2, 0.08, { look: 'right', does: 'cheer', mood: 'happy' }), on('mama', -0.56, -0.02, { look: 'right', does: 'cheer', mood: 'happy' }), on('bro', -0.88, 0.14, { look: 'right', does: 'cheer', mood: 'happy' }), on('swallower', 0.56, -0.3, { size: 0.9, mood: 'surprise' })]),
    },
    {
      text: 'Volvieron a gritarlo, y con cada voz el [monstruo|monster] se hacía más chico, hasta que se quedó en un rincón, llorando sin ruido.\n{b}, que sentía lo que otros no veían, se acercó despacio.',
      scene: valley([on('b', 0.18, 0.5, { look: 'right', does: 'give', mood: 'sad' }), on('swallower', 0.68, 0.08, { size: 0.56, mood: 'sad', does: 'sad' }), on('a', -0.18, 0.66, { look: 'right' }), on('fox', -0.52, 0.56, { look: 'right' }), on('c', -0.86, 0.62, { look: 'right' }), on('papa', -0.2, 0.12, { look: 'right' }), on('mama', -0.56, 0.06, { look: 'right', mood: 'sad' }), on('bro', -0.88, 0.14, { look: 'right' })]),
    },
    {
      text: '—¿Por qué te los comes?\n—Todos tienen —dijo una voz como un [eco|echo] vacío—. Hasta el zorro tiene dos. Un nombre no te lo puedes poner solo. Alguien te lo tiene que dar. A mí nadie me dio ninguno.',
      scene: valley([on('b', 0.22, 0.52, { look: 'right', mood: 'sad' }), on('swallower', 0.66, 0.12, { size: 0.6, look: 'left', mood: 'sad', does: 'talk' }), on('a', -0.18, 0.66, { look: 'right', mood: 'sad' }), on('fox', -0.52, 0.56, { look: 'right', mood: 'sad' }), on('c', -0.86, 0.62, { look: 'right', mood: 'sad' }), on('papa', -0.2, 0.12, { look: 'right' }), on('mama', -0.56, 0.06, { look: 'right', mood: 'sad' }), on('bro', -0.88, 0.14, { look: 'right', does: 'think' })]),
    },
    // ── 6. Un nombre para Eco ──
    {
      text: 'Se hizo un silencio largo. Y entonces habló el que menos había hablado en todo el viaje.\n{bro} dio un paso al frente, se aclaró la [garganta|throat] y dijo:\n—Yo te doy uno. Te llamas Eco. Porque guardaste todas esas voces… y ahora las vas a devolver.',
      scene: valley([on('bro', 0.2, 0.5, { look: 'right', does: 'talk', mood: 'happy' }), on('swallower', 0.66, 0.12, { size: 0.64, look: 'left', mood: 'surprise' }), on('b', -0.14, 0.72, { look: 'right', mood: 'happy' }), on('a', -0.44, 0.72, { look: 'right', mood: 'surprise' }), on('c', -0.76, 0.66, { look: 'right', mood: 'happy' }), on('fox', -0.9, 0.2, { look: 'right' }), on('papa', -0.2, 0.18, { look: 'right', mood: 'happy' }), on('mama', -0.56, 0.14, { look: 'right', mood: 'happy' })]),
    },
    {
      text: 'Para que un nombre pese, hay que repetirlo. Y la familia entera lo repitió, uno por uno: *Eco. Eco. Eco. Eco. Eco. Eco.* Con cada voz, el gris se fue volviendo [plata|silver].',
      scene: valley([on('bro', 0.1, 0.56, { look: 'right', does: 'cheer', mood: 'happy' }), on('echo', 0.6, 0.1, { mood: 'surprise', does: 'surprise' }), on('b', -0.2, 0.74, { look: 'right', does: 'cheer' }), on('a', -0.5, 0.74, { look: 'right', does: 'cheer' }), on('c', -0.8, 0.66, { look: 'right', does: 'cheer' }), on('fox', -0.9, 0.2, { look: 'right', does: 'cheer' }), on('papa', -0.24, 0.16, { look: 'right', does: 'cheer' }), on('mama', -0.58, 0.12, { look: 'right', does: 'cheer' })], [], 'sparkles'),
    },
    {
      text: 'Eco abrió la boca, y todos los nombres robados salieron volando como [pájaros|birds] de luz, cada uno directo de regreso a su dueño. La [cola|tail] de {fox} volvió a brillar entera, más que nunca.',
      scene: awake([on('echo', 0.02, -0.24, { y: 0.72, size: 1.15, does: 'talk', mood: 'happy' }), on('fox', 0.0, 0.7, { does: 'cheer', mood: 'happy' }), on('a', -0.36, 0.68, { does: 'cheer', mood: 'happy' }), on('b', -0.7, 0.62, { does: 'cheer', mood: 'happy' }), on('c', 0.38, 0.68, { does: 'cheer', mood: 'happy' }), on('bro', 0.76, 0.56, { does: 'cheer', mood: 'happy' }), on('papa', -0.62, 0.1, { does: 'cheer', mood: 'happy' }), on('mama', 0.6, 0.1, { does: 'cheer', mood: 'happy' })], [it('name_bird', -0.7, -0.4, { y: 1.75, color: '#FFE08A' }), it('name_bird', -0.36, -0.5, { y: 1.98, color: '#A9E4FF' }), it('name_bird', 0.74, -0.4, { y: 1.9, color: '#FFB8E0' })]),
    },
    {
      text: 'Desde ese día, Eco es el Pregonero de Lunaria: recorre el mundo de punta a punta diciendo los [nombres|names] de todos en voz alta, para que nadie, nunca jamás, vuelva a ser olvidado.',
      scene: place('lunaria', [], { fx: 'fireflies' })([on('echo', 0.02, 0.26, { does: 'talk', mood: 'happy' }), on('weaver', -0.62, 0.12, { look: 'right', does: 'wave', mood: 'happy' }), on('collector', 0.7, -0.35, { look: 'left', does: 'wave', mood: 'happy' })], [it('big_firefly', -0.36, 0.74, { with: { lit: true } }), it('big_firefly', -0.88, 0.6, { y: 0.7, size: 0.8, with: { lit: true } }), it('name_bird', -0.25, -0.4, { y: 1.8, color: '#FFE08A' })]),
    },
    {
      text: 'La luna los devolvió al desván con su rayo de plata, justo a tiempo: la [cena|dinner] seguía tibia, porque en Lunaria caben aventuras enteras entre la sopa y el postre. Y al pasar frente al espejo, los seis se detuvieron de golpe.',
      scene: atNight([on('a', -0.36, 0.56, { from: 'above', mood: 'happy' }), on('b', -0.04, 0.62, { from: 'above', mood: 'happy' }), on('c', 0.28, 0.6, { from: 'above', mood: 'happy' }), on('papa', -0.46, 0.1, { from: 'above', mood: 'happy' }), on('mama', 0.5, 0.1, { from: 'above', mood: 'happy' }), on('bro', 0.66, 0.6, { from: 'above', mood: 'happy' })], [it('moon_ray', 0.02, 0.2), it('moon_mirror', 0.04, -0.6, { size: 0.9, with: { moons: 3 } })], 'sparkles'),
    },
    {
      text: 'En el marco de plata ya no había tres lunas. Había [seis|six], talladas en ronda alrededor del cristal —dos gemelas, una prima, un hermano, un papá y una mamá—, girando juntas como una pequeña [constelación|constellation] de familia.',
      scene: atNight([on('a', -0.52, 0.18, { look: 'right', does: 'surprise', mood: 'happy' }), on('b', 0.58, 0.18, { look: 'left', does: 'surprise', mood: 'happy' }), on('c', -0.82, 0.3, { look: 'right', does: 'surprise', mood: 'happy' }), on('mama', -0.52, 0.7, { look: 'right', mood: 'happy' }), on('papa', 0.54, 0.7, { look: 'left', mood: 'happy' }), on('bro', 0.88, 0.34, { look: 'left', mood: 'surprise' })], [it('moon_mirror', 0.04, -0.34, { with: { moons: 6 } })], 'sparkles'),
    },
    {
      text: 'Y a veces, muy de noche, cuando alguno de ellos no puede dormir, se alcanza a oír lejísimos una [voz|voice] que pasa diciendo nombres:\n*{a}… {b}… {c}… {bro}… {pa}… {ma}… {fox}…*\nY entonces sí, todo el mundo duerme tranquilo.',
      scene: place('town', [], { time: 'night' })([on('echo', 0.1, -0.1, { y: 1.15, does: 'talk', mood: 'happy' })], [it('name_bird', -0.56, 0.0, { y: 1.5, color: '#FFE08A' }), it('name_bird', 0.68, 0.0, { y: 1.9, color: '#A9E4FF' }), it('name_bird', -0.3, 0.4, { y: 0.7, color: '#FFB8E0' })], 'stars'),
    },
  ],
  quiz: [
    { ask: '¿Con qué chocó el zorro cuando llegó patinando?', right: 'Con la pata de la mesa', wrong: ['Con la puerta del desván', 'Con una maceta'], page: 3 },
    { ask: '¿Qué hace el Traganombres?', right: 'Se traga los nombres', wrong: ['Rompe los espejos', 'Apaga las estrellas'], page: 6 },
    { ask: '¿Qué guarda ahora el Coleccionista en sus frascos?', right: 'Nombres', wrong: ['Estrellas', 'Luciérnagas'], page: 15 },
    { ask: '¿Qué les enseña {papa}, porque no puede protegerlos de todo?', right: 'A ser valientes', wrong: ['A correr muy rápido', 'A quedarse en casa'], page: 17 },
    { ask: '¿Quién les enseñó a las gemelas su mitad de la canción?', right: '{Mama}', wrong: ['El zorro', 'La Tejedora'], page: 23 },
    { ask: '¿Qué hizo la familia para detener al Traganombres?', right: 'Gritar juntos el nombre del zorro', wrong: ['Esconderse detrás de una piedra', 'Apagar todas las luces'], page: 28 },
    { ask: '¿Por qué se comía los nombres?', right: 'Porque nadie le dio uno a él', wrong: ['Porque sabían a miel', 'Porque se lo pidió el bosque'], page: 31 },
    { ask: '¿Qué nombre le dio {bro}?', right: 'Eco', wrong: ['Sombra', 'Niebla'], page: 32 },
    { ask: '¿Cuántas lunas hay ahora en el marco del espejo?', right: 'Seis', wrong: ['Tres', 'Diez'], page: 37 },
  ],
};
