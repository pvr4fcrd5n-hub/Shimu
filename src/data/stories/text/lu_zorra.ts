import { it, on, place } from '../stage';
import { ALBA, ALBA_GRAY, ECHO, FAI } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 4: the grandmother and the friend who waited fifty years. Written by a family for their girls; {a}, {bro}, {fox}… are filled in from their save. */
const dinner = place('dining', [it('dinner_table', 0, -0.05, { with: { meal: 'soup' } })], { time: 'night' });
const cocoa = place('dining', [it('dinner_table', 0, -0.05, { with: { meal: 'choco' } })], { time: 'night' });
const attic = place('attic', [it('trunk', -0.86, -0.42, { turn: 14 }), it('hat_boxes', 0.88, -0.42)], { time: 'night' });
const forest = place('whispers', [], { time: 'night', fx: 'mist' });
const bridge = place('mist', [], { time: 'night', fx: 'mist' });
const lookout = place('lookout', [], { time: 'night' });
const dawn = place('lookout', [], { time: 'sunset' });

export const lu_zorra: StoryBody = {
  id: 'lu_zorra',
  theatre: true,
  cast: { fox: FAI, alba_gray: ALBA_GRAY, alba: ALBA, echo: ECHO },
  chapters: [
    { from: 1, title: 'Los jueves' },
    { from: 7, title: 'El secreto de la abuela' },
    { from: 15, title: 'La séptima luna' },
    { from: 19, title: 'A paso de abuela' },
    { from: 24, title: 'Buenas noches, Alba' },
    { from: 33, title: 'Dos huellitas' },
  ],
  pages: [
    // ── 1. Los jueves ──
    {
      text: 'Después de la aventura del Traganombres, los [jueves|Thursdays] cambiaron para siempre: los jueves, {fox} cenaba con la familia.',
      scene: dinner([on('a', -0.44, -0.46, { does: 'eat' }), on('b', -0.15, -0.46, { does: 'eat' }), on('bro', 0.15, -0.46, { does: 'eat' }), on('fox', 0.44, -0.46, { does: 'eat', mood: 'happy' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'happy' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'happy' }), on('c', 0.6, 0.6, { look: 'left' })]),
    },
    {
      text: 'Cruzaba el espejo al caer la tarde, bajaba las [escaleras|stairs] patinando —siempre chocaba con la misma pata de la [mesa|table]— y ocupaba su silla, que ya era suya, junto a {bro}.',
      scene: dinner([on('fox', -0.5, 0.5, { look: 'right', does: 'surprise', mood: 'happy' }), on('a', -0.44, -0.46, { does: 'cheer' }), on('b', -0.15, -0.46, { does: 'cheer' }), on('bro', 0.15, -0.46, { does: 'wave' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'happy' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'happy' }), on('c', 0.6, 0.6, { look: 'left', mood: 'happy' })]),
    },
    {
      text: 'Fue en uno de esos jueves cuando {c}, que se daba cuenta de las [cosas|things] que nadie más veía, contó lo que había descubierto.',
      scene: dinner([on('c', 0.24, 0.62, { does: 'think' }), on('a', -0.44, -0.46), on('b', -0.15, -0.46), on('bro', 0.15, -0.46), on('fox', 0.44, -0.46, { does: 'eat' }), on('papa', -0.82, -0.1, { look: 'right' }), on('mama', 0.86, -0.1, { look: 'left' })]),
    },
    {
      text: '—La abuela le habla a la [puerta|door] del desván —dijo bajito—. Todas las [noches|nights], antes de dormir, se detiene al pie de la escalera y dice: *"Buenas noches, Alba."* Todas las noches. Desde siempre, creo.',
      scene: dinner([on('c', 0.06, 0.62, { does: 'talk' }), on('a', -0.44, -0.46, { mood: 'surprise' }), on('b', -0.15, -0.46, { mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('fox', 0.44, -0.46, { does: 'eat' }), on('papa', -0.82, -0.1, { look: 'right', does: 'think' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: '{fox} dejó de masticar. Las [orejas|ears] de cristal se le pararon como antenas.\n—¿Alba? —susurró—. ¿Dijiste… *Alba*?',
      scene: dinner([on('fox', 0.44, -0.46, { y: 0.14, does: 'surprise', mood: 'surprise' }), on('c', 0.06, 0.62, { look: 'right', mood: 'surprise' }), on('a', -0.44, -0.46, { look: 'right', mood: 'surprise' }), on('b', -0.15, -0.46, { look: 'right', mood: 'surprise' }), on('bro', 0.15, -0.46, { look: 'right', mood: 'surprise' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'En ese momento entró la [abuela|grandmother] con la [olla|pot] del chocolate, vio siete pares de ojos mirándola fijamente, y suspiró como quien lleva cincuenta años esperando una pregunta.\n—Ay —dijo, sentándose despacio—. Ya era hora.',
      scene: cocoa([on('abuela', 0.46, 0.58, { from: 'right', does: 'sad', look: 'left' }), on('c', -0.3, 0.62, { look: 'right', mood: 'surprise' }), on('a', -0.44, -0.46, { mood: 'surprise' }), on('b', -0.15, -0.46, { mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('fox', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' })], [it('choco_pot', 0.14, 0.7, { size: 0.9 })]),
    },
    // ── 2. El secreto de la abuela ──
    {
      text: 'Y contó.\n—Antes de que tu mamá fuera la [niña|girl] del espejo —le dijo a {a} y a {b}—, la niña del espejo era yo. Yo lo encontré primero, hace muchísimos veranos, cuando esta casa era de *mi* abuela.',
      scene: cocoa([on('abuela', 0.16, 0.6, { does: 'talk' }), on('a', -0.18, 0.66, { look: 'right', does: 'sit' }), on('b', -0.5, 0.66, { look: 'right', does: 'sit' }), on('c', 0.52, 0.62, { look: 'left' }), on('bro', 0.15, -0.46), on('fox', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'Y del otro lado me esperaba una zorrita de cristal, la más brillante de todo Lunaria. Fuimos inseparables. Yo le puse su nombre: Alba, porque brillaba como el [amanecer|dawn].\n—¿¡TÚ SABÍAS!? —explotó {mama}—. ¡Todos estos años! ¿Y quién crees que… ¿por qué nunca me dijiste nada cuando yo cruzaba?',
      scene: cocoa([on('abuela', 0.16, 0.6, { look: 'right', mood: 'happy', does: 'talk' }), on('mama', 0.6, 0.5, { look: 'left', does: 'surprise', mood: 'surprise' }), on('a', -0.18, 0.66, { look: 'right', mood: 'surprise' }), on('b', -0.5, 0.66, { look: 'right', mood: 'surprise' }), on('c', 0.9, 0.1, { look: 'left', mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('fox', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.82, -0.1, { look: 'right', mood: 'surprise' })]),
    },
    {
      text: '—¿Y quién crees que dejaba la [sábana|sheet] bien puesta, m\'ija? —dijo la abuela—. ¿Quién crees que nunca dejó que vendieran ese espejo, ni que lo bajaran, ni que lo llevaran al [mercado|market]?',
      scene: cocoa([on('abuela', 0.16, 0.6, { look: 'right', does: 'talk', mood: 'happy' }), on('mama', 0.6, 0.5, { look: 'left', does: 'think' }), on('a', -0.18, 0.66, { look: 'right' }), on('b', -0.5, 0.66, { look: 'right' }), on('c', 0.9, 0.1, { look: 'left' }), on('bro', 0.15, -0.46), on('fox', 0.44, -0.46), on('papa', -0.82, -0.1, { look: 'right', does: 'nod' })]),
    },
    {
      text: 'Los espejos mágicos no se cuidan solos. —Bajó la voz—. Pero yo crecí. Y los grandes a veces creemos que ya no cabemos por las [puertas pequeñas|little doors]. Dejé de cruzar. La vida pasó. Y nunca volví.',
      scene: cocoa([on('abuela', 0.16, 0.6, { mood: 'sad', does: 'talk' }), on('mama', 0.6, 0.5, { look: 'left', mood: 'sad' }), on('a', -0.18, 0.66, { look: 'right', mood: 'sad' }), on('b', -0.5, 0.66, { look: 'right', mood: 'sad' }), on('c', 0.9, 0.1, { look: 'left', mood: 'sad' }), on('bro', 0.15, -0.46, { mood: 'sad' }), on('fox', 0.44, -0.46, { mood: 'sad' }), on('papa', -0.82, -0.1, { look: 'right' })]),
    },
    {
      text: 'Se miró las manos.\n—Nunca volví, pero nunca falté: cada noche de mi vida le he dicho buenas noches. Aunque sea a una puerta.\n{fox} se bajó de la [silla|chair] muy despacio.',
      scene: cocoa([on('abuela', 0.3, 0.6, { mood: 'sad', does: 'sad' }), on('fox', -0.1, 0.56, { look: 'right', mood: 'sad' }), on('a', -0.44, 0.66, { look: 'right', mood: 'sad' }), on('b', -0.76, 0.6, { look: 'right', mood: 'sad' }), on('mama', 0.66, 0.46, { look: 'left', mood: 'sad' }), on('c', 0.9, 0.0, { look: 'left', mood: 'sad' }), on('bro', 0.15, -0.46, { mood: 'sad' }), on('papa', -0.82, -0.1, { look: 'right' })]),
    },
    {
      text: '—En Lunaria hay una [leyenda|legend] —dijo—. La Zorra Gris del Mirador. Una zorra viejita que espera en la [colina|hill] más alta, mirando siempre hacia el mismo punto del horizonte. Nadie sabe a quién espera.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', does: 'sit', mood: 'sad' })]),
    },
    {
      text: 'Y nadie sabe su nombre: es el [único|only] nombre de todo Lunaria que Eco no dice nunca en sus rondas… porque no lo conoce. Ella jamás se lo dijo a nadie.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', does: 'sit', mood: 'sad' }), on('echo', -0.6, 0.34, { from: 'left', look: 'right', does: 'think' })], [it('name_bird', -0.75, -0.3, { y: 1.6, color: '#A9E4FF' })]),
    },
    {
      text: 'Dicen que un nombre que te dio tu familia solo se dice en familia.\nEl silencio en la [cocina|kitchen] se podía cortar con [cuchara|spoon].\n—Sigue ahí —dijo la abuela. No era pregunta.\n—Sigue ahí —dijo {fox}.',
      scene: cocoa([on('abuela', 0.26, 0.6, { look: 'left', mood: 'surprise' }), on('fox', -0.12, 0.6, { look: 'right', does: 'nod' }), on('a', -0.46, 0.66, { look: 'right', mood: 'surprise' }), on('b', -0.78, 0.6, { look: 'right', mood: 'surprise' }), on('mama', 0.62, 0.46, { look: 'left', mood: 'surprise' }), on('c', 0.9, 0.0, { look: 'left', mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('papa', -0.82, -0.1, { look: 'right' })]),
    },
    // ── 3. La séptima luna ──
    {
      text: 'La abuela se levantó de la mesa, se quitó el [delantal|apron] y lo dobló sobre la silla.\n—Pues qué esperamos.\n—¿No que estabas muy grande para cruzar espejos? —dijo {ma}, con una sonrisa que le temblaba.\n—Eso mismo dije yo —intervino {bro}—, y mírenme ahora.',
      scene: cocoa([on('abuela', 0.0, 0.62, { does: 'cheer', mood: 'happy' }), on('mama', 0.4, 0.52, { look: 'left', does: 'talk', mood: 'happy' }), on('bro', 0.74, 0.62, { look: 'left', does: 'talk', mood: 'happy' }), on('fox', -0.34, 0.6, { look: 'right', does: 'cheer' }), on('a', -0.62, 0.64, { look: 'right', does: 'cheer' }), on('b', -0.44, -0.46, { does: 'cheer' }), on('c', 0.44, -0.46, { mood: 'happy' }), on('papa', -0.82, -0.02, { look: 'right', mood: 'happy' })]),
    },
    {
      text: 'Subieron al desván en [fila|line], como siempre, pero esta vez la abuela iba adelante. Y pasó algo que no había pasado nunca: antes de que las gemelas tocaran las lunas del marco, el cristal onduló solito, ansioso, como un [perro|dog] que reconoce unos pasos en la puerta.',
      scene: attic([on('abuela', -0.42, 0.12, { look: 'right', does: 'surprise', mood: 'happy' }), on('fox', -0.76, 0.24, { look: 'right' }), on('a', 0.52, 0.08, { look: 'left', mood: 'surprise' }), on('b', 0.86, 0.16, { look: 'left', mood: 'surprise' }), on('papa', -0.88, 0.76, { look: 'right' }), on('c', -0.08, 0.76, { look: 'back', mood: 'surprise' }), on('bro', 0.3, 0.74, { look: 'left', mood: 'surprise' }), on('mama', 0.7, 0.72, { look: 'left', mood: 'surprise' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 6, ripple: true } })], 'sparkles'),
    },
    {
      text: 'El [espejo|mirror] la reconoció primero que a nadie. Y en el marco de plata, junto a las seis lunas de la familia, apareció una séptima: a medio tallar, incompleta, brillando bajito. Como una [promesa|promise].',
      scene: attic([on('abuela', -0.42, 0.12, { look: 'right', does: 'think', mood: 'happy' }), on('fox', -0.76, 0.24, { look: 'right', does: 'surprise' }), on('a', 0.52, 0.08, { look: 'left', does: 'surprise' }), on('b', 0.86, 0.16, { look: 'left', does: 'surprise' }), on('papa', -0.88, 0.76, { look: 'right', mood: 'happy' }), on('c', 0.0, 0.8, { look: 'back', does: 'surprise' }), on('bro', 0.44, 0.76, { look: 'left', mood: 'surprise' }), on('mama', 0.82, 0.72, { look: 'left', mood: 'happy' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 7, half: true, ripple: true } })], 'sparkles'),
    },
    {
      text: '—Todos de la mano —dijo {a}—. Las puertas mágicas se abren con magia…\n—…pero se cruzan con [manos|hands] —terminó la abuela—. Esa [regla|rule] la inventé yo.',
      scene: attic([on('abuela', -0.36, 0.3, { look: 'right', does: 'talk', mood: 'happy' }), on('a', 0.42, 0.3, { look: 'left', does: 'talk', mood: 'happy' }), on('b', 0.74, 0.44, { look: 'left', mood: 'happy' }), on('fox', -0.7, 0.44, { look: 'right', does: 'nod' }), on('papa', -0.62, -0.16, { look: 'right', mood: 'happy' }), on('mama', 0.6, -0.16, { look: 'left', mood: 'happy' }), on('c', 0.04, 0.72, { mood: 'happy' }), on('bro', 0.92, 0.02, { look: 'left', mood: 'happy' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 7, half: true, ripple: true } })], 'sparkles'),
    },
    // ── 4. A paso de abuela ──
    {
      text: 'Lunaria recibió a su primera niña con el cielo lleno de estrellas. Pero el camino al Mirador pasaba por los lugares de siempre, y el Bosque de los Susurros no respeta canas. Los [árboles|trees] fueron directo por ella:\n*Llegas [tarde|late]*, susurraron. *Te olvidó. La abandonaste.*',
      scene: forest([on('abuela', 0.04, 0.46, { from: 'left', look: 'right' }), on('a', -0.34, 0.66, { from: 'left', look: 'right', mood: 'sad' }), on('b', -0.66, 0.62, { from: 'left', look: 'right', mood: 'sad' }), on('c', -0.88, 0.2, { from: 'left', look: 'right', mood: 'sad' }), on('mama', -0.46, 0.18, { from: 'left', look: 'right', mood: 'sad' }), on('papa', 0.42, 0.12, { from: 'left', look: 'left' }), on('bro', 0.8, 0.2, { from: 'left', look: 'left' }), on('fox', 0.5, 0.68, { from: 'left', look: 'left', mood: 'sad' })]),
    },
    {
      text: 'La familia entera se tensó, lista para defenderla. No hizo falta. La abuela ni siquiera se detuvo:\n—Puede ser —dijo—. Pero más tarde llegaría [mañana|tomorrow].\nY el bosque, que no tiene respuesta para la gente que ya se perdonó, se quedó callado.',
      scene: forest([on('abuela', 0.36, 0.52, { look: 'right', does: 'talk', mood: 'happy' }), on('a', 0.0, 0.68, { look: 'right', does: 'cheer' }), on('b', -0.34, 0.66, { look: 'right', mood: 'happy' }), on('c', -0.66, 0.6, { look: 'right', mood: 'happy' }), on('mama', -0.06, 0.18, { look: 'right', mood: 'happy' }), on('papa', -0.46, 0.14, { look: 'right', mood: 'happy' }), on('bro', -0.86, 0.18, { look: 'right', does: 'nod' }), on('fox', 0.8, 0.4, { look: 'left', does: 'cheer' })], [], 'hearts'),
    },
    {
      text: 'En el [Puente|bridge] de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso, pasó algo nuevo: por primera vez, el puente no les pidió ir más rápido, sino más [despacio|slowly].',
      scene: bridge([on('abuela', -0.48, 0.32, { look: 'right', does: 'think' }), on('b', -0.84, 0.36, { look: 'right' }), on('a', -0.14, 0.32, { look: 'left' }), on('c', 0.18, 0.32, { look: 'left' }), on('papa', -0.68, -0.12, { look: 'right' }), on('mama', -0.32, -0.12, { look: 'right' }), on('bro', 0.04, -0.12, { look: 'left' }), on('fox', 0.4, -0.12, { look: 'left', does: 'nod' })]),
    },
    {
      text: 'La abuela caminaba a [paso|step] de abuela, y siete personas y un zorro ajustaron su ritmo al de ella.',
      scene: bridge([on('abuela', -0.22, 0.32, { look: 'right', mood: 'happy', does: 'nod' }), on('b', -0.56, 0.32, { look: 'right', does: 'nod' }), on('a', 0.12, 0.32, { look: 'right', does: 'nod' }), on('c', 0.44, 0.32, { look: 'right', does: 'nod' }), on('papa', -0.44, -0.12, { look: 'right', does: 'nod' }), on('mama', -0.06, -0.12, { look: 'right', does: 'nod' }), on('bro', 0.3, -0.12, { look: 'right', does: 'nod' }), on('fox', 0.66, -0.12, { look: 'right', does: 'nod' })]),
    },
    {
      text: '{Mama} cantó la canción de cuna más lento que nunca, como se canta a los [bebés|babies] cuando ya casi se duermen, y la [niebla|mist] se endureció como piedra bajo ese compás suavecito.',
      scene: bridge([on('abuela', 0.02, 0.32, { look: 'right', mood: 'happy' }), on('b', -0.32, 0.32, { look: 'right', mood: 'happy' }), on('a', 0.36, 0.32, { look: 'right', mood: 'happy' }), on('c', 0.7, 0.34, { look: 'right', mood: 'happy' }), on('papa', -0.2, -0.12, { look: 'right', mood: 'happy' }), on('mama', 0.18, -0.12, { does: 'talk', mood: 'happy' }), on('bro', 0.52, -0.12, { look: 'right', mood: 'happy' }), on('fox', 0.86, -0.12, { look: 'right', mood: 'happy' })], [], 'notes'),
    },
    // ── 5. Buenas noches, Alba ──
    {
      text: 'El Mirador era la colina más alta de Lunaria, y en la punta, recortada contra la [luna|moon] enorme, había una figura pequeña de [cristal|crystal] nublado, gris en las orillas —gris como se había puesto la cola de {fox} cuando le querían robar el nombre—, enroscada, mirando fijo hacia el horizonte.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', does: 'sit', mood: 'sad' }), on('abuela', -0.4, 0.28, { from: 'left', look: 'right', mood: 'surprise' }), on('a', -0.18, 0.74, { from: 'left', look: 'right', mood: 'surprise' }), on('b', -0.5, 0.74, { from: 'left', look: 'right', mood: 'surprise' }), on('mama', -0.74, 0.22, { from: 'left', look: 'right' }), on('fox', -0.82, 0.7, { from: 'left', look: 'right', mood: 'sad' })]),
    },
    {
      text: 'Justo hacia el punto exacto donde, del otro lado del mundo, estaba una puerta de desván.\n—No recibo visitas —dijo la [zorra|fox] sin voltear. Su voz sonaba a vidrio viejo—. Estoy esperando a alguien.\n—¿Desde cuándo? —preguntó {b}, con un hilito de voz.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', does: 'talk', mood: 'sad' }), on('b', -0.12, 0.6, { look: 'right', does: 'think' }), on('abuela', -0.42, 0.24, { look: 'right', mood: 'sad' }), on('a', -0.46, 0.76, { look: 'right' }), on('mama', -0.76, 0.2, { look: 'right' }), on('fox', -0.82, 0.7, { look: 'right', mood: 'sad' })]),
    },
    {
      text: '—Desde siempre. Va a volver. Me lo prometió… creo. Ya casi no recuerdo su [cara|face]. Ya casi no recuerdo nada. —La zorra suspiró—. Solo sé una cosa: alguien, en algún lugar, dice mi nombre todas las noches.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', does: 'sad', mood: 'sad' }), on('b', -0.12, 0.62, { look: 'right', mood: 'sad' }), on('abuela', -0.42, 0.24, { look: 'right', mood: 'sad' }), on('a', -0.46, 0.76, { look: 'right', mood: 'sad' }), on('mama', -0.76, 0.2, { look: 'right', mood: 'sad' }), on('fox', -0.82, 0.7, { look: 'right', mood: 'sad' })]),
    },
    {
      text: 'Lo siento llegar, bajito, como una [cobija|blanket]. Un nombre susurrado de lejos no alcanza para brillar… pero alcanza para no desaparecer. Por eso sigo aquí.\nLa abuela dio un paso al frente. Le temblaban las manos, pero la voz no:\n—Buenas noches, Alba.',
      scene: lookout([on('alba_gray', 0.16, -0.52, { y: 0.76, look: 'back', mood: 'sad' }), on('abuela', -0.12, 0.16, { look: 'right', does: 'talk', mood: 'sad' }), on('b', -0.4, 0.62, { look: 'right', mood: 'sad' }), on('a', -0.08, 0.76, { look: 'right', mood: 'sad' }), on('mama', -0.7, 0.2, { look: 'right', mood: 'sad' }), on('fox', -0.8, 0.7, { look: 'right', mood: 'sad' })]),
    },
    {
      text: 'La zorra se quedó inmóvil un segundo largo. Después volteó, despacito, y sus ojos nublados encontraron a la niña de hace cincuenta veranos escondida en la señora de ahora. La reconoció al instante. Los [corazones|hearts] no envejecen para eso.',
      scene: lookout([on('alba_gray', 0.34, -0.02, { look: 'left', does: 'surprise', mood: 'surprise' }), on('abuela', -0.1, 0.1, { look: 'right', mood: 'happy' }), on('b', -0.4, 0.62, { look: 'right', mood: 'surprise' }), on('a', -0.08, 0.76, { look: 'right', mood: 'surprise' }), on('mama', -0.7, 0.2, { look: 'right', mood: 'happy' }), on('fox', -0.8, 0.7, { look: 'right', mood: 'surprise' })], [], 'hearts'),
    },
    {
      text: '—Tú creciste —dijo Alba.\n—Tú brillas igual —mintió la abuela, [llorando|crying].\n—Todavía no —dijo {a}—. Pero eso tiene arreglo. ¡Todos juntos!',
      scene: lookout([on('alba_gray', 0.34, -0.02, { look: 'left', mood: 'happy' }), on('abuela', 0.0, 0.04, { look: 'right', does: 'give', mood: 'sad' }), on('a', 0.1, 0.72, { does: 'cheer', mood: 'happy' }), on('b', -0.26, 0.66, { look: 'right', mood: 'happy' }), on('mama', -0.64, 0.2, { look: 'right', mood: 'happy' }), on('fox', -0.72, 0.74, { look: 'right', mood: 'happy' })]),
    },
    {
      text: 'Y la familia entera lo dijo, uno por uno, como habían aprendido que se hace con los [nombres|names]: *Alba. Alba. Alba. Alba. Alba. Alba. Alba.*',
      scene: lookout([on('alba_gray', 0.34, -0.06, { mood: 'surprise', does: 'surprise' }), on('abuela', -0.02, 0.0, { does: 'talk', mood: 'happy' }), on('a', 0.18, 0.74, { look: 'back', does: 'cheer', mood: 'happy' }), on('b', -0.16, 0.74, { does: 'cheer', mood: 'happy' }), on('c', -0.5, 0.74, { from: 'left', does: 'cheer', mood: 'happy' }), on('mama', -0.4, 0.2, { does: 'cheer', mood: 'happy' }), on('papa', -0.78, 0.22, { from: 'left', does: 'cheer', mood: 'happy' }), on('bro', 0.8, 0.5, { from: 'right', does: 'cheer', mood: 'happy' }), on('fox', 0.5, 0.74, { does: 'cheer', mood: 'happy' })], [], 'lights'),
    },
    {
      text: 'Con cada voz, el gris retrocedía y el cristal se encendía, hasta que la zorrita volvió a brillar como el [amanecer|dawn] que le dio su nombre.\n{fox} se acercó tímido, con las orejas gachas.',
      scene: dawn([on('alba', 0.2, 0.0, { does: 'cheer', mood: 'happy' }), on('abuela', -0.18, 0.06, { look: 'right', does: 'surprise', mood: 'happy' }), on('fox', 0.6, 0.44, { look: 'left', does: 'think' }), on('a', -0.1, 0.74, { does: 'cheer', mood: 'happy' }), on('b', -0.44, 0.74, { does: 'cheer', mood: 'happy' }), on('mama', -0.62, 0.24, { look: 'right', mood: 'happy' })], [], 'lights'),
    },
    {
      text: '—Disculpe… señora Alba… cuando un zorro encuentra familia, estrena nombre. Eso me enseñaron de chiquito. ¿Usted…?\n—¿Y quién crees que inventó esa costumbre, muchachito? —dijo Alba, oliéndolo con cariño—. Ven acá. Tienes los mismos [bigotes|whiskers] de tu abuela.',
      scene: dawn([on('alba', 0.14, 0.24, { look: 'right', does: 'nod', mood: 'happy' }), on('fox', 0.52, 0.34, { look: 'left', mood: 'happy' }), on('abuela', -0.24, 0.1, { look: 'right', mood: 'happy' }), on('a', -0.14, 0.76, { look: 'right', mood: 'happy' }), on('b', -0.46, 0.7, { look: 'right', mood: 'happy' }), on('mama', -0.68, 0.24, { look: 'right', mood: 'happy' })], [], 'hearts'),
    },
    // ── 6. Dos huellitas ──
    {
      text: 'Esa noche, la mesa de la cocina puso dos sillas más. Las dos abuelas —la de la familia y la de {fox}— tomaron [chocolate caliente|hot chocolate] hasta tardísimo, contándose cincuenta años en una noche, y nadie las mandó a dormir porque a las abuelas no se les manda.',
      scene: cocoa([on('abuela', -0.2, -0.46, { look: 'right', does: 'talk', mood: 'happy' }), on('alba', 0.22, -0.46, { look: 'left', does: 'talk', mood: 'happy' }), on('fox', -0.5, 0.6, { does: 'sleep', mood: 'sleepy' })], [it('choco_pot', 0.5, 0.66, { size: 0.9 })], 'hearts'),
    },
    {
      text: 'Y cuando todos pasaron frente al espejo rumbo a la cama, se detuvieron de golpe, como ya era costumbre.\nLa séptima luna estaba completa. Y debajo de la ronda de lunas, recién talladas en la plata, había dos [huellitas|little paw prints] de zorro, una junto a la otra.',
      scene: attic([on('abuela', -0.36, 0.34, { look: 'right', does: 'surprise', mood: 'happy' }), on('alba', -0.68, 0.46, { look: 'right', mood: 'happy' }), on('papa', -0.66, -0.12, { look: 'right', mood: 'happy' }), on('mama', 0.58, -0.14, { look: 'left', mood: 'happy' }), on('a', 0.4, 0.36, { look: 'left', does: 'surprise', mood: 'happy' }), on('b', 0.7, 0.5, { look: 'left', does: 'surprise', mood: 'happy' }), on('bro', 0.92, 0.06, { look: 'left', mood: 'happy' }), on('c', 0.24, 0.8, { look: 'back', mood: 'happy' }), on('fox', -0.12, 0.8, { look: 'back', mood: 'happy' })], [it('moon_mirror', 0.04, -0.42, { with: { moons: 7, foxes: true } })], 'sparkles'),
    },
    {
      text: 'Muy de noche, la voz de Eco pasó haciendo su ronda por los dos [mundos|worlds]:\n*{a}… {b}… {c}… {bro}… {pa}… {ma}… la abuela… {fox}… y Alba.*',
      scene: place('town', [], { time: 'night' })([on('echo', -0.06, -0.1, { y: 1.15, does: 'talk', mood: 'happy' })], [it('name_bird', -0.66, 0.0, { y: 1.8, color: '#FFE08A' }), it('name_bird', 0.6, 0.0, { y: 1.5, color: '#FFB8E0' }), it('name_bird', 0.36, 0.4, { y: 0.7, color: '#A9E4FF' })], 'stars'),
    },
    {
      text: 'Y la abuela, por primera vez en cincuenta años, no le dio las buenas noches a una puerta.\nSe las dio a su [amiga|friend], cara a cara.',
      scene: place('room', [], { time: 'night' })([on('abuela', -0.26, 0.3, { look: 'right', does: 'nod', mood: 'happy' }), on('alba', 0.26, 0.3, { look: 'left', does: 'nod', mood: 'happy' })], [], 'hearts'),
    },
  ],
  quiz: [
    { ask: '¿Qué día cenaba el zorro con la familia?', right: 'Los jueves', wrong: ['Los domingos', 'Los lunes'], page: 1 },
    { ask: '¿A quién le daba la abuela las buenas noches?', right: 'A la puerta del desván', wrong: ['A la luna', 'A su gato'], page: 4 },
    { ask: '¿Por qué la abuela le puso Alba a la zorrita?', right: 'Porque brillaba como el amanecer', wrong: ['Porque era muy blanca', 'Porque nació en abril'], page: 8 },
    { ask: '¿Qué hace la Zorra Gris en el Mirador?', right: 'Espera a alguien', wrong: ['Cuenta las estrellas', 'Cuida un tesoro'], page: 12 },
    { ask: '¿Quién inventó la regla de cruzar de la mano?', right: 'La abuela', wrong: ['{bro}', 'El zorro'], page: 18 },
    { ask: '¿Cómo pidió el puente que caminaran esta vez?', right: 'Más despacio', wrong: ['Más rápido', 'Para atrás'], page: 21 },
    { ask: '¿Qué hizo brillar otra vez a Alba?', right: 'Que todos dijeran su nombre', wrong: ['Que le dieran chocolate', 'Que saliera el sol'], page: 30 },
    { ask: '¿Qué apareció debajo de las lunas del espejo?', right: 'Dos huellitas de zorro', wrong: ['Una estrella', 'Una taza de chocolate'], page: 34 },
  ],
};
