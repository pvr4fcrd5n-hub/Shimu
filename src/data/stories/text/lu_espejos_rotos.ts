import { it, on, place } from '../stage';
import { ALBA, BOY, ECHO, FAI, WEAVER } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 5: the boy who broke mirrors, and why. Written by a family for their girls; {a}, {c}, {boy}… are filled in from their save. */
const hall = place('dining', [], { time: 'night' });
const dinner = place('dining', [it('dinner_table', 0, -0.05, { with: { meal: 'soup' } })], { time: 'night' });
const bedroom = place('bedroom', [], { time: 'night' });
const attic = place('attic', [it('trunk', -0.86, -0.42, { turn: 14 }), it('hat_boxes', 0.88, -0.42)], { time: 'night' });
const snow = place('lunaria_snow', [], { fx: 'snow' });
const forest = place('whispers', [], { time: 'night', fx: 'mist' });
const bridge = place('mist', [], { time: 'night', fx: 'mist' });
const cave = place('loom', [it('big_loom', 0.66, -0.44, { with: { cloth: 'silver' } })], { fx: 'dust' });

export const lu_espejos_rotos: StoryBody = {
  id: 'lu_espejos_rotos',
  theatre: true,
  cast: { fox: FAI, boy: BOY, weaver: WEAVER, echo: ECHO, alba: ALBA },
  chapters: [
    { from: 1, title: 'La primera grieta' },
    { from: 7, title: 'Una misión no tan secreta' },
    { from: 10, title: 'Lunaria de invierno' },
    { from: 16, title: 'El muchacho de los pedazos' },
    { from: 26, title: 'Al mismo paso' },
    { from: 31, title: 'Hilo de plata' },
    { from: 42, title: 'Un casi' },
  ],
  pages: [
    // ── 1. La primera grieta ──
    {
      text: 'Aquel [invierno|winter] {c} cumplió quince años y descubrió que tener quince es vivir parada en un puente: demasiado grande para los juegos de sus [primas|cousins], demasiado chica para la sobremesa de los grandes.',
      scene: hall([on('c', 0.02, 0.44, { does: 'think' }), on('a', -0.76, 0.42, { look: 'right', does: 'hop', mood: 'happy' }), on('b', -0.42, 0.5, { look: 'left', does: 'hop', mood: 'happy' }), on('papa', 0.48, 0.16, { look: 'right', does: 'talk' }), on('mama', 0.82, 0.26, { look: 'left', does: 'talk', mood: 'happy' })]),
    },
    {
      text: '{a} y {b} tenían siete años y ninguna duda sobre nada. {c} tenía quince y dudas sobre todo.\nFue ella, la que siempre notaba las cosas, quien notó la primera [grieta|crack].\nApareció en el [espejo|mirror] del baño, delgadita como un cabello.',
      scene: place('room')([on('c', -0.24, 0.34, { look: 'right', does: 'surprise', mood: 'surprise' })], [it('mirror', 0.34, -0.1, { size: 1.15, with: { crack: true } })]),
    },
    {
      text: 'A la mañana siguiente había otra en el espejo del pasillo. Y el jueves, {fox} bajó las [escaleras|stairs] sin patinar y sin chocar con la pata de la mesa, y eso asustó a todos más que cualquier grieta.',
      scene: dinner([on('fox', -0.5, 0.56, { from: 'left', look: 'right', mood: 'sad' }), on('a', -0.44, -0.46, { mood: 'surprise' }), on('b', -0.15, -0.46, { mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('abuela', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.84, -0.1, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' }), on('c', 0.52, 0.6, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: '—Están rompiendo las [puertas|doors] —dijo el zorro de cristal, muy bajito—. En Lunaria había un espejo por cada casa donde alguna vez cruzó un niño. Quedan [cuatro|four].',
      scene: dinner([on('fox', 0.0, 0.62, { does: 'talk', mood: 'sad' }), on('a', -0.44, -0.46, { mood: 'surprise' }), on('b', -0.15, -0.46, { mood: 'surprise' }), on('bro', 0.15, -0.46, { mood: 'surprise' }), on('abuela', 0.44, -0.46, { mood: 'surprise' }), on('papa', -0.84, -0.1, { look: 'right', mood: 'surprise' }), on('mama', 0.86, -0.1, { look: 'left', mood: 'surprise' }), on('c', 0.52, 0.6, { look: 'left', mood: 'surprise' })]),
    },
    {
      text: 'Alguien los quiebra uno por uno, de noche. Le dicen el Rompeespejos. Camina con una bandada de [cuervos|ravens] hechos de [humo|smoke]… y viene por el nuestro.',
      scene: snow([], [it('broken_mirror', 0.08, -0.05, { size: 1.15 }), it('smoke_raven', -0.6, 0.1, { y: 1.1 }), it('smoke_raven', 0.68, -0.1, { y: 1.45, size: 0.9 }), it('smoke_raven', -0.2, -0.35, { y: 1.75, size: 0.75 }), it('smoke_raven', 0.62, 0.5, { y: 0.4 })]),
    },
    {
      text: 'Nadie tuvo que explicar lo que eso significaba. Si el Espejo de Luna se rompía, se acababan los jueves. La abuela y Alba volverían a decirse buenas noches a través de una [puerta cerrada|closed door], esta vez para siempre.',
      scene: attic([on('abuela', -0.5, 0.2, { look: 'right', does: 'sad', mood: 'sad' }), on('alba', 0.58, 0.2, { look: 'left', does: 'sad', mood: 'sad' })], [it('moon_mirror', 0.04, -0.3, { with: { moons: 7, foxes: true, crack: 1 } })]),
    },
    // ── 2. Una misión no tan secreta ──
    {
      text: 'Esa [noche|night], mientras la [casa|house] dormía, {c} se levantó. Hay cosas que una quiere arreglar sola cuando tiene quince años.',
      scene: bedroom([on('c', 0.1, 0.44, { does: 'think' })], [it('sick_bed', -0.5, -0.16, { color: '#C9A7F2' })]),
    },
    {
      text: 'El problema era que el espejo solo se abría con las [manos|hands] de las gemelas, de modo que su misión [secreta|secret] empezó despertando a dos niñas de siete años, lo cual no tiene nada de secreto.',
      scene: bedroom([on('c', 0, 0.6, { look: 'back', does: 'give' }), on('a', -0.52, -0.12, { y: 0.3, does: 'surprise', mood: 'sleepy' }), on('b', 0.52, -0.12, { y: 0.3, does: 'surprise', mood: 'sleepy' })], [it('sick_bed', -0.52, -0.1, { color: '#F7B7CE' }), it('sick_bed', 0.52, -0.1, { color: '#9FD8EE' })]),
    },
    {
      text: '—Vamos contigo —dijo {a}, ya con un [zapato|shoe] puesto.\n—Eso no se discute —dijo {b}, con el otro.\nCruzaron las tres de la mano, con {fox} adelante.',
      scene: attic([on('a', -0.42, 0.06, { look: 'right', does: 'push' }), on('b', 0.5, 0.06, { look: 'left', does: 'push' }), on('c', -0.6, 0.62, { look: 'right' }), on('fox', 0.52, 0.64, { look: 'left', does: 'nod' })], [it('moon_mirror', 0.04, -0.36, { with: { moons: 7, foxes: true, ripple: true } })], 'sparkles'),
    },
    // ── 3. Lunaria de invierno ──
    {
      text: 'Lunaria estaba de invierno. Caía una [nieve|snow] gris que no hacía ruido, la luna enorme se escondía detrás de las nubes y las [luciérnagas|fireflies] dormían apretadas en los huecos de los árboles.',
      scene: snow([on('c', 0.1, 0.36, { from: 'left', look: 'right' }), on('a', -0.24, 0.5, { from: 'left', mood: 'surprise' }), on('b', -0.58, 0.42, { from: 'left', mood: 'surprise' }), on('fox', 0.46, 0.5, { from: 'left', look: 'left', mood: 'sad' })], [it('big_firefly', 0.84, 0.2, { size: 0.7, with: { lit: false } }), it('big_firefly', -0.88, 0.1, { size: 0.6, with: { lit: false } })]),
    },
    {
      text: 'De algunas [ramas|branches] colgaban [marcos|frames] vacíos, espejos rotos que ya no reflejaban nada, ni siquiera la nieve.',
      scene: snow([on('c', 0.06, 0.52, { look: 'back', does: 'surprise' }), on('a', -0.32, 0.56, { look: 'back', mood: 'sad' }), on('b', -0.66, 0.5, { look: 'back', mood: 'sad' }), on('fox', 0.5, 0.56, { look: 'left', mood: 'sad' })], [it('empty_frame', -0.5, -0.3, { y: 1.15, size: 0.62, turn: 8 }), it('empty_frame', 0.1, -0.36, { y: 1.4, size: 0.56, turn: -8 }), it('empty_frame', 0.66, -0.3, { y: 1.05, size: 0.62, turn: 6 })]),
    },
    {
      text: 'Lo encontraron a la orilla del río que fluye hacia arriba, que ahora era una cinta de [hielo|ice] detenida en el aire.\nEra un [muchacho|boy]. Tendría la edad de {c}, ni un año más.',
      scene: snow([on('boy', 0.56, -0.02, { look: 'back', does: 'sit' }), on('c', -0.2, 0.46, { look: 'right', mood: 'surprise' }), on('a', -0.5, 0.6, { look: 'right', mood: 'surprise' }), on('b', -0.82, 0.5, { look: 'right', mood: 'surprise' }), on('fox', -0.48, 0.04, { look: 'right' })]),
    },
    {
      text: 'Llevaba un [abrigo|coat] oscuro demasiado largo, el pelo sobre los ojos y un [cuervo|raven] de humo dormido en el hombro. Estaba de rodillas frente a un marco roto, y a su alrededor, en la nieve, brillaban cientos de pedazos de espejo.',
      scene: snow([on('boy', 0.02, 0.24, { look: 'right', does: 'sit' })], [it('broken_mirror', 0.56, -0.1, { size: 1.05 }), it('shards', 0.12, 0.72), it('shards', -0.5, 0.5, { turn: 40, size: 0.8 }), it('smoke_raven', -0.17, 0.42, { y: 0.46, size: 0.68, color: '#9C8AD6', with: { asleep: true } })]),
    },
    {
      text: '—Es el malo —susurró {a}.\n—Es clarísimo que es el malo —susurró {b}.\n{c} no dijo nada, porque estaba notando cosas. Notó que el muchacho no rompía nada: intentaba juntar los [pedazos|pieces], uno con otro, como un [rompecabezas|puzzle] que no sale.',
      scene: snow([on('boy', 0.36, 0.14, { look: 'right', does: 'push' }), on('c', -0.22, 0.52, { look: 'right', does: 'think' }), on('a', -0.54, 0.62, { look: 'right', does: 'talk', mood: 'angry' }), on('b', -0.86, 0.5, { look: 'right', does: 'nod', mood: 'angry' }), on('fox', -0.6, 0.08, { look: 'right', mood: 'surprise' })], [it('broken_mirror', 0.74, -0.24), it('shards', 0.44, 0.66)]),
    },
    {
      text: 'Notó que tenía los dedos llenos de cortaditas vendadas con tiras de su propia [bufanda|scarf]. Y notó que, al cambiar de postura, movió la rodilla con cuidado para no aplastar a una [luciérnaga|firefly] dormida.\nLos malos de verdad no cuidan luciérnagas.',
      scene: snow([on('boy', 0.3, 0.16, { look: 'left', does: 'sit' }), on('c', -0.46, 0.44, { look: 'right', does: 'think', mood: 'happy' })], [it('broken_mirror', 0.74, -0.24), it('shards', 0.6, 0.62), it('big_firefly', -0.02, 0.6, { size: 0.62, with: { lit: false } })]),
    },
    // ── 4. El muchacho de los pedazos ──
    {
      text: '—No se acerquen —dijo él, sin voltear—. Den la vuelta y crucen a su [casa|home] mientras todavía tengan por dónde.\n—¡Tú rompes los espejos! —le gritó {a}.',
      scene: snow([on('boy', 0.36, 0.1, { look: 'back', does: 'talk' }), on('a', -0.12, 0.6, { look: 'right', does: 'talk', mood: 'angry' }), on('c', -0.44, 0.36, { look: 'right' }), on('b', -0.76, 0.56, { look: 'right', mood: 'angry' }), on('fox', -0.84, 0.08, { look: 'right' })], [it('broken_mirror', 0.76, -0.24), it('shards', 0.52, 0.64)]),
    },
    {
      text: '—Sí.\n—¿Por qué? —preguntó {c}.\nEl muchacho se puso de pie. Tenía los [ojos|eyes] cansados de alguien que lleva mucho tiempo sin dormir en su [cama|bed].',
      scene: snow([on('boy', 0.36, 0.2, { look: 'left', mood: 'sleepy' }), on('c', -0.16, 0.4, { look: 'right', does: 'talk' }), on('a', -0.48, 0.6, { look: 'right', mood: 'surprise' }), on('b', -0.82, 0.56, { look: 'right', mood: 'surprise' }), on('fox', -0.62, 0.08, { look: 'right' })], [it('broken_mirror', 0.76, -0.24), it('shards', 0.52, 0.66)]),
    },
    {
      text: '—Porque las puertas se rompen solas. Sin avisar. La mía se rompió conmigo adentro. —Señaló el [mar|sea]co vacío—. Crucé en [otoño|autumn], desde una casa junto al mar. Oí un crujido a mi espalda y ya no hubo regreso. Llevo aquí todo el invierno. —Apretó los puños—.',
      scene: snow([on('boy', 0.32, 0.24, { look: 'left', does: 'talk', mood: 'sad' }), on('c', -0.16, 0.4, { look: 'right', mood: 'sad' }), on('a', -0.48, 0.6, { look: 'right', mood: 'surprise' }), on('b', -0.82, 0.56, { look: 'right', mood: 'surprise' }), on('fox', -0.62, 0.08, { look: 'right', mood: 'sad' })], [it('broken_mirror', 0.76, -0.24), it('shards', 0.52, 0.68)]),
    },
    {
      text: 'Así que prefiero romperlas yo, vacías, a que se rompan con alguien de este lado. Nadie más se va a quedar atrapado. Nadie. Y de cada una me llevo un [pedazo|piece], por si alguno le queda al mío. Ninguno le queda.',
      scene: snow([on('boy', 0.3, 0.26, { does: 'talk', mood: 'sad' }), on('c', -0.16, 0.4, { look: 'right', mood: 'sad' }), on('a', -0.48, 0.6, { look: 'right', mood: 'sad' }), on('b', -0.82, 0.56, { look: 'right', mood: 'sad' }), on('fox', -0.62, 0.08, { look: 'right', mood: 'sad' })], [it('broken_mirror', 0.76, -0.24), it('shards', 0.52, 0.68), it('mirror_piece', 0.1, 0.72)]),
    },
    {
      text: 'Los [cuervos|ravens] de humo giraron sobre su [cabeza|head]. Las gemelas se pegaron a {fox}.\n{c} dio un paso al frente.\n—¿Cómo te llamas?\nÉl tardó en contestar, como si tuviera que buscar la respuesta muy adentro.',
      scene: snow([on('boy', 0.38, 0.2, { look: 'left', does: 'think' }), on('c', 0.0, 0.42, { look: 'right', does: 'talk' }), on('a', -0.36, 0.6, { look: 'right', mood: 'surprise' }), on('fox', -0.65, 0.48, { look: 'right', mood: 'surprise' }), on('b', -0.93, 0.62, { look: 'right', mood: 'surprise' })], [it('broken_mirror', 0.8, -0.26), it('smoke_raven', 0.1, -0.1, { y: 1.35, size: 0.8 }), it('smoke_raven', 0.46, -0.2, { y: 1.62, size: 0.8 }), it('smoke_raven', 0.78, 0.0, { y: 1.3, size: 0.8 })]),
    },
    {
      text: '—Aquí nadie me lo había preguntado. —Y después—: {boy}.\n—Yo soy {c}. Y el [último|last] espejo es el nuestro. Si quieres romperlo, vas a tener que pasar por encima de mí.',
      scene: snow([on('boy', 0.4, 0.24, { look: 'left', does: 'talk' }), on('c', 0.0, 0.42, { look: 'right', does: 'talk', mood: 'angry' }), on('a', -0.36, 0.6, { look: 'right', does: 'nod' }), on('fox', -0.65, 0.48, { look: 'right' }), on('b', -0.93, 0.62, { look: 'right', does: 'nod' })], [it('broken_mirror', 0.8, -0.26), it('smoke_raven', 0.54, 0.3, { y: 0.62, size: 0.52 })]),
    },
    {
      text: '—No quiero pasar por encima de ti —dijo {boy}, y se puso tan [rojo|red] que hasta el cuervo del [hombro|shoulder] volteó a verlo.\n{a} miró a {b}. {b} miró a {a}. Las gemelas no necesitaban palabras, y lo que se dijeron sin palabras fue: *ay, no*.',
      scene: snow([on('boy', 0.4, 0.24, { does: 'surprise', mood: 'surprise' }), on('c', 0.0, 0.42, { look: 'right' }), on('a', -0.38, 0.6, { look: 'left', does: 'surprise' }), on('b', -0.72, 0.6, { look: 'right', does: 'surprise' }), on('fox', -0.6, 0.12, { look: 'right' })], [it('broken_mirror', 0.8, -0.26), it('smoke_raven', 0.54, 0.3, { y: 0.62, size: 0.52 })]),
    },
    {
      text: '—Te propongo un [trato|deal] —dijo {c}, que por suerte tenía la cara fría de nieve y no se le notaba nada—. Dame hasta que salga la [luna|moon]. Si para entonces tu espejo está arreglado, dejas el nuestro en paz.',
      scene: snow([on('c', -0.04, 0.42, { look: 'right', does: 'talk', mood: 'happy' }), on('boy', 0.4, 0.24, { look: 'left', does: 'think' }), on('a', -0.42, 0.6, { look: 'right' }), on('b', -0.76, 0.6, { look: 'right' }), on('fox', -0.6, 0.12, { look: 'right' })], [it('broken_mirror', 0.8, -0.26), it('smoke_raven', 0.54, 0.3, { y: 0.62, size: 0.52 })]),
    },
    {
      text: '—Lo he intentado cien veces. Los pedazos no pegan.\n{c} se subió la manga. En la muñeca llevaba, desde hacía años, un [hilo de plata|silver thread] que brillaba solo.',
      scene: snow([on('c', -0.06, 0.4, { look: 'right', does: 'give', mood: 'happy' }), on('boy', 0.42, 0.24, { look: 'left', mood: 'surprise' }), on('a', -0.42, 0.6, { look: 'right' }), on('b', -0.76, 0.6, { look: 'right' }), on('fox', -0.6, 0.12, { look: 'right' })], [it('broken_mirror', 0.8, -0.26), it('silver_thread', 0.14, 0.66)]),
    },
    {
      text: '—Es que no hay que pegarlos. Hay que [coserlos|sew them]. Y yo conozco a alguien.\nJuntaron los pedazos en el abrigo de {boy} y echaron a andar.',
      scene: snow([on('c', 0.52, 0.44, { look: 'right', does: 'nod', mood: 'happy' }), on('boy', 0.1, 0.4, { look: 'right' }), on('a', -0.28, 0.56, { look: 'right', does: 'hop' }), on('b', -0.6, 0.56, { look: 'right', does: 'hop' }), on('fox', 0.84, 0.56, { look: 'right' })], [it('empty_frame', -0.72, -0.2)]),
    },
    // ── 5. Al mismo paso ──
    {
      text: 'El Bosque de los Susurros no perdió el tiempo con las niñas. Fue directo por el muchacho.\n*Nadie te está buscando*, dijeron los [árboles|trees]. *Ya te olvidaron. Ya colgaron otro espejo en tu lugar.*',
      scene: forest([on('boy', 0.04, 0.42, { from: 'left', does: 'sad', mood: 'sad' }), on('c', 0.44, 0.34, { from: 'left', look: 'left', mood: 'sad' }), on('a', -0.36, 0.62, { from: 'left', look: 'right', mood: 'surprise' }), on('b', -0.7, 0.6, { from: 'left', look: 'right', mood: 'surprise' }), on('fox', -0.56, 0.12, { from: 'left', look: 'right', mood: 'sad' })]),
    },
    {
      text: '{boy} se detuvo. Los cuervos se le arremolinaron encima como una [tormenta|storm] chiquita. {c} conocía ese bosque y conocía esa cara, porque una vez había sido la suya.',
      scene: forest([on('boy', 0.04, 0.42, { does: 'sad', mood: 'sad' }), on('c', 0.46, 0.34, { look: 'left', does: 'think', mood: 'sad' }), on('a', -0.42, 0.62, { look: 'right', mood: 'surprise' }), on('b', -0.76, 0.6, { look: 'right', mood: 'surprise' }), on('fox', -0.6, 0.12, { look: 'right', mood: 'sad' })], [it('smoke_raven', -0.18, 0.1, { y: 1.15, size: 0.75 }), it('smoke_raven', 0.14, -0.05, { y: 1.45, size: 0.75 }), it('smoke_raven', 0.32, 0.5, { y: 1.1, size: 0.62 })]),
    },
    {
      text: '—A mí me dijeron que sobraba —le contó—. Los árboles repiten miedos, no verdades. Ven.\nLe ofreció la [mano|hand]. Él la miró un segundo, como se mira algo que puede romperse, y la tomó. El bosque se calló.',
      scene: forest([on('c', 0.42, 0.38, { look: 'left', does: 'give', mood: 'happy' }), on('boy', 0.02, 0.4, { look: 'right', does: 'give', mood: 'surprise' }), on('a', -0.42, 0.62, { look: 'right', mood: 'happy' }), on('b', -0.76, 0.6, { look: 'right', mood: 'happy' }), on('fox', -0.6, 0.12, { look: 'right', does: 'nod' })]),
    },
    {
      text: 'Luego vino el [Puente|bridge] de Niebla, el que solo sostiene a quienes caminan exactamente al mismo paso. Las gemelas cruzaron primero, contando en voz alta. Detrás entraron {c} y {boy}, y no contaron, ni cantaron, ni palmearon nada.',
      scene: bridge([on('a', 0.46, 0.1, { look: 'right', does: 'hop', mood: 'happy' }), on('b', 0.16, 0.24, { look: 'right', does: 'hop', mood: 'happy' }), on('c', -0.2, 0.06, { look: 'right' }), on('boy', -0.52, 0.18, { look: 'right' }), on('fox', 0.84, 0.3, { look: 'left' })]),
    },
    {
      text: 'Caminaron y ya. La niebla los sostuvo como [piedra|stone].\n—Eso —dijo {fox} desde la otra orilla, con los ojos redondos— yo no lo había visto nunca.\n—Cállate, {fox} —dijo {c}, con las [orejas|ears] calientes.',
      scene: bridge([on('c', 0.16, 0.06, { look: 'right', does: 'talk', mood: 'surprise' }), on('boy', -0.2, 0.18, { look: 'right', mood: 'happy' }), on('fox', 0.8, 0.0, { look: 'left', does: 'surprise', mood: 'surprise' }), on('a', 0.62, 0.46, { look: 'left', does: 'think' }), on('b', 0.92, 0.56, { look: 'left', does: 'think' })]),
    },
    // ── 6. Hilo de plata ──
    {
      text: 'La Tejedora los recibió en su cueva, que ahora tenía [luz de luna|moonlight] hasta el fondo.',
      scene: cave([on('weaver', 0.28, -0.12, { look: 'left', does: 'wave', mood: 'happy' }), on('c', -0.2, 0.48, { from: 'left', look: 'right', does: 'wave' }), on('boy', -0.54, 0.46, { from: 'left', look: 'right', mood: 'surprise' }), on('a', -0.36, 0.9, { from: 'left', look: 'right', does: 'wave' }), on('b', -0.72, 0.9, { from: 'left', look: 'right', does: 'wave' }), on('fox', -0.88, 0.3, { from: 'left', look: 'right' })]),
    },
    {
      text: 'Extendió los pedazos sobre su telar, tomó el hilo de plata y cosió toda la noche, puntada por puntada, hasta que el espejo de {boy} quedó entero, cruzado de costuras brillantes como una [telaraña|spider web] con [rocío|dew].',
      scene: cave([on('weaver', 0.32, -0.1, { look: 'left', does: 'push', mood: 'happy' }), on('boy', -0.6, 0.36, { look: 'right', does: 'think' }), on('c', 0.56, 0.62, { look: 'left', mood: 'happy' }), on('a', -0.3, 0.86, { does: 'sleep', mood: 'sleepy' }), on('b', 0.04, 0.86, { does: 'sleep', mood: 'sleepy' }), on('fox', 0.88, 0.5, { does: 'sleep', mood: 'sleepy' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } }), it('silver_thread', 0.26, 0.48)]),
    },
    {
      text: 'Pero el cristal se quedó [oscuro|dark].\n—Está cosido, no despierto —dijo la Tejedora—. Una [puerta|door] necesita saber a dónde abrir. Necesita que alguien llame desde el otro lado.',
      scene: cave([on('weaver', 0.3, -0.12, { look: 'left', does: 'talk', mood: 'sad' }), on('boy', -0.6, 0.4, { look: 'right', mood: 'sad' }), on('c', 0.44, 0.62, { look: 'left', does: 'think' }), on('a', -0.36, 0.82, { look: 'right', mood: 'sad' }), on('b', 0.02, 0.84, { look: 'left', mood: 'sad' }), on('fox', 0.8, 0.56, { look: 'left', mood: 'sad' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } })]),
    },
    {
      text: '—Entonces no va a abrir —dijo {boy}, con una voz que daba frío—. Nadie me llama.\nFue entonces cuando una [sombra|shadow] de plata llenó la entrada de la cueva. Era Eco, el Pregonero, que andaba en su ronda.',
      scene: cave([on('echo', -0.82, -0.1, { from: 'left', look: 'right', mood: 'happy' }), on('weaver', 0.3, -0.12, { look: 'left', mood: 'surprise' }), on('boy', -0.5, 0.5, { does: 'sad', mood: 'sad' }), on('c', 0.44, 0.62, { look: 'left', mood: 'surprise' }), on('a', -0.16, 0.82, { look: 'left', does: 'surprise' }), on('b', 0.18, 0.84, { look: 'left', does: 'surprise' }), on('fox', 0.8, 0.56, { look: 'left', does: 'cheer' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } })]),
    },
    {
      text: '—Hay un nombre —dijo— que oigo todas las noches desde el otro lado del [mar|sea]. Lo dicen dos voces: una de señora y una vocecita chica. Lo dicen frente a un marco vacío, con la [lámpara|lamp] encendida. Nunca supe de quién era. *{boy}*, dicen. *{boy}.*',
      scene: cave([on('echo', -0.74, 0.0, { look: 'right', does: 'talk', mood: 'happy' }), on('weaver', 0.3, -0.12, { look: 'left' }), on('boy', -0.42, 0.58, { look: 'left', does: 'surprise', mood: 'surprise' }), on('c', 0.5, 0.5, { look: 'left', mood: 'happy' }), on('a', -0.08, 0.84, { look: 'left', mood: 'surprise' }), on('b', 0.22, 0.88, { look: 'left', mood: 'surprise' }), on('fox', 0.8, 0.56, { look: 'left' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } }), it('name_bird', -0.36, -0.3, { y: 1.55, size: 0.8, color: '#A9E4FF' })]),
    },
    {
      text: 'El muchacho se tapó la cara con las manos vendadas. Su [mamá|mom]. Su [hermanita|little sister]. Todo el invierno.\n—Los nombres pesan más cuando se dicen entre muchos —dijo {b}—. Nosotras sabemos.',
      scene: cave([on('boy', -0.44, 0.52, { does: 'sad', mood: 'sad' }), on('b', -0.08, 0.76, { look: 'left', does: 'talk', mood: 'happy' }), on('a', 0.24, 0.82, { look: 'left', does: 'nod' }), on('c', 0.52, 0.6, { look: 'left', does: 'give', mood: 'happy' }), on('echo', -0.8, 0.0, { look: 'right', mood: 'happy' }), on('weaver', 0.3, -0.12, { look: 'left', mood: 'happy' }), on('fox', 0.84, 0.56, { look: 'left' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } })]),
    },
    {
      text: 'Y lo dijeron: las gemelas, {c}, {fox}, la Tejedora y Eco con su [voz|voice] enorme. *{boy}. {boy}. {boy}.* Y del otro lado, muy lejos, dos voces contestaron lo mismo.',
      scene: cave([on('boy', -0.44, 0.52, { look: 'right', does: 'surprise', mood: 'surprise' }), on('b', -0.08, 0.78, { does: 'cheer', mood: 'happy' }), on('a', 0.24, 0.82, { does: 'cheer', mood: 'happy' }), on('c', 0.52, 0.6, { does: 'cheer', mood: 'happy' }), on('echo', -0.8, 0.0, { does: 'talk', mood: 'happy' }), on('weaver', 0.3, -0.12, { does: 'cheer', mood: 'happy' }), on('fox', 0.84, 0.56, { does: 'cheer', mood: 'happy' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: false } })], 'lights'),
    },
    {
      text: 'El cristal se encendió. Detrás de las costuras apareció un cuarto con una [lámpara|lamp] prendida y una señora dormida en una [silla|chair], esperando.',
      scene: cave([on('boy', -0.56, 0.36, { look: 'right', does: 'surprise', mood: 'happy' }), on('c', 0.34, 0.5, { look: 'left', does: 'surprise', mood: 'happy' }), on('a', -0.44, 0.88, { look: 'right', does: 'cheer' }), on('b', 0.24, 0.9, { look: 'left', does: 'cheer' }), on('echo', -0.88, 0.0, { look: 'right', mood: 'happy' }), on('weaver', 0.4, -0.16, { look: 'left', does: 'cheer', mood: 'happy' }), on('fox', 0.72, 0.62, { look: 'left', does: 'cheer' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: true } })], 'lights'),
    },
    {
      text: '{boy} silbó, y los [cuervos|ravens] de humo levantaron el vuelo.\n—Lleven cada pedazo a su marco —les ordenó—. La Tejedora los va a coser todos. —Luego miró a {c}, y se le acabaron las órdenes—. Si cruzo, ya no te vuelvo a ver.',
      scene: cave([on('boy', -0.46, 0.42, { look: 'right', does: 'talk' }), on('c', 0.24, 0.5, { look: 'left' }), on('a', 0.58, 0.72, { look: 'left' }), on('b', 0.88, 0.7, { look: 'left' }), on('fox', 0.86, 0.22, { look: 'left' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: true } }), it('smoke_raven', -0.66, -0.1, { y: 1.35, size: 0.8 }), it('smoke_raven', -0.2, -0.3, { y: 1.75, size: 0.75 }), it('smoke_raven', 0.3, -0.1, { y: 1.5, size: 0.8 })]),
    },
    {
      text: '—Eso no lo sabes —dijo ella.\nÉl buscó en el bolsillo del abrigo y le puso algo en la palma: un [pedacito de espejo|piece of mirror], el más pequeño, con las orillas ya gastadas de tanto cargarlo.',
      scene: cave([on('boy', -0.4, 0.5, { look: 'right', does: 'give' }), on('c', 0.14, 0.52, { look: 'left', mood: 'surprise' }), on('a', 0.58, 0.72, { look: 'left', does: 'think' }), on('b', 0.88, 0.7, { look: 'left', does: 'think' }), on('fox', 0.86, 0.22, { look: 'left' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: true } }), it('mirror_piece', -0.13, 0.82, { size: 1.3 })]),
    },
    {
      text: '—Este no encajó en ningún lado. Creo que era para ti. —Sonrió por primera vez, apenas, de lado—. Adiós, chica de la [tercera luna|third moon].\nY cruzó.',
      scene: cave([on('boy', -0.42, 0.24, { look: 'left', does: 'wave', mood: 'happy' }), on('c', 0.16, 0.5, { look: 'left', does: 'wave', mood: 'happy' }), on('a', 0.54, 0.72, { look: 'left', does: 'wave' }), on('b', 0.86, 0.7, { look: 'left', does: 'wave' }), on('fox', 0.86, 0.22, { look: 'left', does: 'wave' })], [it('stitched_mirror', -0.12, -0.06, { size: 1.45, with: { lit: true } })], 'lights'),
    },
    // ── 7. Un casi ──
    {
      text: 'Volvieron a casa antes del amanecer. Las grietas de los espejos habían desaparecido, y en la [cama|bed] las gemelas cantaban bajito:\n—{c} tiene nooovio…\n—No es mi novio.\n—Caminaron al mismo paso —dijo {b}.\n—Sin contar —dijo {a}.\n—Duérmanse.',
      scene: bedroom([on('a', -0.52, -0.12, { y: 0.3, does: 'talk', mood: 'happy' }), on('b', 0.52, -0.12, { y: 0.3, does: 'talk', mood: 'happy' }), on('c', 0, 0.56, { does: 'surprise' })], [it('sick_bed', -0.52, -0.1, { color: '#F7B7CE' }), it('sick_bed', 0.52, -0.1, { color: '#9FD8EE' })], 'notes'),
    },
    {
      text: 'Se durmieron. {c} no. Fue a la [ventana|window] y puso el pedacito de espejo bajo la luz de la luna. No reflejó su cara. Mostró, muy lejos, una ventana junto al [mar|sea], una lámpara encendida y un muchacho que levantaba la mano.',
      scene: bedroom([on('c', 0.46, 0.24, { look: 'left', does: 'surprise', mood: 'happy' }), on('boy', -0.3, 0.06, { y: 0.5, size: 0.42, does: 'wave', mood: 'happy' })], [it('sea_window', -0.42, 0.0, { size: 1.25 }), it('mirror_piece', 0.1, 0.62)], 'sparkles'),
    },
    {
      text: '{c} levantó la suya.\nNo era un final. Era apenas un [casi|almost], y a los quince años un casi es muchísimo.',
      scene: bedroom([on('c', 0.46, 0.24, { look: 'left', does: 'wave', mood: 'happy' }), on('boy', -0.3, 0.06, { y: 0.5, size: 0.42, does: 'wave', mood: 'happy' })], [it('sea_window', -0.42, 0.0, { size: 1.25 }), it('mirror_piece', 0.1, 0.62)], 'sparkles'),
    },
    {
      text: 'Afuera pasó la voz de Eco, haciendo su ronda por los dos [mundos|worlds]:\n*{a}… {b}… {c}… {fox}… y {boy}.*\nY entonces sí, todo el mundo durmió tranquilo.',
      scene: place('town', [], { time: 'night' })([on('echo', 0.0, -0.1, { y: 1.15, does: 'talk', mood: 'happy' })], [it('name_bird', -0.64, 0.0, { y: 1.5, color: '#FFE08A' }), it('name_bird', 0.66, 0.0, { y: 1.8, color: '#A9E4FF' }), it('smoke_raven', 0.42, 0.4, { y: 0.7, size: 0.8 })], 'stars'),
    },
  ],
  quiz: [
    { ask: '¿Dónde apareció la primera grieta?', right: 'En el espejo del baño', wrong: ['En la puerta del desván', 'En una taza'], page: 2 },
    { ask: '¿De qué están hechos los cuervos?', right: 'De humo', wrong: ['De nieve', 'De papel'], page: 5 },
    { ask: '¿A quiénes tuvo que despertar {c}?', right: 'A las gemelas', wrong: ['A la abuela', 'A los vecinos'], page: 8 },
    { ask: '¿Qué hacía el muchacho con los pedazos de espejo?', right: 'Intentaba juntarlos', wrong: ['Los tiraba al río', 'Los pintaba de azul'], page: 14 },
    { ask: '¿Por qué rompía {boy} los espejos?', right: 'Para que nadie se quedara atrapado', wrong: ['Porque le gustaba el ruido', 'Porque se lo pidió la luna'], page: 19 },
    { ask: '¿Cómo se arreglan los pedazos?', right: 'Hay que coserlos', wrong: ['Hay que pegarlos', 'Hay que soplarles'], page: 25 },
    { ask: '¿Qué hizo {c} cuando los árboles asustaron a {boy}?', right: 'Le ofreció la mano', wrong: ['Se fue corriendo', 'Les gritó a los árboles'], page: 28 },
    { ask: '¿Qué necesitaba el espejo para despertar?', right: 'Que alguien llamara del otro lado', wrong: ['Que lo lavaran con nieve', 'Que cantara un cuervo'], page: 33 },
    { ask: '¿Qué le regaló {boy} a {c}?', right: 'Un pedacito de espejo', wrong: ['Una luciérnaga', 'Su abrigo'], page: 40 },
    { ask: '¿Qué mostró el pedacito de espejo?', right: 'Una ventana junto al mar', wrong: ['La cara de {c}', 'Un zorro dormido'], page: 43 },
  ],
};
