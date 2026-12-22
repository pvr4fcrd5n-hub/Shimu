import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 1: the mirror in the attic and the giant who kept the stars. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_espejo: StoryBody = {
  id: 'lu_espejo',
  theatre: true,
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
      text: 'En el pueblo de Valle Escondido vivían dos gemelas idénticas: {a} y {b}. Tan idénticas eran que ni su propia madre podía distinguirlas cuando dormían.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Pero despiertas, nadie las confundía jamás: {a} trepaba a los árboles más altos y hablaba con la velocidad de un colibrí; {b} coleccionaba palabras bonitas en una libreta y podía pasar una hora entera mirando cómo la lluvia dibujaba caminos en la ventana.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Compartían, eso sí, algo que nadie más entendía. No necesitaban hablar para saber lo que pensaba la otra. Si a {a} le dolía la rodilla, {b} se la frotaba sin darse cuenta.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Si {b} tenía una idea, {a} la decía en voz alta antes de que su hermana abriera la boca.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Todo comenzó el verano en que la abuela les pidió ordenar el desván.\nEntre baúles polvorientos y sombreros de otro siglo, encontraron un espejo cubierto con una sábana blanca. El marco era de plata vieja, con dos lunas talladas que se miraban frente a frente.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{a} lo tocó primero: nada. {b} lo intentó después: nada. Pero cuando las dos apoyaron la mano al mismo tiempo, una en cada luna, el cristal onduló como el agua de un estanque.\n—¿Estás pensando lo que yo estoy pensando? —preguntó {a}.\n—Siempre —respondió {b}.\nY cruzaron.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 2. Un cielo violeta ──
    {
      text: 'Del otro lado no había desván. Había un cielo violeta con una luna enorme que no se ponía jamás, ríos que fluían hacia arriba y luciérnagas del tamaño de manzanas. Un letrero de madera torcida decía: *Bienvenidas a Lunaria*.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Pero algo andaba mal. Mientras caminaban, una estrella se apagó sobre sus cabezas. Luego otra. Y otra más, como velas sopladas por un viento invisible.\n—Se las lleva el Coleccionista de Luces —dijo una voz.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Era un zorro hecho de cristal, transparente como el hielo, que se presentó como Fai. —Vive en la torre del acantilado. Atrapa las estrellas en frascos porque cree que así nunca estará solo. No entiende que un cielo sin estrellas nos deja solos a todos.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Pues vamos a hablar con él —dijo {a}, que ya estaba caminando.\n—Pues vamos a *pensar* cómo hablar con él —dijo {b}, alcanzándola.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 3. El bosque y el puente ──
    {
      text: 'El camino a la torre cruzaba primero el Bosque de los Susurros, donde los árboles repiten en voz baja los miedos de quien pasa.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{a}, que nunca le temía a nada, escuchó su propio miedo por primera vez: *¿y si un día {b} y yo dejamos de entendernos?* Le temblaron las piernas.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Fue {b} quien la tomó de la mano y le susurró más fuerte que todos los árboles juntos: —Eso no va a pasar ni en mil años. —Y el bosque se quedó callado.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Después venía el Puente de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso. Un pie fuera de ritmo y la niebla se abre.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Las gemelas se miraron, respiraron juntas y avanzaron: un, dos, un, dos, como un solo corazón con cuatro pies. Fai cruzó montado en los hombros de {a}, con los ojos cerrados.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 4. La torre del Coleccionista ──
    {
      text: 'La torre del Coleccionista brillaba desde lejos, y al entrar entendieron por qué: miles y miles de frascos llenos de estrellas cubrían las paredes del suelo al techo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'En el centro, encorvado sobre una mesa, había un gigante de barba gris que envolvía con cuidado su estrella más reciente.\nNo parecía malvado. Parecía triste.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Vienen a quitármelas —dijo sin voltear—. Todos quieren quitarme mis luces. Son lo único que me acompaña.\n{a} apretó los puños, lista para discutir. Pero {b} sintió lo que {a} no veía: aquel gigante nunca había tenido con quién compartir el cielo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Le hizo una seña a su hermana, y {a} —que entendía a {b} sin palabras— entendió.\nEntonces hicieron lo único que sabían hacer perfectamente juntas.\nCantaron la canción de cuna que su madre les cantaba de pequeñas.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Era una canción extraña: {a} solo se sabía la primera mitad de la melodía y {b} solo la segunda, de modo que la canción únicamente existía completa cuando las dos la cantaban.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Una voz recogía a la otra, la trenzaba, la devolvía. La torre entera se llenó de esa música que ninguna de las dos podía hacer sola.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'El gigante dejó el frasco sobre la mesa. Dos lágrimas enormes le rodaron por la barba.\n—Eso —murmuró— es lo que yo quería guardar en los frascos. Y no cabe en ningún frasco.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 5. Polvo de estrella ──
    {
      text: 'Uno por uno, abrió los tapones. Las estrellas salieron volando como abejas doradas, subieron por la ventana y se acomodaron de nuevo en el cielo de Lunaria, que se encendió completo por primera vez en años.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Fai, el zorro de cristal, se enroscó a los pies del gigante:\n—Yo me quedo contigo —dijo—. Las estrellas se ven mejor acompañado.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'La luna, agradecida, envolvió a las gemelas en un rayo de plata y las depositó de vuelta en el desván de la abuela, justo donde la sábana blanca yacía en el suelo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—¿Lo soñamos? —preguntó {a}.\n{b} metió la mano en su bolsillo y sacó un pedacito de luz que latía como un corazón diminuto: polvo de estrella.\nNo lo habían soñado.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Desde esa noche, el espejo sigue en el desván, quieto y ordinario para cualquiera que lo toque. Pero cuando {a} y {b} apoyan la mano al mismo tiempo, una en cada luna de plata, el cristal ondula como el agua…\n…y Lunaria espera.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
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
