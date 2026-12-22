import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 3: the whole family, and the one who ate names. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_traganombres: StoryBody = {
  id: 'lu_traganombres',
  theatre: true,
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
      text: 'En casa de la abuela, los secretos duraban poco.\nTodo el verano, {a}, {b} y {c} habían subido al desván "a ordenar".',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{bro}, el hermano mayor, las miraba por encima de su teléfono:\n—Ustedes tres traman algo.\nUna noche, a mitad de la cena, la respuesta bajó rodando por las escaleras.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Un zorro. Un zorro de cristal, transparente como el hielo, que patinó por el pasillo, chocó con la pata de la mesa e hizo volar la jarra de agua.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{Mama} se levantó de un brinco. {Papa} atrapó la jarra en el aire. {bro} se quedó con el tenedor a medio camino de la boca.\n—¡Fai! —gritaron las tres niñas al mismo tiempo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¡Ya no me llamo Fai! —jadeó el zorro—. Cuando un zorro de Lunaria encuentra una familia, estrena nombre nuevo. Ahora me llamo {fox}. Bueno… me llamaba. ¡Me lo quieren quitar! ¡Miren!',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Levantó la cola: la puntita ya no brillaba. Se estaba volviendo gris y borrosa, como un dibujo a medio borrar.\n—Es el Traganombres —explicó, temblando—. Se está tragando los nombres de Lunaria, uno por uno.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Y cuando pierdes tu nombre, los demás te olvidan. Y cuando todos te olvidan… desapareces. El mío es el más nuevo y el más brillante de todos. Por eso me persigue a mí primero.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Hubo que confesarlo todo: el espejo, las dos lunas, el Coleccionista, la Tejedora. Las niñas hablaban una encima de la otra. {Papa} escuchaba con los brazos cruzados y una ceja cada vez más alta.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—A ver si entendí. ¿Hay un mundo mágico arriba de esta casa y me entero hoy? —Se puso de pie—. ¿Qué necesitas, zorro?',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—A todos —dijo {fox}—. Esta vez, a todos. Hay cosas que ni tres niñas valientes pueden arreglar solas.\n—Yo ya estoy grande para cuentos —dijo {bro}.\nNadie le contestó, pero {mama} ya le estaba pasando su chamarra.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 2. Todos de la mano ──
    {
      text: 'Subieron al desván en fila. Frente al espejo, {mama} se quedó muy quieta, mirando las lunas de plata del marco como quien saluda a alguien después de mucho tiempo. Nadie lo notó. Casi nadie: {c} sí.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Todos de la mano —ordenó {a}—. Las puertas mágicas se abren con magia, pero se cruzan con manos.\nLas gemelas tocaron las lunas, el cristal onduló como agua, y la cadena completa pasó al otro lado. {Papa} cruzó al final:\n—Yo cierro la puerta.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Lunaria estaba enferma de gris. Había manchas de silencio por todas partes: luciérnagas parpadeando transparentes, un río detenido a media subida porque ya no recordaba hacia dónde fluía.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'En el camino encontraron a la Tejedora, tejiendo a toda velocidad redes de plata para atrapar los nombres al vuelo antes de que el Traganombres los alcanzara, y al Coleccionista, que los iba guardando en sus frascos.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Antes guardaba estrellas por soledad —dijo el gigante—. Ahora guardo nombres por amor. Pero no damos abasto. Dense prisa.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 3. Los miedos de los grandes ──
    {
      text: 'El Bosque de los Susurros los dejó pasar casi a todos en paz. A los grandes, no. Los árboles fueron directo por {papa}:\n*No vas a poder protegerlos de todo*, susurraban. *Un día van a crecer.*',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Las niñas se quedaron heladas. ¿Los papás también tenían miedos? {Papa} se detuvo, respiró hondo y lo dijo él mismo, en voz alta, antes que los árboles:\n—Es verdad. No voy a poder protegerlos de todo. Por eso les enseño a ser valientes.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y el bosque, que solo sabe repetir lo que uno esconde, se quedó sin nada que decir.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'A {mama} le susurraron: *van a crecer y ya no te van a necesitar*. Ella sonrió:\n—Ojalá. Para eso los estamos criando. Pero volver, van a volver siempre.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Solo {bro} escuchó el suyo en silencio —*te crees muy grande y te vas a quedar fuera de todo*— y no dijo nada. Apretó el paso.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 4. La canción completa ──
    {
      text: 'En el Puente de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso, seis personas eran demasiadas: al primer intento la niebla se abrió y {bro} alcanzó a jalar a {c} por el brazo justo a tiempo. Entonces {mama} empezó a cantar.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La canción de cuna. Completa. La mitad de {a}, la mitad de {b} y, por encima, la armonía de {c}, todo en una sola voz. La niebla se endureció como piedra bajo el compás y la familia entera cruzó marchando al ritmo de la canción.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¿¡Cómo te la sabes toda!? —explotó {a} en la otra orilla.\n—¿Quién creen que encontró ese espejo primero, hace muchos veranos, cuando la abuela era la mamá y yo era la niña? —dijo {mama}, acomodándose el cabello—. ¿Y quién creen que le enseñó a cada gemela su mitad?',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—¿Por qué solo una mitad a cada una? —preguntó {b}.\n—Para que la cantaran juntas.\n—Sabía que olías a conocida —murmuró {fox}.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 5. El Valle del Silencio ──
    {
      text: 'El Valle del Silencio empezaba donde morían los sonidos. Los pasos dejaron de sonar.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Ahí, en el fondo, estaba el Traganombres: enorme, gris, sin forma fija, todo boca y dos ojos tristes, y dentro de él flotaban débilmente los nombres tragados, como peces de luz en agua turbia.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Al ver a {fox}, se lanzó.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La familia se cerró como un muro alrededor del zorro, y todos gritaron a la vez:\n—¡{FOX}!',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'El Traganombres frenó en seco, como si le hubieran lanzado una piedra enorme. Porque hay un secreto que él conocía mejor que nadie: un nombre dicho por muchas voces que lo quieren pesa demasiado para tragárselo.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Volvieron a gritarlo, y con cada voz el monstruo se hacía más chico, hasta que se quedó en un rincón, llorando sin ruido.\n{b}, que sentía lo que otros no veían, se acercó despacio.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¿Por qué te los comes?\n—Todos tienen —dijo una voz como un eco vacío—. Hasta el zorro tiene dos. Un nombre no te lo puedes poner solo. Alguien te lo tiene que dar. A mí nadie me dio ninguno.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 6. Un nombre para Eco ──
    {
      text: 'Se hizo un silencio largo. Y entonces habló el que menos había hablado en todo el viaje.\n{bro} dio un paso al frente, se aclaró la garganta y dijo:\n—Yo te doy uno. Te llamas Eco. Porque guardaste todas esas voces… y ahora las vas a devolver.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Para que un nombre pese, hay que repetirlo. Y la familia entera lo repitió, uno por uno: *Eco. Eco. Eco. Eco. Eco. Eco.* Con cada voz, el gris se fue volviendo plata.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Eco abrió la boca, y todos los nombres robados salieron volando como pájaros de luz, cada uno directo de regreso a su dueño. La cola de {fox} volvió a brillar entera, más que nunca.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Desde ese día, Eco es el Pregonero de Lunaria: recorre el mundo de punta a punta diciendo los nombres de todos en voz alta, para que nadie, nunca jamás, vuelva a ser olvidado.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La luna los devolvió al desván con su rayo de plata, justo a tiempo: la cena seguía tibia, porque en Lunaria caben aventuras enteras entre la sopa y el postre. Y al pasar frente al espejo, los seis se detuvieron de golpe.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'En el marco de plata ya no había tres lunas. Había seis, talladas en ronda alrededor del cristal —dos gemelas, una prima, un hermano, un papá y una mamá—, girando juntas como una pequeña constelación de familia.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y a veces, muy de noche, cuando alguno de ellos no puede dormir, se alcanza a oír lejísimos una voz que pasa diciendo nombres:\n*{a}… {b}… {c}… {bro}… {pa}… {ma}… {fox}…*\nY entonces sí, todo el mundo duerme tranquilo.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
  ],
  quiz: [],
};
