import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 6: three beds, a flu, and a star that kept falling. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_estrella: StoryBody = {
  id: 'lu_estrella',
  theatre: true,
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
      text: 'La gripa llegó un lunes y se llevó a las tres de un solo estornudo.\nPrimero cayó {a}, luego {b} (las gemelas hacían todo juntas, hasta enfermarse) y al final {c}, que se había pasado dos días diciendo "a mí no me da".',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{Mama} juntó las tres camas en un mismo cuarto. La abuela subía caldo de pollo cada tres horas. {Papa} pasaba con el termómetro y dictaba la ley de la casa:\n—Con fiebre no se cruzan espejos. Punto.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Así que ahí estaban las tres, con la nariz roja, la voz ronca y un humor de perros, porque además de la gripa cada una cargaba su propio coraje.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{b} tenía el cuaderno de matemáticas abierto en la tabla del tres. Siempre se atoraba en el mismo lugar: tres por siete.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{a} tenía un libro que no quería abrir, porque el viernes le tocaba leer en voz alta frente al salón y se le trababan las palabras largas.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y {c} tenía la guitarra arrinconada desde hacía una semana, por culpa de un acorde que nunca le sonaba, por más que apretara las cuerdas.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Yo no nací para las tablas —dijo {b}, cerrando el cuaderno.\n—Ni yo para leer —dijo {a}.\n—Ni yo para la guitarra —dijo {c}.\nY las tres se taparon hasta la nariz.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 2. La estrella que no quería intentar ──
    {
      text: 'A medianoche, algo tronó en el desván.\nDespués se oyó un *toc, toc, toc* bajando las escaleras, como una canica muy grande.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'La puerta del cuarto se abrió sola, una luz entró rebotando por el piso, dio dos botes en la alfombra y aterrizó en la cama de {a}.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Era una estrella. Chiquita, del tamaño de una naranja, tibia como un pan recién hecho. Brilló un segundo y se apagó. Brilló otro segundo y se apagó otra vez, igual que un foco flojo.\nDetrás de ella entró {fox}, patinando y sin aliento.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¡No la dejen salir! Se llama Chispa. Es una estrella nueva. En Lunaria, las estrellas nuevas tienen hasta el amanecer de la noche más larga del invierno para aprender a sostener su luz y subir al cielo. Esa noche es hoy. Y Chispa lleva toda la semana cayéndose.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Me caí del cielo, me caí del espejo y me caí de las escaleras —dijo la estrella, con una vocecita de campana—. Ya no quiero intentar. Yo no nací para brillar.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Las tres niñas se miraron. Esa frase les sonaba conocida.\n—Hay algo peor —dijo {fox}, mirando hacia la puerta—. La viene siguiendo el Nimodo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 3. El Nimodo ──
    {
      text: 'Entró sin hacer ruido. No tenía dientes ni garras. Era una cosa gris y blandita, como una almohada vieja, y eso era lo peligroso: daban ganas de recargarse en ella. Hablaba con una voz suave de cobija caliente.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Ni modo —dijo—. Hay estrellas que brillan y estrellas que no. Acuéstate, chiquita. Deja de intentar. Descansar es más rico.\nChispa se apagó un poquito más, y el Nimodo creció un poquito más.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Después volteó hacia las camas.\n—Ni modo, {b}. Las tablas no son lo tuyo. Ni modo, {a}, hay niñas que leen bonito y tú eres de las otras. Ni modo, {c}, ese acorde es para gente con talento.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Con la fiebre y el cansancio, las tres estuvieron a punto de decirle que sí. El Nimodo ya ocupaba medio cuarto.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 4. De poquito en poquito ──
    {
      text: 'Fue {c}, la que siempre notaba las cosas, quien notó algo en su propia mano. Se miró las yemas de los dedos y luego se sentó en la cama.\n—Chispa, ven. Toca aquí.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'La estrella le rozó los dedos. Estaban duros, con callitos.\n—Esto no lo tenía en septiembre —dijo {c}—. En septiembre me dolía tocar una sola cuerda. Hoy toco canciones enteras.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'No me di cuenta de cuándo pasó, porque pasó de poquito en poquito. —Miró al Nimodo—. Y un acorde que no sale todavía no es un acorde que no va a salir.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'El Nimodo se encogió del tamaño de un sillón.\n—¿Cuánto aguantas prendida? —le preguntó {b} a la estrella.\n—Un segundo.\n—Hazlo. Nosotras contamos.\nChispa apretó los ojos y brilló.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Uno… —contaron las tres, con sus voces roncas. Se apagó.\n—Otra vez.\n—Uno… dos… —Se apagó.\n—¡Ya fueron dos! —gritó {a}—. ¡Hace rato era uno!\n—No sirve de nada —susurró el Nimodo—. Dos segundos no son un cielo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Pero son más que uno —dijo {b}, y abrió su cuaderno—. Mira, yo también. Tres por cinco, quince. Tres por seis, dieciocho. Tres por siete… —Se atoró. El Nimodo sonrió. {b} respiró, contó con los dedos y lo dijo despacio—: veintiuno.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{a} abrió su libro en la página del viernes. Leyó una palabra larga, se trabó, volvió a empezar, se trabó menos. La tercera vez le salió completa.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Y así pasaron la noche más larga del invierno: tres niñas con gripa y una estrella, practicando desde la cama. Tres por siete, veintiuno. La palabra larga, otra vez. El acorde, otra vez. *Uno… dos… tres… cuatro…* Chispa se apagaba, se sacudía y volvía a prenderse.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Cada intento duraba un poquito más que el anterior, y con cada intento el Nimodo se hacía más chico, porque {fox} les explicó su secreto:\n—El Nimodo no come errores. Los errores no le saben a nada. Come rendiciones.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 5. Un camino de gotas doradas ──
    {
      text: 'Cuando el cielo empezó a ponerse azul, Chispa ya aguantaba veinte segundos.\n—¡Ahora! —dijo {fox}—. ¡Ya casi amanece!\nLa estrella voló hacia la ventana, salió… y se cayó en la maceta.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Voló otra vez. Subió hasta el techo de la casa y se cayó en el pasto.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'El Nimodo juntó todas sus fuerzas, se infló como una nube y tapó la ventana entera.\n—Ni modo —dijo, con su voz más dulce—. Lo intentaste mucho. Ya nadie te puede pedir más.\nChispa temblaba en el suelo, casi apagada.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Las niñas no podían levantarse a ayudarla ni cantarle la canción de cuna, porque la gripa les había dejado un hilito de voz. Solo les quedaba una cosa, y la hicieron.\n—¡Voltea! —le gritó {b}, con lo que le quedaba de garganta—. ¡Mira el piso!\nChispa volteó.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Cada vez que se había caído esa noche, había dejado una marquita dorada, chiquita, como una gota de miel.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Había una junto a la cama de {a}, otra a un paso, otra a medio cuarto, otra pegada a la ventana, otra en la maceta y la última allá abajo, en el pasto. Cada una estaba más lejos que la anterior.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Esas no son caídas —dijo {a}—. Ese es tu camino. Mira hasta dónde llegaste.\nChispa lo miró completo, desde la primera gota hasta la última. Algo se le encendió por dentro que ya no parpadeaba. Era la primera vez que se sentía orgullosa de sí misma.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Subió.\nPasó a través del Nimodo como un cerillo a través del humo. *Uno, dos, tres*, contaban las niñas desde la cama, *veinte, treinta, cuarenta*, hasta que la estrellita fue un punto firme en el último pedazo oscuro del cielo, justo antes de que saliera el sol.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 6. Una estrella nueva ──
    {
      text: 'Del Nimodo quedó una pelusa gris en el piso. La abuela, que entraba con el caldo de las seis, la vio, no preguntó nada y la barrió para afuera.\n—En esta casa no se guarda mugre —dijo.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Al rato llegó {papa} con el termómetro.\n—Sin fiebre. Las tres. —Y arrugó la frente—. ¿Y ustedes por qué traen cara de desveladas?\n—Tres por siete, veintiuno. Tres por ocho, veinticuatro. Tres por nueve, veintisiete —contestó {b} de corrido.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{a} tomó el frasco del jarabe y leyó la etiqueta en voz alta, completa, con todo y las palabras largas. {c} alcanzó la guitarra, puso los dedos donde nunca le salía, y el acorde sonó. Chueco y bajito, pero sonó.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '{Mama} se quedó en la puerta con la boca abierta.\n—Estoy muy orgulloso de ustedes —dijo {papa}.\n—Nosotras también —dijo {b}.\nY era cierto. Lo mejor de todo es que no necesitaron que nadie se los dijera primero.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Esa noche, ya sin gripa, las tres se asomaron a la ventana. Arriba había una estrella nueva, chiquita, bien prendida. Parpadeó tres veces, una por cada niña, y después se quedó quieta, brillando sin apagarse.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'A lo lejos pasó la voz de Eco, haciendo su ronda por los dos mundos:\n*{a}… {b}… {c}… {fox}… y Chispa.*\nY entonces sí, todo el mundo durmió tranquilo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
  ],
  quiz: [],
};
