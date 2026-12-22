import { it, on, place } from '../stage';
import { ECHO, FAI, PILLOW, SPARK, SPARK_OUT } from '../lunaria/cast';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 6: a star who kept falling, and three girls with a cold. Written by a family for their girls; {a}, {b}, {Mama}… are filled in from their save. */
type How = Parameters<typeof on>[3];
const PINK = '#F7B7CE', BLUE = '#9FD8EE', LILAC = '#C9A7F2';
/** The three beds of the room, and the girls in them (`y` close to 0 = under the blanket up to the nose). */
const beds = [it('sick_bed', -0.64, -0.12, { size: 0.86, color: PINK }), it('sick_bed', 0, -0.12, { size: 0.86, color: BLUE }), it('sick_bed', 0.64, -0.12, { size: 0.86, color: LILAC })];
const inBed = (a: How = {}, b: How = {}, c: How = {}) => [on('a', -0.64, -0.14, { y: 0.26, ...a }), on('b', 0, -0.14, { y: 0.26, ...b }), on('c', 0.64, -0.14, { y: 0.26, ...c })];
const room = place('bedroom', beds);
const night = place('bedroom', beds, { time: 'night' });
/** The same room from farther away, when the sky begins to turn blue. The flowerpot is on the window sill. */
const dawn = place('bedroom', [
  it('sick_bed', -0.78, -0.24, { size: 0.62, color: PINK }), it('sick_bed', -0.34, -0.24, { size: 0.62, color: BLUE }), it('sick_bed', 0.1, -0.24, { size: 0.62, color: LILAC }),
  it('flowerpot', 0.72, -0.76, { y: 1.42, size: 0.62 }),
], { time: 'sunset' });
const far = (a: How = {}, b: How = {}, c: How = {}) => [on('a', -0.78, -0.26, { y: 0.18, size: 0.66, ...a }), on('b', -0.34, -0.26, { y: 0.18, size: 0.66, ...b }), on('c', 0.1, -0.26, { y: 0.18, size: 0.66, ...c })];

export const lu_estrella: StoryBody = {
  id: 'lu_estrella',
  theatre: true,
  cast: { fox: FAI, spark: SPARK, spark_out: SPARK_OUT, nimodo: PILLOW, echo: ECHO },
  chapters: [
    { from: 1, title: 'Tres camas y una gripa' },
    { from: 8, title: 'La estrella que no quería intentar' },
    { from: 14, title: 'El Nimodo' },
    { from: 18, title: 'De poquito en poquito' },
    { from: 27, title: 'Un camino de gotas doradas' },
    { from: 35, title: 'Una estrella nueva' },
  ],
  pages: [
    // ── 1. Tres camas y una gripa ──
    {
      text: 'La [gripa|flu] llegó un lunes y se llevó a las tres de un solo [estornudo|sneeze].\nPrimero cayó {a}, luego {b} (las gemelas hacían todo juntas, hasta enfermarse) y al final {c}, que se había pasado dos días diciendo "a mí no me da".',
      scene: room(inBed({ mood: 'sad', does: 'surprise' }, { mood: 'sad' }, { mood: 'angry', does: 'think' })),
    },
    {
      text: '{Mama} juntó las tres camas en un mismo cuarto. La abuela subía [caldo|soup] de pollo cada tres horas. {Papa} pasaba con el [termómetro|thermometer] y dictaba la ley de la casa:\n—Con fiebre no se cruzan espejos. Punto.',
      scene: room([...inBed({ mood: 'sad' }, { mood: 'sad' }, { mood: 'sad' }), on('mama', -0.92, 0.36, { look: 'right', does: 'nod' }), on('abuela', -0.34, 0.68, { does: 'give', mood: 'happy' }), on('papa', 0.3, 0.68, { does: 'talk' })], [it('soup_bowl', -0.06, 0.84), it('thermometer', 0.6, 0.76)]),
    },
    {
      text: 'Así que ahí estaban las tres, con la [nariz|nose] roja, la voz ronca y un humor de perros, porque además de la gripa cada una cargaba su propio coraje.',
      scene: room(inBed({ mood: 'angry' }, { mood: 'sad' }, { mood: 'angry' })),
    },
    {
      text: '{b} tenía el [cuaderno|notebook] de matemáticas abierto en la tabla del tres. Siempre se atoraba en el mismo lugar: tres por [siete|seven].',
      scene: room(inBed({ mood: 'sad', does: 'sleep' }, { mood: 'sad', does: 'think' }, { mood: 'sad' }), [it('sums', 0, 0.6, { size: 1.3 })]),
    },
    {
      text: '{a} tenía un [libro|book] que no quería abrir, porque el viernes le tocaba leer en voz alta frente al salón y se le trababan las [palabras|words] largas.',
      scene: room(inBed({ mood: 'sad', does: 'think' }, { mood: 'sad' }, { mood: 'sad' }), [it('study_book', -0.6, 0.6, { size: 1.3 })]),
    },
    {
      text: 'Y {c} tenía la [guitarra|guitar] arrinconada desde hacía una semana, por culpa de un acorde que nunca le sonaba, por más que apretara las [cuerdas|strings].',
      scene: room(inBed({ mood: 'sad' }, { mood: 'sad' }, { mood: 'angry', does: 'think' }), [it('guitar', 0.56, 0.6, { size: 1.25 })]),
    },
    {
      text: '—Yo no nací para las tablas —dijo {b}, cerrando el cuaderno.\n—Ni yo para [leer|to read] —dijo {a}.\n—Ni yo para la guitarra —dijo {c}.\nY las tres se taparon hasta la nariz.',
      scene: room(inBed({ y: 0.02, mood: 'sad' }, { y: 0.02, mood: 'sad' }, { y: 0.02, mood: 'sad' }), [it('study_book', -0.62, 0.62), it('sums', 0, 0.62), it('guitar', 0.62, 0.62)]),
    },
    // ── 2. La estrella que no quería intentar ──
    {
      text: 'A medianoche, algo tronó en el [desván|attic].\nDespués se oyó un *toc, toc, toc* bajando las [escaleras|stairs], como una canica muy grande.',
      scene: night(inBed({ mood: 'surprise' }, { does: 'sleep', mood: 'sleepy' }, { mood: 'surprise', look: 'left' })),
    },
    {
      text: 'La puerta del cuarto se abrió sola, una [luz|light] entró rebotando por el piso, dio dos botes en la alfombra y aterrizó en la [cama|bed] de {a}.',
      scene: night([...inBed({ does: 'surprise', mood: 'surprise' }, { mood: 'surprise', look: 'left' }, { mood: 'surprise', look: 'left' }), on('spark', -0.26, 0.62, { from: 'left', y: 0.2, does: 'hop', mood: 'surprise' })], [], 'sparkles'),
    },
    {
      text: 'Era una [estrella|star]. Chiquita, del tamaño de una [naranja|orange], tibia como un pan recién hecho. Brilló un segundo y se apagó. Brilló otro segundo y se apagó otra vez, igual que un foco flojo.\nDetrás de ella entró {fox}, patinando y sin aliento.',
      scene: night([...inBed({ does: 'surprise', mood: 'happy' }, { mood: 'surprise', look: 'left' }, { mood: 'surprise', look: 'left' }), on('spark', -0.56, 0.44, { y: 0.44, mood: 'surprise' }), on('fox', 0.33, 0.62, { from: 'left', look: 'left', does: 'surprise', mood: 'surprise' })]),
    },
    {
      text: '—¡No la dejen salir! Se llama Chispa. Es una estrella nueva. En Lunaria, las estrellas nuevas tienen hasta el [amanecer|dawn] de la noche más larga del [invierno|winter] para aprender a sostener su luz y subir al cielo. Esa noche es hoy. Y Chispa lleva toda la semana cayéndose.',
      scene: night([...inBed({ mood: 'surprise', look: 'right' }, { mood: 'surprise', look: 'right' }, { mood: 'surprise' }), on('spark', -0.34, 0.66, { mood: 'sad' }), on('fox', 0.32, 0.64, { does: 'talk' })]),
    },
    {
      text: '—Me caí del cielo, me caí del espejo y me caí de las escaleras —dijo la estrella, con una vocecita de [campana|bell]—. Ya no quiero intentar. Yo no nací para [brillar|to shine].',
      scene: night([...inBed({ mood: 'sad' }, { mood: 'sad' }, { mood: 'sad' }), on('spark_out', -0.02, 0.68, { does: 'talk', mood: 'sad', size: 1.3 }), on('fox', 0.34, 0.6, { look: 'left', mood: 'sad' })]),
    },
    {
      text: 'Las tres niñas se miraron. Esa frase les sonaba conocida.\n—Hay algo peor —dijo {fox}, mirando hacia la [puerta|door]—. La viene siguiendo el Nimodo.',
      scene: night([...inBed({ look: 'left', mood: 'surprise' }, { look: 'left', mood: 'surprise' }, { look: 'left', mood: 'surprise' }), on('spark_out', 0.0, 0.7, { mood: 'sad' }), on('fox', 0.34, 0.6, { look: 'left', does: 'talk', mood: 'surprise' })]),
    },
    // ── 3. El Nimodo ──
    {
      text: 'Entró sin hacer ruido. No tenía dientes ni garras. Era una cosa gris y blandita, como una [almohada|pillow] vieja, y eso era lo peligroso: daban ganas de recargarse en ella. Hablaba con una [voz|voice] suave de cobija caliente.',
      scene: night([...inBed({ y: 0.12, mood: 'surprise', look: 'right' }, { mood: 'surprise', look: 'left' }, { mood: 'surprise', look: 'left' }), on('nimodo', -0.52, 0.66, { from: 'left', size: 0.7, does: 'talk', mood: 'sleepy' }), on('spark_out', 0.0, 0.7, { look: 'left', mood: 'sad' }), on('fox', 0.34, 0.62, { look: 'left', mood: 'angry' })]),
    },
    {
      text: '—Ni modo —dijo—. Hay estrellas que brillan y estrellas que no. Acuéstate, chiquita. Deja de intentar. [Descansar|to rest] es más rico.\nChispa se apagó un poquito más, y el Nimodo creció un poquito más.',
      scene: night([...inBed({ y: 0.12, mood: 'sad' }, { mood: 'sad' }, { mood: 'sad' }), on('nimodo', -0.42, 0.62, { size: 0.95, does: 'talk', mood: 'sleepy' }), on('spark_out', 0.12, 0.74, { mood: 'sleepy', does: 'sleep' }), on('fox', 0.4, 0.62, { look: 'left', mood: 'angry' })]),
    },
    {
      text: 'Después volteó hacia las [camas|beds].\n—Ni modo, {b}. Las tablas no son lo tuyo. Ni modo, {a}, hay niñas que leen bonito y tú eres de las otras. Ni modo, {c}, ese acorde es para gente con [talento|talent].',
      scene: night([...inBed({ mood: 'sad', does: 'sad' }, { mood: 'sad', does: 'sad' }, { mood: 'sad', does: 'sad' }), on('nimodo', -0.34, 0.68, { size: 1.0, look: 'right', does: 'talk', mood: 'sleepy' }), on('spark_out', 0.16, 0.76, { mood: 'sleepy' }), on('fox', 0.42, 0.66, { look: 'left', mood: 'sad' })]),
    },
    {
      text: 'Con la fiebre y el [cansancio|tiredness], las tres estuvieron a punto de decirle que sí. El Nimodo ya ocupaba medio cuarto.',
      scene: night([on('b', 0, -0.14, { y: 0.14, mood: 'sleepy', does: 'sad' }), on('c', 0.64, -0.14, { y: 0.14, mood: 'sleepy', does: 'sad' }), on('nimodo', -0.42, 0.3, { size: 1.75, mood: 'sleepy' }), on('spark_out', 0.24, 0.74, { mood: 'sleepy' }), on('fox', 0.62, 0.64, { look: 'left', mood: 'surprise' })]),
    },
    // ── 4. De poquito en poquito ──
    {
      text: 'Fue {c}, la que siempre notaba las cosas, quien notó algo en su propia mano. Se miró las yemas de los [dedos|fingers] y luego se sentó en la cama.\n—Chispa, ven. Toca aquí.',
      scene: night([...inBed({ look: 'right', mood: 'sad' }, { look: 'right', mood: 'sad' }, { y: 0.34, does: 'talk', mood: 'happy' }), on('spark_out', 0.34, 0.66, { mood: 'surprise', size: 1.2 }), on('nimodo', -0.42, 0.62, { size: 1.15, look: 'right', mood: 'sleepy' })]),
    },
    {
      text: 'La estrella le rozó los dedos. Estaban duros, con callitos.\n—Esto no lo tenía en [septiembre|September] —dijo {c}—. En septiembre me dolía tocar una sola cuerda. Hoy toco [canciones|songs] enteras.',
      scene: night([...inBed({ look: 'right' }, { look: 'right' }, { y: 0.34, does: 'give', mood: 'happy' }), on('spark', 0.52, 0.5, { y: 0.2, mood: 'surprise' }), on('nimodo', -0.42, 0.56, { size: 1.05, look: 'right', mood: 'surprise' })], [], 'notes'),
    },
    {
      text: 'No me di cuenta de cuándo pasó, porque pasó de poquito en poquito. —Miró al Nimodo—. Y un [acorde|chord] que no sale todavía no es un acorde que no va a salir.',
      scene: night([...inBed({ look: 'right', mood: 'happy' }, { look: 'right', mood: 'happy' }, { y: 0.34, look: 'left', does: 'talk', mood: 'happy' }), on('spark', 0.36, 0.66, { mood: 'happy' }), on('nimodo', -0.42, 0.62, { size: 0.95, mood: 'surprise' }), on('fox', 0.0, 0.72, { look: 'right', does: 'nod' })], [it('guitar', 0.66, 0.74, { size: 0.95 })]),
    },
    {
      text: 'El Nimodo se encogió del tamaño de un [sillón|armchair].\n—¿Cuánto aguantas prendida? —le preguntó {b} a la estrella.\n—Un [segundo|second].\n—Hazlo. Nosotras contamos.\nChispa apretó los ojos y brilló.',
      scene: night([...inBed({ mood: 'happy' }, { does: 'talk', mood: 'happy' }, { look: 'left', mood: 'happy' }), on('spark', 0.0, 0.66, { does: 'cheer', mood: 'happy', size: 1.2 }), on('nimodo', -0.5, 0.66, { size: 0.8, look: 'right', mood: 'angry' }), on('fox', 0.34, 0.62, { look: 'left', does: 'cheer' })], [], 'sparkles'),
    },
    {
      text: '—Uno… —contaron las tres, con sus voces roncas. Se apagó.\n—Otra vez.\n—Uno… [dos|two]… —Se apagó.\n—¡Ya fueron dos! —gritó {a}—. ¡Hace rato era uno!\n—No sirve de nada —susurró el Nimodo—. Dos segundos no son un [cielo|sky].',
      scene: night([...inBed({ does: 'cheer', mood: 'happy' }, { does: 'cheer', mood: 'happy' }, { does: 'cheer', mood: 'happy' }), on('spark_out', 0.0, 0.66, { mood: 'happy', size: 1.2 }), on('nimodo', -0.5, 0.66, { size: 0.76, look: 'right', does: 'talk', mood: 'angry' }), on('fox', 0.34, 0.62, { look: 'left', does: 'cheer' })]),
    },
    {
      text: '—Pero son más que uno —dijo {b}, y abrió su cuaderno—. Mira, yo también. Tres por cinco, quince. Tres por seis, dieciocho. Tres por siete… —Se atoró. El Nimodo sonrió. {b} respiró, contó con los dedos y lo dijo despacio—: [veintiuno|twenty-one].',
      scene: night([...inBed({ look: 'right', mood: 'happy' }, { does: 'talk', mood: 'happy' }, { look: 'left', mood: 'happy' }), on('spark', 0.4, 0.62, { look: 'left', mood: 'happy' }), on('nimodo', -0.58, 0.6, { size: 0.68, mood: 'sad' })], [it('sums', 0.02, 0.62, { size: 1.3 })], 'sparkles'),
    },
    {
      text: '{a} abrió su libro en la [página|page] del viernes. Leyó una [palabra|word] larga, se trabó, volvió a empezar, se trabó menos. La tercera vez le salió completa.',
      scene: night([...inBed({ does: 'talk', mood: 'happy' }, { look: 'left', mood: 'happy' }, { look: 'left', mood: 'happy' }), on('spark', -0.18, 0.62, { look: 'left', mood: 'happy' }), on('nimodo', 0.56, 0.6, { size: 0.6, mood: 'sad' })], [it('study_book', -0.58, 0.62, { size: 1.3 })], 'sparkles'),
    },
    {
      text: 'Y así pasaron la [noche|night] más larga del invierno: tres niñas con gripa y una estrella, practicando desde la cama. Tres por siete, veintiuno. La palabra larga, otra vez. El acorde, otra vez. *Uno… dos… tres… cuatro…* Chispa se apagaba, se sacudía y volvía a prenderse.',
      scene: night([...inBed({ does: 'talk', mood: 'happy' }, { does: 'think', mood: 'happy' }, { does: 'nod', mood: 'happy' }), on('spark', 0.3, 0.7, { y: 0.35, does: 'hop', mood: 'happy' }), on('nimodo', -0.3, 0.72, { size: 0.5, mood: 'sad' })], [it('study_book', -0.62, 0.62), it('sums', 0.02, 0.62), it('guitar', 0.66, 0.62)], 'notes'),
    },
    {
      text: 'Cada intento duraba un poquito más que el anterior, y con cada intento el Nimodo se hacía más chico, porque {fox} les explicó su [secreto|secret]:\n—El Nimodo no come [errores|mistakes]. Los errores no le saben a nada. Come rendiciones.',
      scene: night([...inBed({ mood: 'happy' }, { mood: 'happy' }, { mood: 'happy' }), on('fox', 0.32, 0.64, { does: 'talk', mood: 'happy' }), on('spark', -0.02, 0.7, { look: 'right', mood: 'happy', size: 1.2 }), on('nimodo', -0.4, 0.72, { size: 0.42, mood: 'sad' })]),
    },
    // ── 5. Un camino de gotas doradas ──
    {
      text: 'Cuando el cielo empezó a ponerse azul, Chispa ya aguantaba veinte segundos.\n—¡Ahora! —dijo {fox}—. ¡Ya casi amanece!\nLa estrella voló hacia la [ventana|window], salió… y se cayó en la [maceta|flowerpot].',
      scene: dawn([...far({ does: 'cheer', mood: 'happy' }, { does: 'cheer', mood: 'happy' }, { does: 'cheer', mood: 'happy' }), on('fox', 0.4, 0.5, { look: 'back', does: 'cheer', mood: 'surprise' }), on('spark_out', 0.72, -0.72, { y: 1.8, mood: 'surprise', size: 1.1 }), on('nimodo', -0.2, 0.68, { size: 0.42, mood: 'happy' })]),
    },
    {
      text: 'Voló otra vez. Subió hasta el [techo|roof] de la casa y se cayó en el [pasto|grass].',
      scene: place('meadow', [it('roof_edge', 0.4, -0.25)], { time: 'night' })([on('spark_out', -0.44, 0.5, { from: 'above', mood: 'surprise', size: 1.2 })], [it('gold_drop', -0.42, 0.74)]),
    },
    {
      text: 'El Nimodo juntó todas sus fuerzas, se infló como una [nube|cloud] y tapó la [ventana|window] entera.\n—Ni modo —dijo, con su voz más dulce—. Lo intentaste mucho. Ya nadie te puede pedir más.\nChispa temblaba en el suelo, casi apagada.',
      scene: dawn([...far({ mood: 'sad' }, { mood: 'sad' }, { mood: 'sad' }), on('nimodo', 0.46, -0.4, { y: 0.72, size: 1.5, does: 'talk', mood: 'sleepy' }), on('spark_out', 0.12, 0.7, { mood: 'sad', does: 'sad', size: 1.1 }), on('fox', -0.36, 0.6, { look: 'right', mood: 'sad' })]),
    },
    {
      text: 'Las niñas no podían levantarse a ayudarla ni cantarle la canción de cuna, porque la gripa les había dejado un hilito de voz. Solo les quedaba una cosa, y la hicieron.\n—¡Voltea! —le gritó {b}, con lo que le quedaba de [garganta|throat]—. ¡Mira el [piso|floor]!\nChispa volteó.',
      scene: dawn([...far({ does: 'cheer', mood: 'happy' }, { does: 'talk', mood: 'happy', y: 0.24 }, { does: 'cheer', mood: 'happy' }), on('nimodo', 0.46, -0.4, { y: 0.72, size: 1.5, mood: 'sleepy' }), on('spark_out', 0.24, 0.7, { look: 'left', mood: 'surprise', size: 1.1 }), on('fox', 0.7, 0.56, { look: 'left' })], [it('gold_drop', -0.1, 0.72), it('gold_drop', -0.44, 0.64)]),
    },
    {
      text: 'Cada vez que se había caído esa noche, había dejado una marquita dorada, chiquita, como una [gota de miel|drop of honey].',
      scene: dawn([...far(), on('nimodo', 0.46, -0.4, { y: 0.72, size: 1.4, mood: 'sleepy' }), on('spark_out', 0.34, 0.66, { look: 'left', does: 'think', mood: 'surprise', size: 1.2 })], [it('gold_drop', 0.0, 0.74, { size: 1.7 }), it('gold_drop', -0.38, 0.68, { size: 1.5 }), it('gold_drop', -0.74, 0.58, { size: 1.3 })]),
    },
    {
      text: 'Había una junto a la cama de {a}, otra a un paso, otra a medio cuarto, otra pegada a la [ventana|window], otra en la [maceta|flowerpot] y la última allá abajo, en el pasto. Cada una estaba más lejos que la anterior.',
      scene: dawn([...far({ does: 'talk', mood: 'happy' }, { mood: 'happy' }, { mood: 'happy' }), on('spark_out', 0.4, 0.72, { look: 'left', mood: 'happy', size: 1.1 })], [it('gold_drop', -0.74, 0.4, { size: 1.2 }), it('gold_drop', -0.44, 0.56, { size: 1.2 }), it('gold_drop', -0.06, 0.6, { size: 1.2 }), it('gold_drop', 0.46, 0.1, { size: 1.2 }), it('gold_drop', 0.34, -0.74, { y: 1.46, size: 0.9 })], 'sparkles'),
    },
    {
      text: '—Esas no son caídas —dijo {a}—. Ese es tu [camino|path]. Mira hasta dónde llegaste.\nChispa lo miró completo, desde la primera gota hasta la última. Algo se le encendió por dentro que ya no parpadeaba. Era la primera vez que se sentía [orgullosa|proud] de sí misma.',
      scene: dawn([...far({ does: 'talk', mood: 'happy' }, { does: 'cheer', mood: 'happy' }, { does: 'cheer', mood: 'happy' }), on('spark', 0.32, 0.66, { does: 'cheer', mood: 'happy', size: 1.4 }), on('fox', 0.74, 0.5, { look: 'left', does: 'cheer', mood: 'happy' })], [it('gold_drop', -0.74, 0.4, { size: 1.2 }), it('gold_drop', -0.44, 0.56, { size: 1.2 }), it('gold_drop', -0.06, 0.62, { size: 1.2 })], 'lights'),
    },
    {
      text: 'Subió.\nPasó a través del Nimodo como un cerillo a través del [humo|smoke]. *Uno, dos, tres*, contaban las niñas desde la cama, *veinte, treinta, cuarenta*, hasta que la estrellita fue un punto firme en el último pedazo oscuro del cielo, justo antes de que saliera el [sol|sun].',
      scene: place('clouds', [], { time: 'sunset' })([on('spark', 0.06, -0.1, { y: 1.35, does: 'cheer', mood: 'happy', size: 1.35 }), on('nimodo', 0.1, 0.3, { size: 0.9, mood: 'surprise', does: 'surprise' })], [it('gold_drop', -0.7, 0.4, { size: 1.2 }), it('gold_drop', -0.46, 0.1, { y: 0.4, size: 1.1 }), it('gold_drop', -0.26, -0.1, { y: 0.85, size: 1 })], 'lights'),
    },
    // ── 6. Una estrella nueva ──
    {
      text: 'Del Nimodo quedó una [pelusa|fluff] gris en el piso. La abuela, que entraba con el [caldo|soup] de las seis, la vio, no preguntó nada y la barrió para afuera.\n—En esta casa no se guarda mugre —dijo.',
      scene: room([...inBed({ mood: 'happy' }, { mood: 'happy' }, { mood: 'happy' }), on('abuela', -0.32, 0.64, { look: 'right', does: 'push' }), on('nimodo', 0.36, 0.74, { size: 0.4, mood: 'sad' })], [it('broom', 0.0, 0.74), it('soup_bowl', -0.72, 0.7)]),
    },
    {
      text: 'Al rato llegó {papa} con el termómetro.\n—Sin [fiebre|fever]. Las tres. —Y arrugó la frente—. ¿Y ustedes por qué traen cara de desveladas?\n—Tres por siete, veintiuno. Tres por ocho, veinticuatro. Tres por nueve, [veintisiete|twenty-seven] —contestó {b} de corrido.',
      scene: room([...inBed({ mood: 'sleepy' }, { does: 'talk', mood: 'happy' }, { mood: 'sleepy' }), on('papa', -0.34, 0.64, { look: 'right', does: 'think' })], [it('thermometer', -0.02, 0.76), it('sums', 0.36, 0.66, { size: 1.2 })]),
    },
    {
      text: '{a} tomó el frasco del [jarabe|syrup] y leyó la etiqueta en voz alta, completa, con todo y las palabras largas. {c} alcanzó la [guitarra|guitar], puso los dedos donde nunca le salía, y el acorde sonó. Chueco y bajito, pero sonó.',
      scene: room([...inBed({ does: 'talk', mood: 'happy' }, { does: 'cheer', mood: 'happy' }, { does: 'dance', mood: 'happy' }), on('papa', 0.02, 0.66, { look: 'right', does: 'nod', mood: 'surprise' })], [it('syrup', -0.58, 0.64, { size: 1.3 }), it('guitar', 0.58, 0.62, { size: 1.25 })], 'notes'),
    },
    {
      text: '{Mama} se quedó en la puerta con la [boca|mouth] abierta.\n—Estoy muy [orgulloso|proud] de ustedes —dijo {papa}.\n—Nosotras también —dijo {b}.\nY era cierto. Lo mejor de todo es que no necesitaron que nadie se los dijera primero.',
      scene: room([...inBed({ does: 'cheer', mood: 'happy' }, { does: 'talk', mood: 'happy' }, { does: 'cheer', mood: 'happy' }), on('papa', -0.33, 0.66, { does: 'cheer', mood: 'happy' }), on('mama', 0.33, 0.66, { does: 'surprise', mood: 'surprise' })], [], 'hearts'),
    },
    {
      text: 'Esa noche, ya sin gripa, las tres se asomaron a la [ventana|window]. Arriba había una [estrella nueva|new star], chiquita, bien prendida. Parpadeó tres veces, una por cada niña, y después se quedó quieta, brillando sin apagarse.',
      scene: place('bedroom', [it('sick_bed', -0.66, -0.2, { size: 0.86, color: PINK })], { time: 'night' })([on('a', 0.1, 0.1, { look: 'back', mood: 'happy' }), on('b', 0.46, 0.26, { look: 'back', mood: 'happy' }), on('c', 0.82, 0.1, { look: 'back', mood: 'happy' }), on('spark', 0.52, -0.78, { y: 1.72, size: 0.8, mood: 'happy' })], [], 'sparkles'),
    },
    {
      text: 'A lo lejos pasó la voz de Eco, haciendo su ronda por los dos [mundos|worlds]:\n*{a}… {b}… {c}… {fox}… y Chispa.*\nY entonces sí, todo el mundo durmió tranquilo.',
      scene: place('town', [], { time: 'night' })([on('echo', -0.1, -0.1, { y: 1.0, does: 'talk', mood: 'happy' }), on('spark', 0.62, -0.2, { y: 1.75, mood: 'happy' })], [it('name_bird', -0.68, 0.0, { y: 1.6, color: '#FFE08A' }), it('name_bird', 0.5, 0.4, { y: 0.8, color: '#A9E4FF' })], 'stars'),
    },
  ],
  quiz: [
    { ask: '¿En qué cuenta se atoraba {b}?', right: 'Tres por siete', wrong: ['Dos por dos', 'Cinco por uno'], page: 4 },
    { ask: '¿Qué no le salía a {c}?', right: 'Un acorde de la guitarra', wrong: ['Un dibujo', 'Una voltereta'], page: 6 },
    { ask: '¿Qué tiene que aprender Chispa antes del amanecer?', right: 'A sostener su luz', wrong: ['A patinar', 'A leer en voz alta'], page: 11 },
    { ask: '¿A qué se parece el Nimodo?', right: 'A una almohada vieja', wrong: ['A un dragón', 'A una maceta'], page: 14 },
    { ask: '¿Cómo aprendió {c} a tocar canciones enteras?', right: 'De poquito en poquito', wrong: ['En un solo día', 'Con un truco de magia'], page: 20 },
    { ask: '¿Qué come el Nimodo?', right: 'Rendiciones', wrong: ['Errores', 'Caldo de pollo'], page: 26 },
    { ask: '¿Qué dejaba Chispa cada vez que se caía?', right: 'Una marquita dorada', wrong: ['Una pluma', 'Un agujero'], page: 31 },
    { ask: '¿Qué eran esas caídas, según {a}?', right: 'Su camino', wrong: ['Mala suerte', 'Un juego'], page: 33 },
    { ask: '¿Cuánto dijo {b} al final que es tres por siete?', right: 'Veintiuno', wrong: ['Veinticuatro', 'Quince'], page: 36 },
    { ask: '¿Qué vieron las tres por la ventana?', right: 'Una estrella nueva', wrong: ['Una nube gris', 'Una zorra'], page: 39 },
  ],
};
