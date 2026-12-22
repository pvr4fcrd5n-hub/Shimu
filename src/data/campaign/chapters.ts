/**
 * "El secreto del Faro": the text. One mystery in eight chapters; every colour that comes home tells one
 * more true thing about Bruma, so an attentive reader knows before Lumi does. Nobody in it is bad.
 * The ninth is told once Laguna Cristal is open: a voice that calls herself Nadie, because nobody ever saw her.
 *
 * Voice: short lines for a new reader, warm and funny, never gendered about the player or the family.
 * Whatever is said about light, the sea, animals or the sky is true.
 * The colours: Rojo (él), Naranja (ella), Amarillo (él), Verde (él), Azul (ella), Añil (él), Violeta (ella), and
 * Ultravioleta (ella), the light that bees see and we do not. The jokes with «nadie» and «Nadie» live on the capital letter.
 */
import type { Campaign } from './types';

export const CAMPAIGN: Campaign = {
  title: 'El secreto del Faro',

  sparks: [
    { id: 'rojo', name: 'Rojo', english: 'red', colors: ['#F2636B', '#FFC2BE', '#C23B4E'], is: 'Curioso' },
    { id: 'naranja', name: 'Naranja', english: 'orange', colors: ['#FF9A4D', '#FFDDB0', '#D9692B'], is: 'Dormilona' },
    { id: 'amarillo', name: 'Amarillo', english: 'yellow', colors: ['#FFD54A', '#FFF3B8', '#E0A321'], is: 'Famoso' },
    { id: 'verde', name: 'Verde', english: 'green', colors: ['#7BCB6B', '#D3F2BE', '#3F9A58'], is: 'Tranquilo' },
    { id: 'azul', name: 'Azul', english: 'blue', colors: ['#4FA8E8', '#C4E8FF', '#2A6FC0'], is: 'Aventurera' },
    { id: 'anil', name: 'Añil', english: 'indigo', colors: ['#5560C8', '#C3C8FF', '#313A8F'], is: 'Callado' },
    { id: 'violeta', name: 'Violeta', english: 'violet', colors: ['#A673E0', '#E6CFFF', '#6F3FB0'], is: 'Poeta' },
  ],
  hidden: { id: 'ultra', name: 'Ultravioleta', english: 'ultraviolet', colors: ['#B7A2FF', '#E4FBFF', '#5B43D0'], is: 'Vecina' },
  lit: 8,

  chapters: [
    // ───────────────────────── 1 ─────────────────────────
    {
      id: 'gris', title: 'La noche gris', island: 'shimu', spark: 'rojo',
      teaser: 'El Faro amaneció sin colores. ¿Quién se los llevó?',
      opening: [
        { who: 'lumi', feel: 'wow', say: '¡Psst! ¡Aquí! Soy Lumi, y traigo una noticia de las grandes.' },
        { who: 'lumi', feel: 'sad', say: 'Anoche el Faro hizo «clic». Luego hizo «clac». Y luego… nada.' },
        { who: 'lumi', feel: 'think', say: 'Hoy su luz amaneció gris. Gris como calcetín perdido debajo de la cama.' },
        { who: 'lumi', feel: 'cheer', say: 'Necesito a alguien que sepa buscar pistas. ¡Y que tenga pies! Yo nomás floto. ¿Vienes?' },
      ],
      steps: [
        {
          todo: 'Ve al Faro de Estrellas', goal: { type: 'go' }, place: { spot: 'lighthouse' },
          scene: [
            { who: 'lumi', feel: 'wow', say: '¡Mira la lámpara! Está vacía. No quedó ni un solo color.' },
            { who: 'lumi', feel: 'think', say: 'Te cuento un secreto: la luz blanca no es blanca. Está hecha de siete colores bien apretaditos.' },
            { who: 'lumi', say: 'Rojo, Naranja, Amarillo, Verde, Azul, Añil y Violeta. Si brillan al mismo tiempo… ¡luz blanca!' },
            { who: 'lumi', feel: 'sad', say: 'Y anoche se fueron. ¡Los siete!' },
            { who: 'lumi', feel: 'wow', say: 'Espera… Hay gotitas en el piso. Y huele a lluvia. ¡Pero anoche no llovió!', clue: 'gotitas' },
            { who: 'lumi', feel: 'think', ask: '¿Qué hacemos?', options: [
              { text: 'Seguir las gotitas', reply: [{ who: 'lumi', feel: 'sad', say: '¡Buena idea! Van para allá, y luego… ya se secaron. El sol no coopera con los detectives.' }] },
              { text: 'Preguntarle a Tula', reply: [{ who: 'lumi', feel: 'cheer', say: '¡Sí! Tula tiene más libros que yo puntas. Y eso que tengo cinco.' }] },
            ] },
            { who: 'lumi', feel: 'happy', say: 'Vamos a la biblioteca. Si alguien sabe secretos viejos, es Tula.' },
          ],
        },
        {
          todo: 'Habla con Tula', goal: { type: 'meet' }, place: { npc: 'tula' },
          gift: { items: [{ item: 'o_camp_hat', qty: 1 }] },
          scene: [
            { who: 'tula', feel: 'think', say: 'Mmm… Sí, vi apagarse el Faro. Bueno, cuando volteé ya estaba apagado. Volteo despacito.' },
            { who: 'tula', say: 'Hay un libro muy viejo sobre los siete colores. Dice así:' },
            { who: 'tula', say: '«Toda la vida alumbraron las islas… y ni una sola vez las han pisado».' },
            { who: 'lumi', feel: 'wow', say: '¡Entonces quizá nadie se los llevó! ¡Quizá se escaparon a pasear!' },
            { who: 'tula', feel: 'happy', say: 'Quizá. Rojo siempre quiso saber a qué sabe una manzana. Yo empezaría por los árboles.' },
            { who: 'tula', feel: 'proud', cue: 'gift', say: 'Toma. Era de mi tía Casilda. Resolvió el caso del queso perdido. Lo traía ella en la bolsa.' },
          ],
        },
        {
          todo: 'Ponte la Gorra de Detective', goal: { type: 'wear', item: 'o_camp_hat' }, door: 'wardrobe',
          scene: [
            { who: 'lumi', feel: 'cheer', say: '¡Uy, qué porte! Con esa gorra, hasta las pistas te van a pedir autógrafo.' },
            { who: 'lumi', feel: 'proud', say: 'Reglas de detective. Uno: mirar. Dos: escuchar. Tres: ¡sacudir árboles!' },
          ],
        },
        {
          todo: 'Sacude 3 árboles', goal: { type: 'shake', n: 3 }, place: { spot: 'orchard' },
          meanwhile: ['Cayó una hoja. Es sospechosa… pero es una hoja.', '¡Oye! Alguien se rio allá arriba.'],
          scene: [
            { who: 'rojo', feel: 'wow', cue: 'pop', say: '¡AY! ¡No me muerdas! ¡No soy manzana!' },
            { who: 'lumi', feel: 'cheer', say: '¡Rojo! ¿Eres tú?' },
            { who: 'rojo', feel: 'think', say: 'No. Soy una manzana muy normal. Que habla.' },
            { who: 'rojo', ask: '¿Cómo supiste que era yo?', options: [
              { text: 'Las manzanas no hablan', reply: [{ who: 'rojo', say: '¿Ni poquito? Con razón nadie me contestaba.' }] },
              { text: 'Las manzanas no brillan', reply: [{ who: 'rojo', feel: 'proud', say: '¡Gracias! Este brillo es mío. De nacimiento.' }] },
            ] },
            { who: 'rojo', say: 'Desde el Faro, las manzanas se ven chiquitas, como puntitos. Quería ver una de cerquita.' },
            { who: 'rojo', feel: 'sad', say: 'Pero luego se hizo de noche… y me dio mucho frío.' },
            { who: 'rojo', feel: 'happy', say: 'Entonces llegó una nube chiquita y me tapó con su cobija. No dijo nada. Nomás me tapó.', clue: 'cobija' },
            { who: 'lumi', feel: 'wow', say: '¿Una nube chiquita? ¡Eso es una pista! Anótala en el cuaderno.' },
            { who: 'rojo', feel: 'shy', say: '¿Me llevas a mi casa? Está lejos, y yo no tengo patitas. Soy pura cara.' },
          ],
        },
        {
          todo: 'Lleva a Rojo al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' },
          scene: [
            { who: 'rojo', feel: 'cheer', say: '¡Ahí está mi lugar! El de la ventanita calientita.' },
            { who: 'rojo', feel: 'happy', say: 'La manzana estaba rica. Pero pasear contigo estuvo mejor.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡El Faro ya tiene rojo! Nomás faltan seis.' },
            { cue: 'peek' },
            { who: 'lumi', feel: 'wow', say: '¡Allá, junto al mar! ¿Viste? Algo blanco nos estaba mirando… y ¡puf!' },
            { who: 'lumi', feel: 'think', say: 'Este misterio apenas empieza.' },
          ],
        },
      ],
      clues: [
        { id: 'gotitas', icon: 'drop', text: 'Hay gotitas de agua en el Faro, y no llovió.' },
        { id: 'cobija', icon: 'cloud', text: 'Una nube chiquita tapó a Rojo para que no tuviera frío.' },
      ],
      reward: { pearls: 30, xp: 20, items: [{ item: 'fu_farol_rojo', qty: 1 }] },
      recap: 'Rojo se disfrazó de manzana. Una nube chiquita lo tapó en la noche.',
    },

    // ───────────────────────── 2 ─────────────────────────
    {
      id: 'ronca', title: 'La lámpara que ronca', island: 'shimu', spark: 'naranja',
      teaser: 'En la Tiendita de Tito, algo ronca.',
      opening: [
        { who: 'lumi', feel: 'wow', say: 'Tito puso un letrero: «Se vende lámpara. Enciende sola. Ronca».' },
        { who: 'lumi', feel: 'think', say: 'Las lámparas no roncan. Pero los colores dormidos… ¡sí!' },
        { who: 'lumi', feel: 'cheer', say: '¡Corre, antes de que alguien la compre!' },
      ],
      steps: [
        {
          todo: 'Pregúntale a Tito por la lámpara', goal: { type: 'meet' }, place: { npc: 'tito' },
          scene: [
            { who: 'tito', feel: 'happy', say: '¡Pásale, pásale! Hoy tengo botones, corcholatas y… ah, ¿la lámpara? Ya se vendió.' },
            { who: 'tito', say: 'Roncaba tan fuerte que mis ollas se quejaron conmigo.' },
            { who: 'tito', ask: '¿Qué quieres saber?', options: [
              { text: '¿Quién la compró?', reply: [{ who: 'tito', say: 'Castor. Dijo que le hacía falta luz en el taller. Pobre, no sabe lo que se llevó.' }] },
              { text: '¿De qué color era su luz?', reply: [{ who: 'tito', say: 'Naranja, como la tarde. ¡Preciosa! Se la llevó Castor a su taller.' }] },
            ] },
            { who: 'tito', feel: 'think', say: 'Y otra cosa rara: anoche alguien dejó un charquito en mi puerta. Y no se llevó nada. ¡Nada! Qué mal ladrón.', clue: 'nada' },
          ],
        },
        {
          todo: 'Busca a Castor en su taller', goal: { type: 'meet' }, place: { npc: 'castor' },
          scene: [
            { who: 'castor', feel: 'happy', say: '¡Manos a la obra! ¿La lámpara? Sí, la compré. Pero cada vez que yo martillaba…' },
            { who: 'castor', feel: 'sad', say: '¡Toc!, «zzz». ¡Toc!, «zzz». ¡Así no se puede llevar el ritmo!' },
            { who: 'castor', feel: 'proud', say: 'Se la cambié a Nana Coco por tres panes. Buen negocio. Ya me comí dos y medio.' },
          ],
        },
        {
          todo: 'Pregúntale a Nana Coco', goal: { type: 'meet' }, place: { npc: 'coco' },
          scene: [
            { who: 'coco', feel: 'happy', say: 'Ay, mi cielo, qué lamparita tan linda. La puse en la cocina y el chocolate se calentó solito.' },
            { who: 'coco', feel: 'think', say: 'Pero mi café hace mucho ruido para alguien con tanto sueño. Así que la mandé a un lugar calientito.' },
            { who: 'coco', ask: '¿Adivinas a dónde?', options: [
              { text: '¿A la playa?', reply: [{ who: 'coco', say: 'Ahí no, corazón. Luego una se despierta con arena hasta en las orejas. Piensa en otra.' }], again: true },
              { text: '¿A mi casita?', reply: [{ who: 'coco', feel: 'cheer', say: '¡A tu casita! No conozco lugar mejor para dormir.' }] },
              { text: '¿A la escuela?', reply: [{ who: 'coco', say: '¡Ja! Ahí se va a despertar, mi cielo. Piensa en otra.' }], again: true },
            ] },
            { who: 'coco', say: 'Mimi la llevaba. Búscala, que vuela más rápido que su memoria.' },
          ],
        },
        {
          todo: 'Pregúntale a Mimi por el paquete', goal: { type: 'meet' }, place: { npc: 'mimi' },
          gift: { items: [{ item: 'fu_camp_lamp', qty: 1 }] },
          scene: [
            { who: 'mimi', feel: 'cheer', say: '¡Zum, zum! ¿Un paquete que ronca? ¡Sí, sí, sí! ¡Aquí está! Digo… ¡aquí estaba!' },
            { who: 'mimi', feel: 'think', say: '¿Lo dejé en el buzón? ¿En un árbol? ¡Ah, no! ¡Lo traigo puesto!' },
            { who: 'mimi', feel: 'happy', cue: 'gift', say: '¡Toma! Pesa poquito y ronca muchito.' },
            { who: 'mimi', feel: 'wow', say: '¡Y no volé sola! Una nubecita vino pegada al paquete todo el camino. Como cuidándolo. ¡Zum!', clue: 'paquete' },
          ],
        },
        {
          todo: 'Pon la lámpara en tu casita', goal: { type: 'decorate', item: 'fu_camp_lamp' }, door: 'room',
          scene: [
            { who: 'naranja', feel: 'sleepy', cue: 'snore', say: 'Zzz… cinco minutitos más… zzz…' },
            { who: 'lumi', feel: 'think', ask: '¡No se despierta! ¿Qué hacemos?', options: [
              { text: '¡Bailar!', reply: [{ cue: 'dance' }, { who: 'naranja', feel: 'wow', cue: 'pop', say: '¿Quién baila? ¡Espérenme, yo también!' }] },
              { text: 'Hacerle cosquillas', reply: [{ who: 'naranja', feel: 'cheer', cue: 'pop', say: '¡Ji, ji, ji! ¡Ahí no! ¡Ya, ya desperté!' }] },
              { text: 'Decir «¡chocolate!»', reply: [{ who: 'naranja', feel: 'wow', cue: 'pop', say: '¿Chocolate? ¿Dónde? ¡Ya desperté!' }] },
            ] },
            { who: 'naranja', feel: 'happy', say: 'Qué casa tan calientita. ¡Tiene cama! ¡Tiene paredes! ¡Y te tiene a ti!' },
            { who: 'naranja', say: 'En el Faro todo es viento y escaleras. Yo quería saber qué se siente tener una casa.' },
            { who: 'naranja', feel: 'shy', say: 'Una nubecita venía a verme. Pero si llegaba alguien… ¡puf! Le da mucha pena que la vean.', clue: 'pena' },
            { who: 'naranja', feel: 'happy', say: 'Ya descansé. ¿Me llevas al Faro? Les voy a explicar a todos lo que es un tapete.' },
          ],
        },
        {
          todo: 'Lleva a Naranja al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' },
          scene: [
            { who: 'naranja', feel: 'happy', say: 'Quédate con la lámpara. Ya no ronca. La que ronca soy yo.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Rojo y naranja! El Faro parece una puesta de sol.' },
            { who: 'lumi', feel: 'think', say: 'Una nube que tapa, que cuida, y que se esconde… Mmm.' },
          ],
        },
      ],
      clues: [
        { id: 'nada', icon: 'coin', text: 'Alguien dejó un charquito en la Tiendita, y no se llevó nada.' },
        { id: 'paquete', icon: 'mail', text: 'Una nubecita cuidó el paquete de Mimi todo el camino.' },
        { id: 'pena', icon: 'heart', text: 'A la nubecita le da pena que la vean.' },
      ],
      reward: { pearls: 35, xp: 20, items: [{ item: 'fu_farol_naranja', qty: 1 }] },
      recap: 'Naranja dormía en una lámpara. Quería saber qué se siente tener una casa.',
    },

    // ───────────────────────── 3 ─────────────────────────
    {
      id: 'clavado', title: 'El clavado de Azul', island: 'coral', spark: 'azul',
      teaser: 'Alguien cayó del cielo a Cayo Coral. ¡Splash!',
      opening: [
        { who: 'lumi', feel: 'wow', say: '¡El Capitán Brisa vio algo! Dice que fue «el mejor clavado de la historia».' },
        { who: 'lumi', feel: 'think', say: 'Está en su globo, contándoselo a todo el que pasa. Vamos, antes de que lo exagere más.' },
      ],
      steps: [
        {
          todo: 'Habla con el Capitán Brisa', goal: { type: 'meet' }, place: { npc: 'brisa' }, island: 'shimu',
          scene: [
            { who: 'brisa', feel: 'cheer', say: '¡Viento a favor! Anoche volaba yo sobre Cayo Coral, y de pronto… ¡ZAS! ¡Una luz azul cayó del cielo!' },
            { who: 'brisa', feel: 'proud', say: 'Doble voltereta y casi sin salpicar. Le puse diez de diez.' },
            { who: 'brisa', feel: 'think', say: 'Detrás de la luz iba una nubecita. ¡Contra el viento! Las nubes no hacen eso. Se los digo yo, que las conozco a todas.', clue: 'viento' },
            { who: 'brisa', say: 'Y esa noche se me volaron mis mapas. Ayúdame con uno. ¡Quién sabe qué haya caído en el cofre!' },
          ],
        },
        {
          todo: 'Encuentra un tesoro con sus mapas', goal: { type: 'count', stat: 'maps', n: 1 }, place: { spot: 'sh_maps' }, island: 'shimu',
          scene: [
            { who: 'brisa', feel: 'wow', say: '¡Un tesoro! Y en el fondo del cofre… ¡un recado todo mojado!' },
            { who: 'lumi', say: 'Dice: «Estoy en el mar. Estoy muy bien. No me esperen a cenar. Firma: Azul».' },
            { who: 'brisa', feel: 'cheer', say: '¡A Cayo Coral! Busca a Olita. Conoce a cada ola por su nombre.' },
          ],
        },
        {
          todo: 'Habla con Olita en Cayo Coral', goal: { type: 'meet' }, place: { npc: 'olita' },
          scene: [
            { who: 'olita', feel: 'cheer', say: '¡Qué ola! ¡Viniste! ¿Buscas a alguien azul que no para de hacer burbujas?' },
            { who: 'olita', say: 'Está aprendiendo a ser pez. Ya sabe nadar, hacer «blub» y presumir.' },
            { who: 'olita', feel: 'think', say: 'Vamos a llamarle por concháfono. Es como un teléfono, pero de conchas. ¡Me faltan tres!' },
          ],
        },
        {
          todo: 'Busca 3 conchas que suenan', goal: { type: 'find', model: 'story_shell', one: 'Concha que suena', at: [{ x: -9.2, z: 3.4 }, { x: 2.6, z: 6.2 }, { x: 10.4, z: -1.4 }] },
          meanwhile: ['Esta suena a «ring».', 'Esta suena a «ring, ring». ¡Van dos!'],
          scene: [
            { who: 'lumi', feel: 'cheer', say: '¡Tres conchas! Una hace «ring», otra «ring, ring» y la última… dice «ocupado». Vamos con Olita.' },
          ],
        },
        {
          todo: 'Llévale las conchas a Olita', goal: { type: 'meet' }, place: { npc: 'olita' },
          scene: [
            { who: 'olita', feel: 'happy', say: '¡Riiin, riiin! ¿Bueno? ¿Azul? … Ajá. … Ajá. … ¡No me digas!' },
            { who: 'olita', feel: 'think', ask: 'Dice que adivines: ¿qué animal tiene tres corazones y ocho brazos?', options: [
              { text: 'El cangrejo', reply: [{ who: 'olita', say: 'Ese tiene pinzas y mal humor. ¡Otra vez!' }], again: true },
              { text: 'El pulpo', reply: [{ who: 'olita', feel: 'cheer', say: '¡Ese mero! Dice que le caes muy bien.' }] },
              { text: 'El despertador', reply: [{ who: 'olita', say: '¡Ja, ja! Ese no tiene corazón. ¡Otra vez!' }], again: true },
            ] },
            { who: 'olita', feel: 'wow', say: 'Y dice que si quieres que salga… ¡la tienes que pescar!' },
          ],
        },
        {
          todo: 'Pesca a Azul en el muelle', goal: { type: 'catch' }, place: { spot: 'co_fish_pier' },
          scene: [
            { who: 'azul', feel: 'cheer', cue: 'pop', say: '¡Me pescaste! ¡A mí! ¡Nadie me había pescado nunca! ¡Otra vez, otra vez!' },
            { who: 'azul', feel: 'wow', say: 'Vi un barco dormido, mil burbujas y un pulpo que estrenaba botas.' },
            { who: 'azul', feel: 'proud', say: '¿Sabes por qué el mar se ve azul? El agua se queda con los otros colores… ¡y a mí me deja salir!' },
            { who: 'azul', feel: 'shy', say: 'De noche, allá abajo, todo se puso muy negro. Pero arriba del agua se quedó una nube blanquita. Toda la noche. Como lamparita.', clue: 'lamparita' },
            { who: 'lumi', feel: 'think', say: 'Otra vez la nube. Y otra vez… cuidando.' },
            { who: 'azul', feel: 'cheer', say: 'Bueno, ¡al Faro! Voy a necesitar una toalla.' },
          ],
        },
        {
          todo: 'Lleva a Azul al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' }, island: 'shimu',
          scene: [
            { who: 'azul', feel: 'happy', say: 'Si me extrañas, mira el mar. Ahí siempre hay un cachito de mí.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Clavado perfecto en la lámpara! Ya van tres.' },
          ],
        },
      ],
      clues: [
        { id: 'viento', icon: 'balloon', text: 'La nubecita volaba contra el viento, siguiendo a Azul.' },
        { id: 'lamparita', icon: 'moon', text: 'Se quedó toda la noche sobre el mar, para que Azul no viera negro.' },
      ],
      reward: { pearls: 40, xp: 25, items: [{ item: 'fu_farol_azul', qty: 1 }] },
      recap: 'Azul aprendió a ser pez. Una nube le hizo de lamparita toda la noche.',
    },

    // ───────────────────────── 4 ─────────────────────────
    {
      id: 'camara', title: '¡Luces, cámara, Amarillo!', island: 'shimu', spark: 'amarillo',
      teaser: 'Alguien se ríe en El Nido, y nadie sabe quién.',
      opening: [
        { who: 'lumi', feel: 'wow', say: '¡Qué escándalo hay en El Nido! Alguien se ríe y se ríe, y nadie sabe quién es.' },
        { who: 'lumi', feel: 'think', say: 'Miss Robin ya buscó en los cajones. Dos veces.' },
      ],
      steps: [
        {
          todo: 'Habla con Miss Robin', goal: { type: 'meet' }, place: { npc: 'robin' },
          scene: [
            { who: 'robin', feel: 'happy', say: 'Hello, detective! Someone is laughing. ¡Alguien se está riendo! But who? ¿Quién?' },
            { who: 'robin', feel: 'think', say: 'Under the table? No! Debajo de la mesa, nada. Behind the door? No! Detrás de la puerta, tampoco.' },
            { who: 'robin', feel: 'cheer', say: 'I have an idea! A quien se ríe así, siempre le gusta jugar. Let\'s play hide-and-seek!' },
          ],
        },
        {
          todo: 'Gana una ronda de Escondidas', goal: { type: 'count', stat: 'hides', n: 1 }, place: { spot: 'sh_hide' },
          scene: [
            { who: 'robin', feel: 'cheer', say: 'One, two, three! We found everybody. ¡Ya estaban todos! And then… «ji, ji, ji». ¡Una risa de más!' },
            { who: 'robin', feel: 'wow', say: 'Look! Something yellow! ¡Algo amarillo salió corriendo para la biblioteca!' },
            { who: 'robin', feel: 'happy', say: 'It left glitter on my chair. Dejó brillitos en mi silla. ¡Qué elegancia!' },
          ],
        },
        {
          todo: 'Lee un cuento en la biblioteca', goal: { type: 'event', event: 'story', n: 1 }, place: { spot: 'library' },
          scene: [
            { who: 'tula', feel: 'think', say: 'Mmm… Mientras leías, alguien se asomó por encima de tu hombro.' },
            { who: 'tula', say: 'Me dijo: «Bonito cuento, pero le falto yo». Y me pidió salir en uno.' },
            { who: 'tula', feel: 'happy', say: 'Le expliqué que escribir un cuento toma tiempo. Suspiró… y preguntó dónde quedaba el cine.' },
          ],
        },
        {
          todo: 'Ve una película en el cine', goal: { type: 'event', event: 'film', n: 1 }, place: { spot: 'cinema' },
          scene: [
            { who: 'amarillo', feel: 'cheer', cue: 'pop', say: '¡Luces! ¡Cámara! ¡YO!' },
            { who: 'amarillo', feel: 'proud', say: '¿Te gustó la película? La luz del proyector era yo. De nada.' },
            { who: 'lumi', feel: 'wow', say: '¡Amarillo! ¡Todos te están buscando!' },
            { who: 'amarillo', feel: 'wow', say: '¿Todos? ¿A mí? ¿Y traen flores?' },
            { who: 'amarillo', ask: 'Dime la verdad. ¿Qué tal estuve?', options: [
              { text: '¡Bravo!', reply: [{ who: 'amarillo', feel: 'cheer', say: '¡Otra, otra! Digo… gracias, gracias. No se levanten.' }] },
              { text: 'Brillaste muchísimo', reply: [{ who: 'amarillo', feel: 'proud', say: '¡Es mi especialidad!' }] },
              { text: '¿Cuál eras tú?', reply: [{ who: 'amarillo', feel: 'sad', say: 'Ay. Directo al corazón. ¡El foco! ¡Yo era el foco!' }] },
            ] },
            { who: 'amarillo', feel: 'shy', say: 'Es que toda la vida alumbré a los demás. Quería saber qué se siente que te miren a ti.' },
            { who: 'amarillo', feel: 'think', say: 'Anoche tuve público. Alguien blanquito, sentado hasta atrás. No aplaudió, pero dejó su asiento mojado.', clue: 'asiento' },
            { who: 'lumi', feel: 'wow', say: '¿Mojado? ¿Estaba llorando?' },
            { who: 'amarillo', say: 'De emoción, claro. … ¿O no?' },
          ],
        },
        {
          todo: 'Lleva a Amarillo al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' },
          scene: [
            { who: 'amarillo', feel: 'cheer', say: 'Un faro es como un escenario, ¿verdad? ¡Pero lo ve todo el mar!' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Ya van cuatro! Y tenemos muchas pistas. Abre tu cuaderno y piensa conmigo.' },
            { who: 'lumi', feel: 'think', ask: '¿Qué hace esa nubecita con los colores?', options: [
              { text: 'Se los roba', reply: [{ who: 'lumi', feel: 'think', say: 'Mmm. Pero no se lleva nada, y los tapa para que no tengan frío. ¿Qué ladrón hace eso? Revisa las pistas.' }], again: true },
              { text: 'Los cuida', reply: [{ who: 'lumi', feel: 'cheer', say: '¡Eso pienso yo también! Pero entonces… ¿por qué se esconde?' }] },
              { text: 'Los quiere asustar', reply: [{ who: 'lumi', say: 'A mí no me da miedo una cobija. ¿Y a ti? Revisa las pistas.' }], again: true },
            ] },
          ],
        },
      ],
      clues: [
        { id: 'asiento', icon: 'film', text: 'Alguien blanquito vio la película hasta atrás. Dejó su asiento mojado.' },
      ],
      reward: { pearls: 40, xp: 25, items: [{ item: 'fu_farol_amarillo', qty: 1 }] },
      recap: 'Amarillo quería que lo miraran a él. Tuvo público: alguien blanquito, hasta atrás.',
    },

    // ───────────────────────── 5 ─────────────────────────
    {
      id: 'hoja', title: 'Una hoja de más', island: 'bosque', spark: 'verde',
      teaser: 'Pino contó las hojas del bosque. Le sobra una.',
      opening: [
        { who: 'lumi', feel: 'happy', say: 'Llegó un recado de Bosque Susurro. Viene escrito en una hoja. ¡De árbol!' },
        { who: 'lumi', feel: 'think', say: 'Dice: «Me sobra una hoja. Vengan. Sin prisa». Lo firma Pino.' },
      ],
      steps: [
        {
          todo: 'Habla con Pino en Bosque Susurro', goal: { type: 'meet' }, place: { npc: 'pino' },
          scene: [
            { who: 'pino', feel: 'sleepy', say: 'Shhh… hola. Yo cuento las hojas para dormirme. Siempre son diez mil cuatrocientas ochenta y una.' },
            { who: 'pino', feel: 'wow', say: 'Anoche conté una más. Y esa hoja… respiraba.' },
            { who: 'pino', say: 'Alguien la vio pasar. Pregunta en la Casa de hongo y en el Anillo de hadas. Bajito, por favor.' },
          ],
        },
        {
          todo: 'Toca en la Casa de hongo', goal: { type: 'go' }, place: { spot: 'mushroom_house' },
          scene: [
            { who: 'lumi', say: 'Toc, toc.' },
            { who: 'lumi', feel: 'wow', say: '¿Oíste? Alguien contestó: «¡Ocupado!». Qué casa tan chiquita y tan enojona.' },
            { who: 'lumi', feel: 'think', say: 'Mira la ventana: está llena de gotitas. Igual que el Faro.' },
          ],
        },
        {
          todo: 'Busca en el Anillo de hadas', goal: { type: 'go' }, place: { spot: 'fairy_ring' },
          scene: [
            { who: 'lumi', feel: 'think', say: 'El pasto está mojado en redondo. Alguien dio vueltas y vueltas… como quien espera a un amigo.', clue: 'vueltas' },
            { who: 'lumi', feel: 'wow', say: 'Y hay un letrero de piedritas. Dice: «Quien corre no me ve. Quien espera, sí».' },
            { who: 'lumi', feel: 'cheer', say: '¡Ya entendí! Hay que ir al Árbol gigante y quedarse sin mover ni una pestaña. ¿Te sale?' },
          ],
        },
        {
          todo: 'En el Árbol gigante, quédate sin moverte', goal: { type: 'still', seconds: 7 }, place: { spot: 'giant_tree' },
          meanwhile: ['Shhh…'],
          scene: [
            { who: 'verde', feel: 'sleepy', cue: 'pop', say: 'Hola.' },
            { who: 'lumi', feel: 'wow', say: '¡AAAH! ¿Cuánto tiempo llevas ahí?' },
            { who: 'verde', feel: 'happy', say: 'Tres días. Se me hicieron cortitos.' },
            { who: 'verde', say: 'Quería saber qué se siente ser bosque. Se siente… verde.' },
            { who: 'verde', ask: 'Cuando te quedaste sin hacer ruido, ¿qué oíste?', options: [
              { text: 'El viento', reply: [{ who: 'verde', say: 'Siempre está contando algo. Lástima que nadie lo deja terminar.' }] },
              { text: 'Un pajarito', reply: [{ who: 'verde', say: 'Es Don Pío. Canta desafinado, pero con mucho cariño.' }] },
              { text: 'Mi panza', reply: [{ who: 'verde', say: 'La panza también es naturaleza.' }] },
            ] },
            { who: 'verde', feel: 'think', say: 'Casi nadie ve a los que se quedan calladitos. A ella tampoco la ve nadie.' },
            { who: 'lumi', feel: 'wow', say: '¿A ella? ¿A quién?' },
            { who: 'verde', feel: 'happy', say: 'A la niebla. Se llama Bruma. Se sentó conmigo tres noches. No dijimos nada. Fue una plática muy bonita.', clue: 'bruma' },
            { who: 'lumi', feel: 'cheer', say: '¡BRUMA! ¡Nuestro misterio ya tiene nombre!' },
          ],
        },
        {
          todo: 'Lleva a Verde al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' }, island: 'shimu',
          scene: [
            { who: 'verde', feel: 'sleepy', say: 'Desde aquí también se ve el bosque. Voy a mirarlo. Despacio.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Cinco colores! ¡Ya casi!' },
            { cue: 'peek' },
            { who: 'lumi', feel: 'wow', say: '¡Bruma! ¡Espera! … Se fue otra vez. ¿Por qué se irá siempre?' },
          ],
        },
      ],
      clues: [
        { id: 'vueltas', icon: 'leaf', text: 'Alguien dio vueltas y vueltas en el Anillo de hadas, esperando.' },
        { id: 'bruma', icon: 'cloud', text: 'La nubecita es niebla, y se llama Bruma.' },
      ],
      reward: { pearls: 45, xp: 30, items: [{ item: 'fu_farol_verde', qty: 1 }] },
      recap: 'Verde se quedó sin moverse tres días. Él sabe cómo se llama la nubecita: Bruma.',
    },

    // ───────────────────────── 6 ─────────────────────────
    {
      id: 'caldero', title: 'El caldero que suspira', island: 'shimu', spark: 'violeta',
      teaser: 'Todas las pociones de Mora salen moradas. ¡Hasta la sopa!',
      opening: [
        { who: 'lumi', feel: 'wow', say: 'Mora está echando humo. Bueno, siempre echa humo. ¡Pero hoy es humo morado!' },
        { who: 'lumi', feel: 'happy', say: 'Está en su caldero, detrás del Faro. ¡Tápate la nariz, por si acaso!' },
      ],
      steps: [
        {
          todo: 'Habla con Mora', goal: { type: 'meet' }, place: { npc: 'mora' },
          scene: [
            { who: 'mora', feel: 'sad', say: '¡Blup, blup, desastre! Todas mis pociones salen moradas. ¡Hasta la sopa!' },
            { who: 'mora', feel: 'wow', say: 'Y mi caldero suspira. Hace «aaaay». ¡Los calderos no suspiran! ¡Hacen «blup»!' },
            { who: 'mora', feel: 'think', say: 'Creo que alguien vive ahí adentro. Alguien con sentimientos muuuy grandes.' },
            { who: 'mora', feel: 'happy', say: 'Para que salga de buenas necesito flores con rocío. Tres. ¡Que estén bien mojaditas!' },
          ],
        },
        {
          todo: 'Junta 3 flores con rocío', goal: { type: 'find', model: 'story_dewflower', one: 'Flor con rocío', at: [{ x: -13.9, z: 3.2 }, { x: -7.4, z: -1.9 }, { x: -5.2, z: 3.1 }] },
          place: { spot: 'garden' },
          meanwhile: ['¡Qué mojadita! Y hoy nadie ha regado.', '¡Otra! Todas brillan igual.'],
          gift: { items: [{ item: 'f_shell_fan', qty: 2 }, { item: 'f_daisy', qty: 2 }, { item: 'f_apple', qty: 2 }] },
          scene: [
            { who: 'lumi', feel: 'think', say: 'Todo el huerto tiene rocío. Alguien pasa de noche y le da agua a cada flor. Una por una.', clue: 'rocio' },
            { who: 'lumi', feel: 'cheer', cue: 'gift', say: 'Y mira lo que había entre las hojas. ¡Esto le sirve a Mora para una poción!' },
          ],
        },
        {
          todo: 'Prepara una poción con Mora', goal: { type: 'event', event: 'brew', n: 1 }, place: { spot: 'sh_cauldron' },
          scene: [
            { who: 'violeta', feel: 'sad', cue: 'pop', say: '¡Aaaay! ¡Por fin alguien me escucha! Digo… ¡por fin alguien me revuelve!' },
            { who: 'mora', feel: 'wow', say: '¡Violeta! ¿Llevas toda la semana en mi caldero?' },
            { who: 'violeta', feel: 'proud', say: 'Es que adentro hay eco. Yo suspiro mucho mejor con eco.' },
            { who: 'violeta', feel: 'sad', say: 'Me fui porque nadie me comprende. ¡Me dicen «morado»! ¡MO-RA-DO!' },
            { who: 'mora', feel: 'think', say: 'Oye… yo me llamo Mora.' },
            { who: 'violeta', feel: 'shy', say: '… No era por ti.' },
            { who: 'violeta', feel: 'proud', ask: 'Escribí un poema y me falta el final: «La luna es de leche, el sol es de miel, y yo soy violeta como un…»', options: [
              { text: '…¡clavel!', reply: [{ who: 'violeta', feel: 'wow', say: '¡CLAVEL! ¡Rima! ¡Qué belleza! Voy a llorar. Otra vez.' }] },
              { text: '…¡pastel!', reply: [{ who: 'violeta', feel: 'cheer', say: '¡Pastel! ¡Rima! Y me dio hambre. ¡Eso es arte!' }] },
              { text: '…¡calcetín!', reply: [{ who: 'violeta', feel: 'think', say: 'Calcetín no rima con miel. Pero qué valor. ¡Me gusta!' }] },
            ] },
            { who: 'violeta', feel: 'sad', say: 'Pero… ¿quieres saber quién sí está triste de verdad? Bruma.' },
            { who: 'violeta', feel: 'sad', say: 'Dice que donde ella llega, todo se ve borroso. Que echa a perder los días bonitos.', clue: 'borroso' },
            { who: 'lumi', feel: 'sad', say: '¿Echa a perder? ¡Pero si los cuidó a todos!' },
          ],
        },
        {
          todo: 'Lleva a Violeta al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' },
          scene: [
            { who: 'violeta', feel: 'proud', say: 'Adiós, caldero. Adiós, eco. Adiós, sopa. Nunca los olvidaré.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Seis! Ya nomás falta… falta… ¿quién falta?' },
          ],
        },
      ],
      clues: [
        { id: 'rocio', icon: 'flower', text: 'De noche, alguien le da agua a cada flor del huerto.' },
        { id: 'borroso', icon: 'heart', text: 'Bruma cree que echa a perder los días bonitos.' },
      ],
      reward: { pearls: 45, xp: 30, items: [{ item: 'fu_farol_violeta', qty: 1 }] },
      recap: 'Violeta suspiraba en el caldero de Mora. Dice que Bruma está triste de verdad.',
    },

    // ───────────────────────── 7 ─────────────────────────
    {
      id: 'olvido', title: 'El color que nadie recuerda', island: 'cumbre', spark: 'anil',
      teaser: 'Falta un color. ¿Pero cuál?',
      opening: [
        { who: 'lumi', feel: 'cheer', say: 'Rojo, Naranja, Amarillo, Verde, Azul, Violeta… ¡Seis! Falta… falta…' },
        { who: 'lumi', feel: 'think', say: '¿Cómo se llamaba? Lo tengo en la punta de la punta.' },
        { who: 'lumi', feel: 'happy', say: 'La Doctora Luna se sabe todos los colores. ¡Vamos!' },
      ],
      steps: [
        {
          todo: 'Pregúntale a la Doctora Luna', goal: { type: 'meet' }, place: { npc: 'luna' }, island: 'shimu',
          scene: [
            { who: 'luna', feel: 'cheer', say: '¡Dato curioso! El arcoíris tiene siete colores: rojo, naranja, amarillo, verde, azul, violeta…' },
            { who: 'luna', feel: 'wow', say: '… Conté seis. ¡Siempre me pasa! ¡Siempre se me va uno!' },
            { who: 'luna', feel: 'think', say: 'Ayúdame a despertar la memoria. ¡Un juego en mi mesa, rápido!' },
          ],
        },
        {
          todo: 'Gana un juego de pensar', goal: { type: 'count', stat: 'games', n: 1 }, place: { spot: 'sh_games' }, island: 'shimu',
          scene: [
            { who: 'luna', feel: 'cheer', say: '¡Ya funciona mi cabeza! Es un azul muy oscuro, casi noche. Vive entre el azul y el violeta.' },
            { who: 'luna', feel: 'sad', say: 'Pero su nombre… no me sale. Imagínate: ser un color, y que nadie se acuerde de ti.' },
            { who: 'luna', feel: 'think', say: 'Si yo fuera casi noche, me iría a donde la noche queda más cerca. ¡A Cumbre Estelar!' },
          ],
        },
        {
          todo: 'Habla con Estela en Cumbre Estelar', goal: { type: 'meet' }, place: { npc: 'estela' },
          scene: [
            { who: 'estela', feel: 'cheer', say: '¡Dos mil novecientas noventa y nueve… tres mil! Hola. Tres mil estrellas y una cosa rara.' },
            { who: 'estela', feel: 'think', say: 'Es una luz que casi no brilla. Está ahí, calladita, como pidiendo permiso.' },
            { who: 'estela', feel: 'happy', say: 'Se ve con el Gran Telescopio. Pero hay que mirar con paciencia. Yo te cuento: uno, dos…' },
          ],
        },
        {
          todo: 'Mira por el Gran Telescopio', goal: { type: 'go' }, place: { spot: 'cu_telescope' },
          scene: [
            { who: 'lumi', feel: 'wow', say: '¡Ahí! Donde parece que no hay nada… hay un azul profundo, profundo.' },
            { who: 'estela', feel: 'wow', say: '¡Ya bajó! ¡Está en la fogata! Creo que tiene frío. O pena. O las dos.' },
          ],
        },
        {
          todo: 'Acércate a la fogata', goal: { type: 'go' }, place: { spot: 'cu_campfire' }, shows: 'anil',
          scene: [
            { who: 'anil', feel: 'shy', say: '¿Vinieron… por mí? ¿De veras, por mí?' },
            { who: 'anil', feel: 'sad', say: 'Casi nadie se acuerda de cómo me llamo. No pasa nada. Ya me acostumbré.' },
            { who: 'anil', feel: 'shy', ask: '¿Tú… sabes mi nombre?', options: [
              { text: '¿Azulito?', reply: [{ who: 'anil', feel: 'sad', say: 'No. Pero gracias por intentar. Casi nadie intenta.' }, { who: 'lumi', say: 'Psst. Está en tu cuaderno, entre Azul y Violeta.' }], again: true },
              { text: '¡Añil!', reply: [{ who: 'anil', feel: 'wow', say: '… ¡Te acordaste!' }] },
              { text: '¿Moradito?', reply: [{ who: 'anil', say: 'No. Y que no te oiga Violeta.' }, { who: 'lumi', say: 'Psst. Está en tu cuaderno, entre Azul y Violeta.' }], again: true },
            ] },
            { who: 'anil', feel: 'happy', say: 'Ay. Se siente como cuando alguien te guarda un lugar.' },
            { who: 'anil', say: 'Hay alguien que nunca lo olvidó. Todas las noches pasaba y decía: «Buenas noches, Añil».', clue: 'nombre' },
            { who: 'lumi', feel: 'wow', say: '¡Bruma!' },
            { who: 'anil', feel: 'sad', say: 'Y ahora es ella la que cree que nadie la quiere cerca. Hay que decirle que no es cierto.' },
          ],
        },
        {
          todo: 'Lleva a Añil al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' }, island: 'shimu',
          scene: [
            { who: 'anil', feel: 'proud', say: 'Uno, dos, tres, cuatro, cinco, seis… y siete. Con mi nombre y todo.' },
            { cue: 'lamp' },
            { who: 'lumi', feel: 'cheer', say: '¡Los siete! ¡Ahora sí va a brillar de blanco! A la una… a las dos…' },
            { cue: 'dark' },
            { who: 'lumi', feel: 'sad', say: '… ¿Por qué no se ve nada?' },
          ],
        },
      ],
      clues: [
        { id: 'nombre', icon: 'star', text: 'Bruma se acuerda del nombre de todos. Hasta del de Añil.' },
      ],
      reward: { pearls: 50, xp: 35, items: [{ item: 'fu_farol_anil', qty: 1 }] },
      recap: 'Añil creía que nadie sabía su nombre. ¡Ya están los siete! Pero el cielo sigue oscuro.',
    },

    // ───────────────────────── 8 ─────────────────────────
    {
      id: 'luz', title: 'La que nos deja ver', island: 'shimu',
      teaser: 'La lámpara está encendida. Entonces, ¿por qué no se ve la luz?',
      opening: [
        { who: 'lumi', feel: 'sad', say: 'La lámpara está encendida. Los siete están adentro. Y el cielo sigue igual de oscuro.' },
        { who: 'lumi', feel: 'think', say: '¿Lo habremos descompuesto? ¡Vamos con la Doctora Luna!' },
      ],
      steps: [
        {
          todo: 'Pregúntale a la Doctora Luna', goal: { type: 'meet' }, place: { npc: 'luna' },
          scene: [
            { who: 'luna', feel: 'think', say: 'Mmm. La lámpara funciona perfecto. La luz sí sale. Lo que pasa es que no la vemos pasar.' },
            { who: 'luna', feel: 'cheer', say: '¡Dato curioso! Un rayo de luz no se ve de lado. Solo se ve cuando choca con algo: polvo, humo, gotitas…' },
            { who: 'luna', feel: 'think', ask: 'Necesitamos miles y miles de gotitas flotando alrededor del Faro. ¿Quién nos puede ayudar?', options: [
              { text: '¿Una regadera?', reply: [{ who: 'luna', say: '¡Ja! Tendría que ser del tamaño de un barco. Piensa en tus pistas.' }], again: true },
              { text: '¡Bruma!', reply: [{ who: 'luna', feel: 'wow', say: '¡CLARO! ¡La niebla está hecha de gotitas! ¡Gotitas que flotan!' }] },
              { text: '¿Tito?', reply: [{ who: 'luna', say: 'Tito tiene de todo, menos niebla. Piensa en tus pistas.' }], again: true },
            ] },
            { who: 'lumi', feel: 'cheer', say: '¡Hay que encontrarla! Violeta dijo que llora quedito, atrás del Faro.' },
          ],
        },
        {
          todo: 'Sigue a Bruma', goal: { type: 'follow', at: [{ x: 3.4, z: -19.4 }, { x: 4.8, z: -8.6 }, { x: -4.6, z: 2.2 }, { x: 3.6, z: 11.6 }, { x: -2.8, z: 21.4 }] },
          meanwhile: ['¡Puf! Se asustó. ¡Va para la plaza!', '¡Allá va! Despacito, para no espantarla.', '¡Ya casi! Va rumbo al mar.', 'Ya no huye. Acércate con cuidado.'],
          scene: [
            { who: 'bruma', feel: 'sad', say: 'No me miren… Yo empaño todo. Las ventanas. Los lentes. Los días bonitos.' },
            { who: 'bruma', feel: 'sad', say: 'Cuando llego, dicen: «Ay, no se ve nada». Y todos se meten a su casa.' },
            { who: 'lumi', feel: 'happy', ask: '¿Qué le quieres decir?', options: [
              { text: 'Tú cuidaste a los siete', reply: [{ who: 'bruma', feel: 'shy', say: 'Es que tenían frío… y nadie los tapaba.' }] },
              { text: 'No hiciste nada malo', reply: [{ who: 'bruma', feel: 'wow', say: '¿De veras? ¿Ni tantito?' }] },
              { text: '¿Hacemos un equipo?', reply: [{ who: 'bruma', feel: 'wow', say: '¿Conmigo? ¿Un equipo… con todo y saludo secreto?' }] },
            ] },
            { who: 'lumi', feel: 'proud', say: 'Bruma, el Faro te necesita. Hay algo que solo tú puedes hacer. Nadie más. Nadie.' },
            { who: 'bruma', feel: 'wow', say: '¿Necesitarme… a mí?' },
            { who: 'bruma', feel: 'shy', say: 'Está bien. Pero… ¿vas conmigo?' },
          ],
        },
        {
          todo: 'Lleva a Bruma al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' },
          gift: { items: [{ item: 'o_camp_cape', qty: 1 }] },
          scene: [
            { who: 'bruma', feel: 'shy', say: 'Está muy alto. ¿Y si lo echo a perder?' },
            { who: 'bruma', feel: 'sad', ask: '¿Y si todos se ríen?', options: [
              { text: 'Aquí voy a estar', reply: [{ who: 'bruma', feel: 'happy', say: 'Entonces… sí. Sí voy.' }] },
              { text: 'Respira hondo', reply: [{ who: 'bruma', feel: 'think', say: 'Fffff… Ya respiré. Ahora hay niebla por todos lados. Perdón. Es la emoción.' }] },
            ] },
            { cue: 'beam' },
            { who: 'lumi', feel: 'wow', say: '¡MIRA! ¡MIRA EL CIELO!' },
            { who: 'luna', feel: 'cheer', say: '¡La luz choca con las gotitas! ¡Se ve! ¡Se ve todita!' },
            { who: 'tito', feel: 'wow', say: '¡Y pensar que yo la quería vender por pedacitos! Esto no tiene precio.' },
            { who: 'coco', feel: 'happy', say: 'Ay, corazón… Se me empañaron los lentes. Y esta vez no fue la niebla.' },
            { who: 'rojo', feel: 'cheer', say: '¡Esa rayita de hasta arriba soy yo! ¡Hola, manzanas!' },
            { who: 'bruma', feel: 'wow', say: '¿Todo eso… siempre estuvo ahí? ¿Y yo hice que se viera?' },
            { who: 'lumi', feel: 'proud', say: 'Tú no echas a perder nada, Bruma. Tú eres la que nos deja ver la luz.' },
            { who: 'anil', feel: 'happy', say: 'Buenas noches, Bruma.' },
            { who: 'bruma', feel: 'cheer', say: '… Te acordaste de mi nombre.' },
            { who: 'tula', feel: 'proud', say: 'Mmm… A mi libro viejo le faltaba la última página. Hoy ya sé qué dice.' },
            { who: 'bruma', feel: 'shy', cue: 'gift', say: 'Te hice una capa. Es de niebla y de siete colores. Para cuando tú tengas frío.' },
          ],
        },
      ],
      clues: [],
      reward: { pearls: 100, xp: 60, items: [{ item: 'fu_camp_faro', qty: 1 }], boxes: ['big'] },
      recap: 'La luz solo se ve gracias a Bruma. Ahora vive en el Faro, y los siete colores cruzan el cielo.',
    },

    // ───────────────────────── 9 ─────────────────────────
    {
      id: 'nadie', title: 'Nadie vive en la cueva', island: 'numeros', guest: 'ultra',
      haunts: { at: [{ x: -3.4, z: -17.2 }, { x: -1.3, z: -18.3 }, { x: 1.5, z: -18.1 }, { x: 3.5, z: -16.8 }, { x: 0.3, z: -16.1 }], steps: 5 },
      teaser: 'Cuarzo preguntó quién andaba en su cueva. Le contestó Nadie.',
      opening: [
        { who: 'lumi', feel: 'wow', say: '¡Llegó un recado de Laguna Cristal! Viene amarrado a una piedrita. Típico de Cuarzo.' },
        { who: 'lumi', feel: 'think', say: 'Dice: «En mi cueva, las piedras se prenden solas. Pregunté quién era, y me contestó Nadie».' },
        { who: 'lumi', feel: 'wow', say: '¡Un momento! Si nadie contestó… ¿entonces quién dijo «nadie»?' },
        { who: 'lumi', feel: 'cheer', say: 'Este caso huele a misterio. Y a cueva. ¡Vámonos a Laguna Cristal!' },
      ],
      steps: [
        {
          todo: 'Habla con Cuarzo en Laguna Cristal', goal: { type: 'meet' }, place: { npc: 'cuarzo' },
          scene: [
            { who: 'cuarzo', feel: 'shy', say: 'Oh… ¡viniste! Perdón si tiemblo. Del susto me hice bolita, y apenas me voy desenrollando.' },
            { who: 'cuarzo', feel: 'think', say: 'Todas las noches pasa lo mismo: mis piedras se prenden. Una… luego otra… como pasitos de luz.' },
            { who: 'cuarzo', feel: 'wow', say: 'Yo digo: «¿Quién es?». Y una vocecita contesta: «Nadie». ¡Y volteo, y sí! ¡No hay nadie!' },
            { who: 'lumi', feel: 'think', ask: '¿Quién crees que sea?', options: [
              { text: 'Un fantasma', reply: [{ who: 'cuarzo', feel: 'wow', say: '¡¿Un QUÉ?! … Espérame. Ya me hice bolita otra vez.' }] },
              { text: 'Alguien con pena', reply: [{ who: 'cuarzo', feel: 'shy', say: '¿Con pena… como yo? No se me había ocurrido.' }] },
              { text: 'El viento', reply: [{ who: 'cuarzo', feel: 'think', say: 'El viento dice «fiuuu». Esto dijo «nadie», clarito.' }] },
            ] },
            { who: 'cuarzo', feel: 'shy', say: 'Ve tú a la cueva, ¿sí? Yo te cuido desde aquí. Bueno… desde atrás de aquí.' },
          ],
        },
        {
          todo: 'Entra a la Cueva Brillante', goal: { type: 'go' }, place: { spot: 'la_cave' },
          scene: [
            { cue: 'glint' },
            { who: 'lumi', feel: 'wow', say: '¡Se prendieron! ¡Como si alguien caminara entre ellas!' },
            { who: 'lumi', feel: 'think', say: '¿Hola? ¿Quién anda ahí?' },
            { who: 'ultra', as: '¿…?', feel: 'shy', say: 'Nadie.' },
            { who: 'lumi', feel: 'wow', say: '¡Habló! ¡Nadie habló! Digo… ¡sí habló! ¡Ay, qué enredo!' },
            { who: 'ultra', as: 'Nadie', feel: 'sad', say: 'Así me dicen. Cuando paso, alguien pregunta: «¿Quién es?». Y otro contesta: «No es nadie».' },
            { who: 'ultra', as: 'Nadie', feel: 'shy', say: 'Entonces… mucho gusto. Nadie, para servirte.' },
            { who: 'lumi', feel: 'happy', ask: '¿Qué le contestas?', options: [
              { text: 'Mucho gusto, Nadie', reply: [{ who: 'ultra', as: 'Nadie', feel: 'wow', say: '¿Me contestaste? ¡Nunca me habían contestado!' }] },
              { text: '¿Dónde estás?', reply: [{ who: 'ultra', as: 'Nadie', feel: 'shy', say: 'Aquí, enfrente. Te estoy saludando. Con las dos manos. … Ya me cansé.' }] },
            ] },
            { who: 'ultra', as: 'Nadie', feel: 'sad', say: 'Bueno, ya me voy. Como nadie me ve, nadie me extraña.' },
            { cue: 'glint' },
            { who: 'lumi', feel: 'think', say: 'Por donde pasa, las piedras brillan. Y no se ve a nadie. ¡Esto es para la Doctora Luna!', clue: 'brillan' },
          ],
        },
        {
          todo: 'Pregúntale a la Doctora Luna', goal: { type: 'meet' }, place: { npc: 'luna' }, island: 'shimu',
          gift: { items: [{ item: 'o_camp_specs', qty: 1 }] },
          scene: [
            { who: 'luna', feel: 'cheer', say: '¿Piedras que se prenden solas? ¡DATO CURIOSO! ¡Hay una luz que nuestros ojos no pueden ver!' },
            { who: 'luna', feel: 'think', say: 'Parece que el arcoíris se acaba en el violeta. ¡Pues no! Junto al violeta hay una luz más. Invisible.' },
            { who: 'luna', feel: 'happy', say: 'Se llama ultravioleta. Quiere decir «más allá del violeta».', clue: 'mas_alla' },
            { who: 'luna', feel: 'cheer', say: 'Hay piedras que brillan cuando esa luz las toca. ¡Eso pasa en la cueva!' },
            { who: 'luna', feel: 'wow', say: '¡Y muchas flores tienen dibujos secretos, que solo se ven con ella!' },
            { who: 'luna', feel: 'think', ask: '¿Quién crees que sí puede ver esos dibujos?', options: [
              { text: 'Los armadillos', reply: [{ who: 'luna', say: 'Los armadillos casi no ven, pobres. ¡Pero huelen todo! Otra vez.' }], again: true },
              { text: 'Las abejas', reply: [{ who: 'luna', feel: 'cheer', say: '¡Exacto! Por eso encuentran el néctar tan rápido. ¡Las flores les ponen caminitos!' }] },
              { text: 'Los tiburones', reply: [{ who: 'luna', say: 'Los tiburones no visitan flores. Que yo sepa. Otra vez.' }], again: true },
            ] },
            { who: 'lumi', feel: 'wow', say: '¡Entonces sí había alguien en la cueva! ¡Alguien que no se ve!' },
            { who: 'luna', feel: 'proud', cue: 'gift', say: 'Toma, mi mejor invento: ¡los Lentes de Abeja! Con ellos se ve lo que no se ve. Y no pican.' },
          ],
        },
        {
          todo: 'Ponte los Lentes de Abeja', goal: { type: 'wear', item: 'o_camp_specs' }, door: 'wardrobe', island: 'shimu',
          scene: [
            { who: 'lumi', feel: 'cheer', say: '¡Qué elegancia! Ya nomás te falta hacer «bzzz».' },
            { who: 'lumi', feel: 'wow', say: 'Cuando veas una flor, acércate y mírala bien. ¡Los dibujos secretos sí existen!' },
            { who: 'lumi', feel: 'think', ask: '¿Cómo invitamos a alguien a quien nunca han invitado?', options: [
              { text: 'Con una canción', reply: [{ who: 'lumi', feel: 'cheer', say: '¡Eso! A una canción, nadie le dice que no. ¡Y Nadie, menos!' }] },
              { text: 'Con un letrero', reply: [{ who: 'lumi', say: 'Con mi letra no llegaría ni a la esquina. ¡Mejor una canción!' }] },
            ] },
            { who: 'lumi', feel: 'happy', say: 'Los cristales de Cuarzo cantan precioso. ¡Vamos a tocarle una!' },
          ],
        },
        {
          todo: 'Toca una canción en los cristales', goal: { type: 'count', stat: 'songs', n: 1 }, place: { spot: 'la_chimes' },
          scene: [
            { who: 'lumi', feel: 'think', say: 'Shhh… Ya terminaste, y hay un cristal que sigue cantando solito.' },
            { cue: 'pop' },
            { who: 'ultra', as: 'Nadie', feel: 'shy', say: 'Perdón. Estaba tan bonita la canción, que se me salió un «la, la, la».' },
            { who: 'lumi', feel: 'wow', say: '¡LA VEO! ¡Con los lentes se ve! ¡Es chiquita y tiene cachetes!' },
            { who: 'ultra', as: 'Nadie', feel: 'wow', say: '¿Me ven? ¿A mí? ¿Con todo y cachetes?' },
            { who: 'ultra', as: 'Nadie', feel: 'shy', ask: 'Oye… ¿y cómo soy? Nunca me he visto.', options: [
              { text: 'Brillante', reply: [{ who: 'ultra', as: 'Nadie', feel: 'happy', say: 'Brillante… Me la voy a guardar. La voy a usar diario.' }] },
              { text: 'Como un secreto bonito', reply: [{ who: 'ultra', as: 'Nadie', feel: 'cheer', say: '¡Un secreto! De los que dan ganas de contar.' }] },
              { text: 'Simpática', reply: [{ who: 'ultra', as: 'Nadie', feel: 'cheer', say: '¡Ja! Llevo años contando chistes y nadie se reía. ¡Ya entendí por qué!' }] },
            ] },
            { who: 'ultra', as: 'Nadie', feel: 'sad', say: 'Cuando cuentan los colores del arcoíris, dicen: uno, dos… siete. Y yo grito: «¡Ocho! ¡Aquí! ¡Ocho!».', clue: 'ocho' },
            { who: 'ultra', as: 'Nadie', feel: 'sad', say: 'Y guardan el arcoíris, y se van a cenar.' },
            { who: 'cuarzo', feel: 'shy', say: 'Este… hola. Yo me escondo para que no me vean. Y tú quieres que te vean. ¡Qué mal repartidos estamos!' },
            { who: 'cuarzo', feel: 'happy', say: '¿Jugamos boliche? Yo soy la bola. Siempre soy la bola.' },
            { who: 'ultra', as: 'Nadie', feel: 'wow', say: '¿Con… migo?' },
          ],
        },
        {
          todo: 'Juega boliche con Cuarzo', goal: { type: 'count', stat: 'bowl:ends', n: 1 }, place: { spot: 'la_lane' }, shows: 'ultra',
          scene: [
            { who: 'ultra', as: 'Nadie', feel: 'cheer', say: '¡Otra! ¡Otra! ¡Esto es mil veces mejor que las escondidas!' },
            { who: 'ultra', as: 'Nadie', feel: 'proud', say: 'A las escondidas gano siempre. Una vez gané tres semanas seguidas. … Nadie fue a buscarme.' },
            { who: 'cuarzo', feel: 'happy', say: 'Yo rodé enfrente de todos, ¡y no me dio pena! Es que Nadie me echaba porras.' },
            { who: 'lumi', feel: 'think', say: 'Eso sonó tristísimo, y es lo más bonito que he oído. ¡Ya no puede llamarse Nadie!' },
            { who: 'lumi', feel: 'happy', ask: '¿Cómo se llama la luz que vive más allá del violeta?', options: [
              { text: 'Moradita', reply: [{ who: 'lumi', feel: 'wow', say: '¡Shhh! Si te oye Violeta, nos escribe un poema de tres horas.' }], again: true },
              { text: 'Invisibilina', reply: [{ who: 'ultra', as: 'Nadie', feel: 'think', say: 'Suena a jarabe. ¿Hay otro?' }, { who: 'lumi', say: 'Psst. Está en tus pistas.' }], again: true },
              { text: 'Ultravioleta', reply: [{ who: 'ultra', feel: 'wow', say: 'Ul… tra… vio… le… ta. ¿Todo eso soy yo? ¡Es larguísimo! ¡Me encanta!' }] },
            ] },
            { who: 'ultra', feel: 'shy', say: 'Oigan… ¿y en el Faro cabrá una más? Aunque sea paradita.' },
          ],
        },
        {
          todo: 'Lleva a Ultravioleta al Faro', goal: { type: 'home' }, place: { spot: 'lighthouse' }, island: 'shimu',
          scene: [
            { who: 'ultra', feel: 'sad', say: 'Siete lugares. Los conté dos veces. No hay ocho.' },
            { who: 'violeta', feel: 'wow', say: '¡Un momento! ¡Esa voz! ¡Yo conozco esa voz! ¡Viene del otro lado de mi pared!' },
            { who: 'ultra', feel: 'wow', say: '¿Tú eres la de los poemas? Llevo toda la vida oyéndolos. Me los sé todos.' },
            { who: 'violeta', feel: 'sad', say: 'Yo decía: «Del otro lado vive alguien». ¡Y todos me decían exagerada!' },
            { who: 'violeta', feel: 'cheer', say: '¡Tengo vecina! Pásale. Siempre dejé un huequito junto a mí, y no sabía para quién.' },
            { cue: 'lamp' },
            { who: 'rojo', feel: 'think', say: '¿Ya? Yo no veo nada.' },
            { who: 'bruma', feel: 'happy', say: 'Espérate tantito. A veces lo más bonito tarda en verse.' },
            { cue: 'bloom' },
            { who: 'lumi', feel: 'wow', say: '¡LAS FLORES! ¡LAS PIEDRAS! ¡TODA LA ISLA!' },
            { who: 'tula', feel: 'wow', say: 'Mmm… Tantos años regando mis flores, y hasta hoy les veo los dibujos.' },
            { who: 'cuarzo', feel: 'shy', say: 'Ya llegué. Vine en el globo, con los ojos cerrados. … ¡Pero vine!' },
            { who: 'ultra', feel: 'wow', say: '¿Todo eso… lo hice yo?' },
            { who: 'bruma', feel: 'happy', say: 'Se siente bonito, ¿verdad? A mí me pasó igualito.' },
            { who: 'lumi', feel: 'proud', say: 'Que no te vean no quiere decir que no estés.' },
            { who: 'lumi', feel: 'cheer', ask: 'A ver, otra vez. ¿Cuántas luces tiene el Faro?', options: [
              { text: '¡Siete!', reply: [{ who: 'violeta', feel: 'wow', say: '¡Cuenta bien! ¡Te falta mi vecina!' }], again: true },
              { text: '¡Ocho!', reply: [{ who: 'ultra', feel: 'cheer', say: '¡Ocho! ¡Aquí! ¡OCHO!' }] },
            ] },
            { who: 'lumi', feel: 'happy', say: 'Y esa noche, por primera vez, el arcoíris se durmió completo.' },
          ],
        },
      ],
      clues: [
        { id: 'brillan', icon: 'gem', text: 'Las piedras brillan por donde pasa alguien que no se ve.' },
        { id: 'mas_alla', icon: 'sparkle', text: 'Más allá del violeta hay una luz que no vemos: la ultravioleta.' },
        { id: 'ocho', icon: 'eyeOff', text: 'Cuando todos cuentan siete colores, alguien grita: «¡Ocho!».' },
      ],
      reward: { pearls: 80, xp: 50, items: [{ item: 'fu_farol_ultra', qty: 1 }], boxes: ['medium'] },
      recap: 'Nadie sí era alguien: se llama Ultravioleta. No se ve, pero hace brillar las flores y las piedras.',
    },
  ],

  after: [
    '¡Hola! Hoy hice una nube con forma de ti.',
    'Rojo no ha dejado de hablar de manzanas. Ya van tres días.',
    '¿Sabes qué es el rocío? Son mis besitos de buenas noches.',
    'Naranja se quedó dormida otra vez. Shhh…',
    'Amarillo dice que el Faro es suyo. Los demás lo dejan creerlo.',
    'Azul me pidió una toalla. Le presté una nube.',
    'Verde lleva toda la mañana sin moverse. Creo que está feliz.',
    'Violeta me escribió un poema. Rima «Bruma» con «espuma».',
    'Le dije buenas noches a Añil. Ahora él me las dice primero.',
    'Antes me escondía cuando venía alguien. Ahora me asomo.',
    'Si un día ves todo blanquito, soy yo. Salúdame.',
    'Las gotitas brillan más cuando están juntas. Como las personas.',
  ],

  last: [
    { who: 'bruma', say: 'Ultravioleta está aquí junto. Salúdala. … No, tantito más a la izquierda.' },
    { who: 'ultra', say: 'Te vi pasar ayer. ¡Te hice señas con las dos manos!' },
    { who: 'ultra', say: 'Si juegas mucho al sol, ponte bloqueador. Yo quiero mucho, pero a veces abrazo de más.' },
    { who: 'bruma', say: 'Estamos jugando a las escondidas con Ultravioleta. La seguimos buscando.' },
    { who: 'ultra', say: 'Hoy me saludó una abeja. ¡Por mi nombre!' },
    { who: 'bruma', say: 'Vino Cuarzo de visita. ¡Se desenrolló él solito!' },
    { who: 'ultra', say: 'Ponte los Lentes de Abeja y busca una flor. ¡Cada una trae su dibujo!' },
    { who: 'ultra', say: 'Todos dicen que el arcoíris tiene siete colores. Tú y yo sabemos un secreto.' },
  ],
};
