import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 5: the winter of the broken mirrors. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_espejos_rotos: StoryBody = {
  id: 'lu_espejos_rotos',
  theatre: true,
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
      text: 'Aquel invierno {c} cumplió quince años y descubrió que tener quince es vivir parada en un puente: demasiado grande para los juegos de sus primas, demasiado chica para la sobremesa de los grandes.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{a} y {b} tenían siete años y ninguna duda sobre nada. {c} tenía quince y dudas sobre todo.\nFue ella, la que siempre notaba las cosas, quien notó la primera grieta.\nApareció en el espejo del baño, delgadita como un cabello.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'A la mañana siguiente había otra en el espejo del pasillo. Y el jueves, {fox} bajó las escaleras sin patinar y sin chocar con la pata de la mesa, y eso asustó a todos más que cualquier grieta.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Están rompiendo las puertas —dijo el zorro de cristal, muy bajito—. En Lunaria había un espejo por cada casa donde alguna vez cruzó un niño. Quedan cuatro.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Alguien los quiebra uno por uno, de noche. Le dicen el Rompeespejos. Camina con una bandada de cuervos hechos de humo… y viene por el nuestro.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Nadie tuvo que explicar lo que eso significaba. Si el Espejo de Luna se rompía, se acababan los jueves. La abuela y Alba volverían a decirse buenas noches a través de una puerta cerrada, esta vez para siempre.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 2. Una misión no tan secreta ──
    {
      text: 'Esa noche, mientras la casa dormía, {c} se levantó. Hay cosas que una quiere arreglar sola cuando tiene quince años.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'El problema era que el espejo solo se abría con las manos de las gemelas, de modo que su misión secreta empezó despertando a dos niñas de siete años, lo cual no tiene nada de secreto.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Vamos contigo —dijo {a}, ya con un zapato puesto.\n—Eso no se discute —dijo {b}, con el otro.\nCruzaron las tres de la mano, con {fox} adelante.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 3. Lunaria de invierno ──
    {
      text: 'Lunaria estaba de invierno. Caía una nieve gris que no hacía ruido, la luna enorme se escondía detrás de las nubes y las luciérnagas dormían apretadas en los huecos de los árboles.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'De algunas ramas colgaban marcos vacíos, espejos rotos que ya no reflejaban nada, ni siquiera la nieve.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Lo encontraron a la orilla del río que fluye hacia arriba, que ahora era una cinta de hielo detenida en el aire.\nEra un muchacho. Tendría la edad de {c}, ni un año más.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Llevaba un abrigo oscuro demasiado largo, el pelo sobre los ojos y un cuervo de humo dormido en el hombro. Estaba de rodillas frente a un marco roto, y a su alrededor, en la nieve, brillaban cientos de pedazos de espejo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Es el malo —susurró {a}.\n—Es clarísimo que es el malo —susurró {b}.\n{c} no dijo nada, porque estaba notando cosas. Notó que el muchacho no rompía nada: intentaba juntar los pedazos, uno con otro, como un rompecabezas que no sale.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Notó que tenía los dedos llenos de cortaditas vendadas con tiras de su propia bufanda. Y notó que, al cambiar de postura, movió la rodilla con cuidado para no aplastar a una luciérnaga dormida.\nLos malos de verdad no cuidan luciérnagas.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 4. El muchacho de los pedazos ──
    {
      text: '—No se acerquen —dijo él, sin voltear—. Den la vuelta y crucen a su casa mientras todavía tengan por dónde.\n—¡Tú rompes los espejos! —le gritó {a}.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Sí.\n—¿Por qué? —preguntó {c}.\nEl muchacho se puso de pie. Tenía los ojos cansados de alguien que lleva mucho tiempo sin dormir en su cama.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Porque las puertas se rompen solas. Sin avisar. La mía se rompió conmigo adentro. —Señaló el marco vacío—. Crucé en otoño, desde una casa junto al mar. Oí un crujido a mi espalda y ya no hubo regreso. Llevo aquí todo el invierno. —Apretó los puños—.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Así que prefiero romperlas yo, vacías, a que se rompan con alguien de este lado. Nadie más se va a quedar atrapado. Nadie. Y de cada una me llevo un pedazo, por si alguno le queda al mío. Ninguno le queda.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Los cuervos de humo giraron sobre su cabeza. Las gemelas se pegaron a {fox}.\n{c} dio un paso al frente.\n—¿Cómo te llamas?\nÉl tardó en contestar, como si tuviera que buscar la respuesta muy adentro.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Aquí nadie me lo había preguntado. —Y después—: {boy}.\n—Yo soy {c}. Y el último espejo es el nuestro. Si quieres romperlo, vas a tener que pasar por encima de mí.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—No quiero pasar por encima de ti —dijo {boy}, y se puso tan rojo que hasta el cuervo del hombro volteó a verlo.\n{a} miró a {b}. {b} miró a {a}. Las gemelas no necesitaban palabras, y lo que se dijeron sin palabras fue: *ay, no*.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Te propongo un trato —dijo {c}, que por suerte tenía la cara fría de nieve y no se le notaba nada—. Dame hasta que salga la luna. Si para entonces tu espejo está arreglado, dejas el nuestro en paz.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Lo he intentado cien veces. Los pedazos no pegan.\n{c} se subió la manga. En la muñeca llevaba, desde hacía años, un hilo de plata que brillaba solo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Es que no hay que pegarlos. Hay que coserlos. Y yo conozco a alguien.\nJuntaron los pedazos en el abrigo de {boy} y echaron a andar.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 5. Al mismo paso ──
    {
      text: 'El Bosque de los Susurros no perdió el tiempo con las niñas. Fue directo por el muchacho.\n*Nadie te está buscando*, dijeron los árboles. *Ya te olvidaron. Ya colgaron otro espejo en tu lugar.*',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{boy} se detuvo. Los cuervos se le arremolinaron encima como una tormenta chiquita. {c} conocía ese bosque y conocía esa cara, porque una vez había sido la suya.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—A mí me dijeron que sobraba —le contó—. Los árboles repiten miedos, no verdades. Ven.\nLe ofreció la mano. Él la miró un segundo, como se mira algo que puede romperse, y la tomó. El bosque se calló.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Luego vino el Puente de Niebla, el que solo sostiene a quienes caminan exactamente al mismo paso. Las gemelas cruzaron primero, contando en voz alta. Detrás entraron {c} y {boy}, y no contaron, ni cantaron, ni palmearon nada.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Caminaron y ya. La niebla los sostuvo como piedra.\n—Eso —dijo {fox} desde la otra orilla, con los ojos redondos— yo no lo había visto nunca.\n—Cállate, {fox} —dijo {c}, con las orejas calientes.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 6. Hilo de plata ──
    {
      text: 'La Tejedora los recibió en su cueva, que ahora tenía luz de luna hasta el fondo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Extendió los pedazos sobre su telar, tomó el hilo de plata y cosió toda la noche, puntada por puntada, hasta que el espejo de {boy} quedó entero, cruzado de costuras brillantes como una telaraña con rocío.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Pero el cristal se quedó oscuro.\n—Está cosido, no despierto —dijo la Tejedora—. Una puerta necesita saber a dónde abrir. Necesita que alguien llame desde el otro lado.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Entonces no va a abrir —dijo {boy}, con una voz que daba frío—. Nadie me llama.\nFue entonces cuando una sombra de plata llenó la entrada de la cueva. Era Eco, el Pregonero, que andaba en su ronda.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Hay un nombre —dijo— que oigo todas las noches desde el otro lado del mar. Lo dicen dos voces: una de señora y una vocecita chica. Lo dicen frente a un marco vacío, con la lámpara encendida. Nunca supe de quién era. *{boy}*, dicen. *{boy}.*',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'El muchacho se tapó la cara con las manos vendadas. Su mamá. Su hermanita. Todo el invierno.\n—Los nombres pesan más cuando se dicen entre muchos —dijo {b}—. Nosotras sabemos.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Y lo dijeron: las gemelas, {c}, {fox}, la Tejedora y Eco con su voz enorme. *{boy}. {boy}. {boy}.* Y del otro lado, muy lejos, dos voces contestaron lo mismo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'El cristal se encendió. Detrás de las costuras apareció un cuarto con una lámpara prendida y una señora dormida en una silla, esperando.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{boy} silbó, y los cuervos de humo levantaron el vuelo.\n—Lleven cada pedazo a su marco —les ordenó—. La Tejedora los va a coser todos. —Luego miró a {c}, y se le acabaron las órdenes—. Si cruzo, ya no te vuelvo a ver.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Eso no lo sabes —dijo ella.\nÉl buscó en el bolsillo del abrigo y le puso algo en la palma: un pedacito de espejo, el más pequeño, con las orillas ya gastadas de tanto cargarlo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Este no encajó en ningún lado. Creo que era para ti. —Sonrió por primera vez, apenas, de lado—. Adiós, chica de la tercera luna.\nY cruzó.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 7. Un casi ──
    {
      text: 'Volvieron a casa antes del amanecer. Las grietas de los espejos habían desaparecido, y en la cama las gemelas cantaban bajito:\n—{c} tiene nooovio…\n—No es mi novio.\n—Caminaron al mismo paso —dijo {b}.\n—Sin contar —dijo {a}.\n—Duérmanse.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Se durmieron. {c} no. Fue a la ventana y puso el pedacito de espejo bajo la luz de la luna. No reflejó su cara. Mostró, muy lejos, una ventana junto al mar, una lámpara encendida y un muchacho que levantaba la mano.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{c} levantó la suya.\nNo era un final. Era apenas un casi, y a los quince años un casi es muchísimo.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Afuera pasó la voz de Eco, haciendo su ronda por los dos mundos:\n*{a}… {b}… {c}… {fox}… y {boy}.*\nY entonces sí, todo el mundo durmió tranquilo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
  ],
  quiz: [],
};
