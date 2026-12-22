import { on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cuentos de Lunaria, 4: grandma's secret, and who waited for her. Written by a family for their girls; {a}, {b}… are filled in from their save. */
// DRAFT: the words are final, the scenes are not
const here = place('lunaria');

export const lu_zorra: StoryBody = {
  id: 'lu_zorra',
  theatre: true,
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
      text: 'Después de la aventura del Traganombres, los jueves cambiaron para siempre: los jueves, {fox} cenaba con la familia.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Cruzaba el espejo al caer la tarde, bajaba las escaleras patinando —siempre chocaba con la misma pata de la mesa— y ocupaba su silla, que ya era suya, junto a {bro}.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Fue en uno de esos jueves cuando {c}, que se daba cuenta de las cosas que nadie más veía, contó lo que había descubierto.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—La abuela le habla a la puerta del desván —dijo bajito—. Todas las noches, antes de dormir, se detiene al pie de la escalera y dice: *"Buenas noches, Alba."* Todas las noches. Desde siempre, creo.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{fox} dejó de masticar. Las orejas de cristal se le pararon como antenas.\n—¿Alba? —susurró—. ¿Dijiste… *Alba*?',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'En ese momento entró la abuela con la olla del chocolate, vio siete pares de ojos mirándola fijamente, y suspiró como quien lleva cincuenta años esperando una pregunta.\n—Ay —dijo, sentándose despacio—. Ya era hora.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 2. El secreto de la abuela ──
    {
      text: 'Y contó.\n—Antes de que tu mamá fuera la niña del espejo —le dijo a {a} y a {b}—, la niña del espejo era yo. Yo lo encontré primero, hace muchísimos veranos, cuando esta casa era de *mi* abuela.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y del otro lado me esperaba una zorrita de cristal, la más brillante de todo Lunaria. Fuimos inseparables. Yo le puse su nombre: Alba, porque brillaba como el amanecer.\n—¿¡TÚ SABÍAS!? —explotó {mama}—. ¡Todos estos años! ¿Y quién crees que… ¿por qué nunca me dijiste nada cuando yo cruzaba?',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—¿Y quién crees que dejaba la sábana bien puesta, m\'ija? —dijo la abuela—. ¿Quién crees que nunca dejó que vendieran ese espejo, ni que lo bajaran, ni que lo llevaran al mercado?',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Los espejos mágicos no se cuidan solos. —Bajó la voz—. Pero yo crecí. Y los grandes a veces creemos que ya no cabemos por las puertas pequeñas. Dejé de cruzar. La vida pasó. Y nunca volví.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Se miró las manos.\n—Nunca volví, pero nunca falté: cada noche de mi vida le he dicho buenas noches. Aunque sea a una puerta.\n{fox} se bajó de la silla muy despacio.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—En Lunaria hay una leyenda —dijo—. La Zorra Gris del Mirador. Una zorra viejita que espera en la colina más alta, mirando siempre hacia el mismo punto del horizonte. Nadie sabe a quién espera.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Y nadie sabe su nombre: es el único nombre de todo Lunaria que Eco no dice nunca en sus rondas… porque no lo conoce. Ella jamás se lo dijo a nadie.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Dicen que un nombre que te dio tu familia solo se dice en familia.\nEl silencio en la cocina se podía cortar con cuchara.\n—Sigue ahí —dijo la abuela. No era pregunta.\n—Sigue ahí —dijo {fox}.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 3. La séptima luna ──
    {
      text: 'La abuela se levantó de la mesa, se quitó el delantal y lo dobló sobre la silla.\n—Pues qué esperamos.\n—¿No que estabas muy grande para cruzar espejos? —dijo {ma}, con una sonrisa que le temblaba.\n—Eso mismo dije yo —intervino {bro}—, y mírenme ahora.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Subieron al desván en fila, como siempre, pero esta vez la abuela iba adelante. Y pasó algo que no había pasado nunca: antes de que las gemelas tocaran las lunas del marco, el cristal onduló solito, ansioso, como un perro que reconoce unos pasos en la puerta.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'El espejo la reconoció primero que a nadie. Y en el marco de plata, junto a las seis lunas de la familia, apareció una séptima: a medio tallar, incompleta, brillando bajito. Como una promesa.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Todos de la mano —dijo {a}—. Las puertas mágicas se abren con magia…\n—…pero se cruzan con manos —terminó la abuela—. Esa regla la inventé yo.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 4. A paso de abuela ──
    {
      text: 'Lunaria recibió a su primera niña con el cielo lleno de estrellas. Pero el camino al Mirador pasaba por los lugares de siempre, y el Bosque de los Susurros no respeta canas. Los árboles fueron directo por ella:\n*Llegas tarde*, susurraron. *Te olvidó. La abandonaste.*',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La familia entera se tensó, lista para defenderla. No hizo falta. La abuela ni siquiera se detuvo:\n—Puede ser —dijo—. Pero más tarde llegaría mañana.\nY el bosque, que no tiene respuesta para la gente que ya se perdonó, se quedó callado.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'En el Puente de Niebla, que solo sostiene a quienes caminan exactamente al mismo paso, pasó algo nuevo: por primera vez, el puente no les pidió ir más rápido, sino más despacio.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La abuela caminaba a paso de abuela, y siete personas y un zorro ajustaron su ritmo al de ella.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '{Mama} cantó la canción de cuna más lento que nunca, como se canta a los bebés cuando ya casi se duermen, y la niebla se endureció como piedra bajo ese compás suavecito.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    // ── 5. Buenas noches, Alba ──
    {
      text: 'El Mirador era la colina más alta de Lunaria, y en la punta, recortada contra la luna enorme, había una figura pequeña de cristal nublado, gris en las orillas —gris como se había puesto la cola de {fox} cuando le querían robar el nombre—, enroscada, mirando fijo hacia el horizonte.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Justo hacia el punto exacto donde, del otro lado del mundo, estaba una puerta de desván.\n—No recibo visitas —dijo la zorra sin voltear. Su voz sonaba a vidrio viejo—. Estoy esperando a alguien.\n—¿Desde cuándo? —preguntó {b}, con un hilito de voz.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Desde siempre. Va a volver. Me lo prometió… creo. Ya casi no recuerdo su cara. Ya casi no recuerdo nada. —La zorra suspiró—. Solo sé una cosa: alguien, en algún lugar, dice mi nombre todas las noches.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Lo siento llegar, bajito, como una cobija. Un nombre susurrado de lejos no alcanza para brillar… pero alcanza para no desaparecer. Por eso sigo aquí.\nLa abuela dio un paso al frente. Le temblaban las manos, pero la voz no:\n—Buenas noches, Alba.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'La zorra se quedó inmóvil un segundo largo. Después volteó, despacito, y sus ojos nublados encontraron a la niña de hace cincuenta veranos escondida en la señora de ahora. La reconoció al instante. Los corazones no envejecen para eso.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: '—Tú creciste —dijo Alba.\n—Tú brillas igual —mintió la abuela, llorando.\n—Todavía no —dijo {a}—. Pero eso tiene arreglo. ¡Todos juntos!',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y la familia entera lo dijo, uno por uno, como habían aprendido que se hace con los nombres: *Alba. Alba. Alba. Alba. Alba. Alba. Alba.*',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Con cada voz, el gris retrocedía y el cristal se encendía, hasta que la zorrita volvió a brillar como el amanecer que le dio su nombre.\n{fox} se acercó tímido, con las orejas gachas.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: '—Disculpe… señora Alba… cuando un zorro encuentra familia, estrena nombre. Eso me enseñaron de chiquito. ¿Usted…?\n—¿Y quién crees que inventó esa costumbre, muchachito? —dijo Alba, oliéndolo con cariño—. Ven acá. Tienes los mismos bigotes de tu abuela.',
      scene: here([on('a', -0.4, 0.2), on('b', 0.5, 0.2)]),
    },
    // ── 6. Dos huellitas ──
    {
      text: 'Esa noche, la mesa de la cocina puso dos sillas más. Las dos abuelas —la de la familia y la de {fox}— tomaron chocolate caliente hasta tardísimo, contándose cincuenta años en una noche, y nadie las mandó a dormir porque a las abuelas no se les manda.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y cuando todos pasaron frente al espejo rumbo a la cama, se detuvieron de golpe, como ya era costumbre.\nLa séptima luna estaba completa. Y debajo de la ronda de lunas, recién talladas en la plata, había dos huellitas de zorro, una junto a la otra.',
      scene: here([on('a', -0.5, 0.2), on('b', 0.5, 0.2)]),
    },
    {
      text: 'Muy de noche, la voz de Eco pasó haciendo su ronda por los dos mundos:\n*{a}… {b}… {c}… {bro}… {pa}… {ma}… la abuela… {fox}… y Alba.*',
      scene: here([on('a', -0.4, 0.2), on('b', 0.3, 0.2)]),
    },
    {
      text: 'Y la abuela, por primera vez en cincuenta años, no le dio las buenas noches a una puerta.\nSe las dio a su amiga, cara a cara.',
      scene: here([on('a', -0.3, 0.2), on('b', 0.5, 0.2)]),
    },
  ],
  quiz: [],
};
