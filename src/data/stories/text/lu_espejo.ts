import { it, on, place } from '../stage';
import { COLLECTOR, FAI } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 1: the mirror in the attic and the giant who kept the stars. Written by a family for their girls; {a}, {b}… are filled in from their save. */
const village = place('town', [it('tree', -0.66, -0.12, { size: 0.8 }), it('tulips', 0.86, 0.5)]);
const attic = place('attic', [it('trunk', -0.78, -0.3, { turn: 14 }), it('hat_boxes', 0.78, -0.35)], { fx: 'dust' });
const atNight = place('attic', [it('trunk', -0.78, -0.3, { turn: 14 }), it('hat_boxes', 0.78, -0.35)], { time: 'night' });
const lunaria = place('lunaria', [it('lunaria_sign', 0.76, -0.25)], { fx: 'fireflies' });
const dark = place('lunaria', [it('lunaria_sign', 0.76, -0.25)], { time: 'sunset' });
const forest = place('whispers', [], { fx: 'mist' });
const bridge = place('mist');
const tower = place('tower', [it('work_table', 0.12, 0)]);
const free = place('tower', [it('work_table', 0.12, 0)], { time: 'night' });

export const lu_espejo: StoryBody = {
  id: 'lu_espejo',
  theatre: true,
  cast: { fai: FAI, collector: COLLECTOR },
  chapters: [
    { from: 1, title: 'El desván de la abuela' },
    { from: 7, title: 'Un cielo violeta' },
    { from: 11, title: 'El bosque y el puente' },
    { from: 16, title: 'La torre del Coleccionista' },
    { from: 23, title: 'Polvo de estrella' },
  ],
  pages: [
    // ── 1. El desván de la abuela ──
    {
      text: 'En el pueblo de Valle Escondido vivían dos [gemelas|twins] idénticas: {a} y {b}. Tan idénticas eran que ni su propia madre podía distinguirlas cuando dormían.',
      scene: village([on('a', -0.22, 0.25, { does: 'wave' }), on('b', 0.24, 0.25, { does: 'wave' })]),
    },
    {
      text: 'Pero despiertas, nadie las confundía jamás: {a} trepaba a los [árboles|trees] más altos y hablaba con la velocidad de un colibrí; {b} coleccionaba palabras bonitas en una libreta y podía pasar una hora entera mirando cómo la [lluvia|rain] dibujaba caminos en la ventana.',
      scene: village([on('a', -0.66, -0.06, { y: 1.5, does: 'talk', mood: 'happy' }), on('b', 0.42, 0.3, { does: 'sit' })], [it('notebook', 0.1, 0.62, { turn: -12 })], 'rain'),
    },
    {
      text: 'Compartían, eso sí, algo que nadie más entendía. No necesitaban hablar para saber lo que pensaba la otra. Si a {a} le dolía la [rodilla|knee], {b} se la frotaba sin darse cuenta.',
      scene: village([on('a', -0.2, 0.3, { does: 'sit', mood: 'sad', look: 'right' }), on('b', 0.26, 0.24, { does: 'push', look: 'left' })]),
    },
    {
      text: 'Si {b} tenía una [idea|idea], {a} la decía en voz alta antes de que su hermana abriera la boca.',
      scene: village([on('a', -0.26, 0.28, { does: 'talk', mood: 'happy' }), on('b', 0.34, 0.24, { does: 'think', mood: 'surprise' })], [it('star', 0.36, 0.1, { y: 1.22, size: 0.75 })], 'sparkles'),
    },
    {
      text: 'Todo comenzó el verano en que la abuela les pidió ordenar el [desván|attic].\nEntre baúles polvorientos y sombreros de otro siglo, encontraron un [espejo|mirror] cubierto con una sábana blanca. El marco era de plata vieja, con dos lunas talladas que se miraban frente a frente.',
      scene: attic([on('a', -0.38, 0.42, { does: 'surprise', look: 'right' }), on('b', 0.42, 0.42, { does: 'think', look: 'left' }), on('abuela', -0.82, 0.3, { look: 'right', does: 'nod' })], [it('moon_mirror', 0.02, -0.3, { with: { cloth: true } })]),
    },
    {
      text: '{a} lo tocó primero: nada. {b} lo intentó después: nada. Pero cuando las dos apoyaron la mano al mismo tiempo, una en cada luna, el cristal onduló como el [agua|water] de un estanque.\n—¿Estás pensando lo que yo estoy pensando? —preguntó {a}.\n—Siempre —respondió {b}.\nY cruzaron.',
      scene: attic([on('a', -0.4, 0.05, { look: 'right', does: 'push' }), on('b', 0.44, 0.05, { look: 'left', does: 'push' })], [it('moon_mirror', 0.02, -0.3, { with: { ripple: true, cloth: 'floor' } })], 'sparkles'),
    },
    // ── 2. Un cielo violeta ──
    {
      text: 'Del otro lado no había desván. Había un cielo violeta con una luna enorme que no se ponía jamás, ríos que fluían hacia arriba y [luciérnagas|fireflies] del tamaño de manzanas. Un [letrero|sign] de madera torcida decía: *Bienvenidas a Lunaria*.',
      scene: lunaria([on('a', -0.5, 0.3, { from: 'left', does: 'surprise' }), on('b', -0.1, 0.42, { from: 'left', does: 'surprise' })], [it('big_firefly', 0.36, 0.3, { y: 0.55, with: { lit: true } }), it('big_firefly', -0.74, -0.2, { y: 0.9, size: 0.8, with: { lit: true } })]),
    },
    {
      text: 'Pero algo andaba mal. Mientras caminaban, una [estrella|star] se apagó sobre sus cabezas. Luego otra. Y otra más, como velas sopladas por un viento invisible.\n—Se las lleva el Coleccionista de Luces —dijo una voz.',
      scene: dark([on('a', -0.42, 0.34, { does: 'surprise', look: 'right' }), on('b', 0.04, 0.4, { mood: 'sad' })], [it('big_firefly', 0.4, 0.5, { with: { lit: false } })]),
    },
    {
      text: 'Era un [zorro|fox] hecho de cristal, transparente como el hielo, que se presentó como Fai. —Vive en la [torre|tower] del acantilado. Atrapa las estrellas en frascos porque cree que así nunca estará solo. No entiende que un cielo sin estrellas nos deja solos a todos.',
      scene: dark([on('a', -0.54, 0.34, { look: 'right', does: 'think' }), on('b', -0.12, 0.44, { look: 'right', mood: 'surprise' }), on('fai', 0.42, 0.3, { from: 'right', does: 'talk', look: 'left' })]),
    },
    {
      text: '—Pues vamos a hablar con él —dijo {a}, que ya estaba [caminando|walking].\n—Pues vamos a *pensar* cómo hablar con él —dijo {b}, alcanzándola.',
      scene: dark([on('a', 0.66, 0.42, { look: 'right', does: 'hop' }), on('b', 0.0, 0.34, { does: 'think' }), on('fai', -0.56, 0.28, { look: 'right' })]),
    },
    // ── 3. El bosque y el puente ──
    {
      text: 'El camino a la torre cruzaba primero el [Bosque|forest] de los Susurros, donde los árboles repiten en voz baja los miedos de quien pasa.',
      scene: forest([on('a', 0.06, 0.4, { from: 'left', look: 'right' }), on('b', -0.4, 0.3, { from: 'left', look: 'right' }), on('fai', 0.52, 0.16, { from: 'left' })]),
    },
    {
      text: '{a}, que nunca le temía a nada, escuchó su propio [miedo|fear] por primera vez: *¿y si un día {b} y yo dejamos de entendernos?* Le temblaron las piernas.',
      scene: forest([on('a', 0.06, 0.46, { does: 'sad', mood: 'sad' }), on('b', -0.62, 0.24, { look: 'right', mood: 'surprise' }), on('fai', 0.62, 0.1, { look: 'left', mood: 'sad' })]),
    },
    {
      text: 'Fue {b} quien la tomó de la [mano|hand] y le susurró más fuerte que todos los árboles juntos: —Eso no va a pasar ni en mil años. —Y el bosque se quedó callado.',
      scene: forest([on('a', 0.2, 0.44, { look: 'left', mood: 'happy' }), on('b', -0.2, 0.44, { look: 'right', does: 'talk' }), on('fai', 0.66, 0.1, { does: 'nod', look: 'left' })], [], 'hearts'),
    },
    {
      text: 'Después venía el [Puente|bridge] de [Niebla|mist], que solo sostiene a quienes caminan exactamente al mismo paso. Un pie fuera de ritmo y la niebla se abre.',
      scene: bridge([on('a', -0.88, -0.05, { look: 'right' }), on('b', -0.62, 0.42, { look: 'right', does: 'think' }), on('fai', -0.2, 0.1, { look: 'left', does: 'nod' })], [], 'mist'),
    },
    {
      text: 'Las gemelas se miraron, respiraron juntas y avanzaron: un, dos, un, dos, como un solo [corazón|heart] con cuatro pies. Fai cruzó montado en los hombros de {a}, con los ojos cerrados.',
      scene: bridge([on('a', -0.14, 0.06, { look: 'right', does: 'hop' }), on('b', 0.26, 0.2, { look: 'right', does: 'hop' }), on('fai', -0.14, 0.02, { y: 0.84, size: 0.74, does: 'sit', mood: 'sleepy' })], [], 'mist'),
    },
    // ── 4. La torre del Coleccionista ──
    {
      text: 'La torre del Coleccionista brillaba desde lejos, y al entrar entendieron por qué: miles y miles de [frascos|jars] llenos de [estrellas|stars] cubrían las paredes del suelo al techo.',
      scene: tower([on('a', -0.62, 0.44, { from: 'left', does: 'surprise' }), on('b', -0.24, 0.56, { from: 'left', does: 'surprise' }), on('fai', -0.92, 0.04, { from: 'left', size: 0.9 })], [it('jar', 0.56, 0.5, { with: { full: 'star' } }), it('jar', 0.82, 0.34, { size: 0.85, with: { full: 'star' } })]),
    },
    {
      text: 'En el centro, encorvado sobre una mesa, había un [gigante|giant] de barba gris que envolvía con cuidado su estrella más reciente.\nNo parecía malvado. Parecía [triste|sad].',
      scene: tower([on('a', -0.66, 0.5, { look: 'right' }), on('b', -0.4, 0.72, { look: 'right', mood: 'surprise' }), on('fai', -0.86, 0.1, { size: 0.9, look: 'right' }), on('collector', 0.2, -0.38, { mood: 'sad', does: 'sad' })], [it('jar', 0.2, 0.0, { y: 0.56, size: 0.8, with: { full: 'star', open: true } }), it('jar', 0.72, 0.46, { with: { full: 'star' } })]),
    },
    {
      text: '—Vienen a quitármelas —dijo sin voltear—. Todos quieren quitarme mis [luces|lights]. Son lo único que me acompaña.\n{a} apretó los puños, lista para discutir. Pero {b} sintió lo que {a} no veía: aquel gigante nunca había tenido con quién compartir el cielo.',
      scene: tower([on('a', -0.36, 0.42, { look: 'right', mood: 'angry', does: 'push' }), on('b', -0.72, 0.52, { does: 'think', mood: 'sad' }), on('fai', -0.86, 0.02, { size: 0.9, look: 'right' }), on('collector', 0.24, -0.38, { look: 'right', mood: 'sad', does: 'talk' })], [it('jar', 0.2, 0.0, { y: 0.56, size: 0.8, with: { full: 'star' } }), it('jar', 0.72, 0.46, { with: { full: 'star' } })]),
    },
    {
      text: 'Le hizo una seña a su hermana, y {a} —que entendía a {b} sin palabras— entendió.\nEntonces hicieron lo único que sabían hacer perfectamente juntas.\nCantaron la [canción de cuna|lullaby] que su madre les cantaba de pequeñas.',
      scene: tower([on('a', -0.22, 0.6, { look: 'left', does: 'nod' }), on('b', -0.62, 0.6, { look: 'right', does: 'give' }), on('fai', -0.86, 0.06, { size: 0.9 }), on('collector', 0.24, -0.38, { look: 'right', mood: 'sad' })], [it('jar', 0.2, 0.0, { y: 0.56, size: 0.8, with: { full: 'star' } }), it('jar', 0.72, 0.46, { with: { full: 'star' } })]),
    },
    {
      text: 'Era una [canción|song] extraña: {a} solo se sabía la primera mitad de la melodía y {b} solo la segunda, de modo que la canción únicamente existía completa cuando las dos la cantaban.',
      scene: tower([on('a', -0.24, 0.62, { does: 'talk', mood: 'happy' }), on('b', -0.66, 0.62, { does: 'talk', mood: 'happy' }), on('fai', -0.86, 0.06, { size: 0.9, look: 'right' }), on('collector', 0.24, -0.38, { mood: 'surprise', does: 'think' })], [it('jar', 0.2, 0.0, { y: 0.56, size: 0.8, with: { full: 'star' } }), it('jar', 0.72, 0.46, { with: { full: 'star' } })], 'notes'),
    },
    {
      text: 'Una voz recogía a la otra, la trenzaba, la devolvía. La torre entera se llenó de esa [música|music] que ninguna de las dos podía hacer sola.',
      scene: tower([on('a', -0.2, 0.58, { does: 'dance', mood: 'happy' }), on('b', -0.62, 0.58, { does: 'dance', mood: 'happy' }), on('fai', 0.7, 0.62, { does: 'dance', mood: 'happy' }), on('collector', 0.24, -0.38, { mood: 'surprise', look: 'left' })], [it('jar', 0.2, 0.0, { y: 0.56, size: 0.8, with: { full: 'star' } })], 'notes'),
    },
    {
      text: 'El gigante dejó el frasco sobre la mesa. Dos [lágrimas|tears] enormes le rodaron por la [barba|beard].\n—Eso —murmuró— es lo que yo quería guardar en los frascos. Y no cabe en ningún frasco.',
      scene: tower([on('a', -0.3, 0.6, { look: 'right' }), on('b', -0.68, 0.6, { look: 'right', mood: 'happy' }), on('fai', 0.74, 0.56, { look: 'left' }), on('collector', 0.24, -0.38, { mood: 'sad', does: 'talk', look: 'left' })], [it('jar', 0.02, 0.0, { y: 0.56, size: 0.8, with: { full: 'star' } })]),
    },
    // ── 5. Polvo de estrella ──
    {
      text: 'Uno por uno, abrió los tapones. Las estrellas salieron volando como abejas doradas, subieron por la [ventana|window] y se acomodaron de nuevo en el [cielo|sky] de Lunaria, que se encendió completo por primera vez en años.',
      scene: free([on('a', -0.34, 0.6, { does: 'cheer', mood: 'happy' }), on('b', -0.72, 0.56, { does: 'surprise', mood: 'happy' }), on('fai', 0.74, 0.56, { does: 'cheer', mood: 'happy' }), on('collector', 0.22, -0.38, { does: 'cheer', mood: 'happy' })], [it('jar', 0.05, 0.0, { y: 0.56, size: 0.8, with: { full: 'empty', open: true } }), it('jar', 0.44, 0.62, { size: 0.8, with: { full: 'empty', open: true } })], 'lights'),
    },
    {
      text: 'Fai, el zorro de cristal, se enroscó a los pies del gigante:\n—Yo me quedo contigo —dijo—. Las estrellas se ven mejor [acompañado|together].',
      scene: free([on('a', -0.46, 0.5, { look: 'right', mood: 'happy' }), on('b', -0.8, 0.5, { look: 'right', does: 'wave' }), on('collector', 0.22, -0.38, { mood: 'happy', does: 'nod' }), on('fai', 0.16, 0.62, { does: 'sit', mood: 'happy' })], [it('jar', 0.72, 0.44, { with: { full: 'empty', open: true } })], 'hearts'),
    },
    {
      text: 'La luna, agradecida, envolvió a las gemelas en un [rayo|moonbeam] de plata y las depositó de vuelta en el desván de la abuela, justo donde la sábana blanca yacía en el suelo.',
      scene: atNight([on('a', -0.22, 0.24, { from: 'above', y: 0.16, mood: 'happy' }), on('b', 0.24, 0.24, { from: 'above', y: 0.16, mood: 'happy' })], [it('moon_ray', 0, 0.14), it('moon_mirror', 0.02, -0.52, { with: { cloth: 'floor' } })], 'sparkles'),
    },
    {
      text: '—¿Lo soñamos? —preguntó {a}.\n{b} metió la mano en su bolsillo y sacó un pedacito de luz que latía como un corazón diminuto: [polvo de estrella|stardust].\nNo lo habían soñado.',
      scene: atNight([on('a', -0.34, 0.34, { look: 'right', does: 'surprise' }), on('b', 0.38, 0.34, { look: 'left', does: 'give', mood: 'happy' })], [it('star_dust', 0.04, 0.5, { y: 0.5 }), it('moon_mirror', 0.02, -0.4, { with: { cloth: 'floor' } })]),
    },
    {
      text: 'Desde esa noche, el espejo sigue en el desván, quieto y ordinario para cualquiera que lo toque. Pero cuando {a} y {b} apoyan la mano al mismo tiempo, una en cada [luna de plata|silver moon], el cristal ondula como el agua…\n…y Lunaria espera.',
      scene: atNight([on('a', -0.4, 0.05, { look: 'right', does: 'push', mood: 'happy' }), on('b', 0.44, 0.05, { look: 'left', does: 'push', mood: 'happy' })], [it('moon_mirror', 0.02, -0.3, { with: { ripple: true, cloth: 'floor' } })], 'sparkles'),
    },
  ],
  quiz: [
    { ask: '¿Qué estaba cubierto con una sábana blanca?', right: 'Un espejo de plata', wrong: ['Un piano viejo', 'Un baúl con llave'], page: 5 },
    { ask: '¿Por qué el Coleccionista guarda las estrellas en frascos?', right: 'Para no estar solo', wrong: ['Para venderlas', 'Porque le molesta la luz'], page: 9 },
    { ask: '¿Qué hacen los árboles del Bosque de los Susurros?', right: 'Repiten los miedos de quien pasa', wrong: ['Cuentan chistes', 'Cantan canciones de cuna'], page: 11 },
    { ask: '¿Cuándo está completa la canción de cuna?', right: 'Cuando las dos la cantan', wrong: ['Cuando la canta el gigante', 'Cuando sale la luna'], page: 20 },
    { ask: '¿Quién se quedó a acompañar al gigante?', right: 'Fai, el zorro de cristal', wrong: ['{b}', 'Una estrella fugaz'], page: 24 },
  ],
};
