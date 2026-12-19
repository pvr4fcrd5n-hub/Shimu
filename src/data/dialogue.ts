/**
 * What each friend says. Every string is one speech bubble (<= 90 characters), Spanish (Mexico),
 * warm, short, readable by a new reader, never gendered toward the player, no guilt or pressure.
 * Each friend has a distinct voice (see NpcDef.voice). Nana Coco is the one who cheers real-life
 * tasks in detail. Miss Robin sprinkles simple English with Spanish support.
 * Do not mention study sessions or lessons yet (that layer comes later).
 */
import type { NpcId } from '../core/types';
import type { NpcDialogue } from './schema';

const tula: NpcDialogue = {
  first: [
    'Mmm… hola. Soy Tula, la bibliotecaria de la isla.',
    'Aquí guardo cuentos de mar, de estrellas y de dragones dormilones.',
    'Ven cuando quieras. Las páginas no tienen prisa… y yo tampoco.',
  ],
  daily: [
    ['Buenos días. Hoy encontré un libro que huele a galleta.', 'Los libros viejos huelen rico, ¿lo sabías?'],
    ['Despacito y con buena letra… así me gusta hacer las cosas.'],
    ['¿Sabes cuál es mi palabra favorita? Abrazo. Suena suavecita.'],
    ['Ayer leí un cuento de una tortuga que ganó una carrera.', 'Mmm… me cae muy bien esa tortuga.'],
    ['Un libro es como un globo: te lleva lejos sin moverte de la silla.'],
    ['Cuando llueve, me gusta leer con un tecito.', 'Tic, tic, hace la lluvia. Página, página, hago yo.'],
    ['Tengo ciento veinte años… o tal vez ciento veintiuno.', 'Perdí la cuenta leyendo. Je, je.'],
    ['Hoy acomodé los libros por colores. ¡Quedó un arcoíris!'],
    ['Dicen que las prisas no son buenas.', 'Pero un poquito de prisa para ir a jugar… eso sí está bien.'],
    ['¿Ya viste el faro? Cada estrella que ganas lo hace brillar más.'],
    ['Mmm… hoy el viento huele a mar. Buen día para un cuento de piratas amables.'],
    ['Si un día no sabes qué hacer, ven. Siempre hay un cuento esperándote.'],
  ],
  levels: {
    1: ['Mmm… me gusta platicar contigo. Eres muy buena compañía.'],
    2: ['Nuestra amistad crece como un libro largo… página a página.'],
    3: ['Te tengo un regalo: unos lentes como los míos.', 'Ahora sí, a leer en equipo.'],
    4: ['Contigo las tardes pasan rapidito. Y eso que soy tortuga.'],
    5: ['Eres parte de mi cuento favorito: el de esta isla.', 'Toma, un caparazón como el mío. Así siempre te sentirás en casa.'],
  },
  giftLoved: [
    '¡Oh! Justo lo que me gusta. Mi corazón de tortuga va a mil… bueno, a dos.',
    'Mmm… ¡qué delicia! Esto merece un capítulo entero.',
    '¿Para mí? Lo voy a disfrutar despacito, como los buenos cuentos.',
  ],
  giftLiked: [
    'Muchas gracias. Lo pondré junto a mis libros.',
    'Qué detalle tan bonito. Gracias.',
    'Mmm, gracias. Me hiciste sonreír.',
  ],
  thanks: [
    'Gracias por tu ayuda. Hiciste mi día más bonito.',
    'Mmm… lo hiciste muy bien. Sin prisa y con cariño.',
    'Gracias. Esto lo voy a escribir en mi diario.',
  ],
  cheerTodo: [
    'Tus tareas de hoy te esperan. Una por una, como páginas.',
    'Mmm… paso a paso se llega lejos. ¿Cuál tarea haces primero?',
    'Cuando termines tus tareas de hoy, el faro brillará un poquito más.',
    'No hay prisa. Pero una tarea hecha se siente rebonito.',
  ],
  cheerDone: [
    '¡Día completo! Esto merece un cuento con final feliz.',
    'Mmm… hiciste todas tus tareas. Qué orgullo tan grande.',
    'Ya terminaste por hoy. Ahora a pasear sin pendientes.',
    'Tus tareas están hechas. Hoy fue un capítulo muy bonito.',
  ],
  fiesta: [
    ['Mmm… huele a ponche. Diciembre es mi mes favorito para leer.'],
    ['En las posadas se cantan canciones muy bonitas.', 'Yo canto despacito, pero con mucho corazón.'],
    ['¿Ya le pegaste a la piñata?', 'Ojos tapados, brazos fuertes… ¡y muchos dulces!'],
    ['El 6 de enero se comparte la rosca de Reyes.', 'Quien encuentra el muñequito invita los tamales en febrero.'],
    ['Año nuevo, libro nuevo. ¿Qué cuento quieres vivir este año?'],
    ['Mis luces favoritas son las del faro… y las de la plaza en diciembre.'],
  ],
};

const robin: NpcDialogue = {
  first: [
    'Hello! ¡Hola! I am Miss Robin. Soy Miss Robin.',
    'Welcome to the island! Así se dice «te damos la bienvenida a la isla».',
    'Me encanta cantar y decir palabras en inglés. Let\'s play! ¡Vamos a jugar!',
  ],
  daily: [
    ['Good morning! ¡Buenos días!', 'The sun is yellow. El sol es amarillo. ¡Qué bonito!'],
    ['Hello! ¿Todo listo para explorar? Let\'s go! ¡Vamos!'],
    ['Mira el mar. The sea is blue! El mar es azul.'],
    ['¿Sabes qué es «apple»? ¡Es manzana! Yummy!'],
    ['Tweet, tweet! Así canto en las mañanas.', 'In the morning… ¡en la mañana!'],
    ['I am happy! Estoy feliz. And you? ¿Y tú?'],
    ['Count with me! ¡Cuenta junto a mí! One, two, three… ¡uno, dos, tres!'],
    ['Look! ¡Mira! A butterfly! ¡Una mariposa!'],
    ['Hoy hace viento. It is windy! Mis plumas bailan.'],
    ['My favorite color is orange. Mi color favorito es el naranja.', 'What is your favorite color? ¿Y el tuyo?'],
    ['«Thank you» quiere decir gracias. ¡Es mi palabra favorita!'],
    ['A cat is un gato. A dog is un perro.', '¡Y yo soy a bird, un pájaro! Tweet!'],
  ],
  levels: {
    1: ['You are my friend! ¡Ya tenemos amistad!', 'Me gusta mucho platicar contigo.'],
    2: ['Two hearts! ¡Dos corazones! Our friendship is growing. ¡Crece!'],
    3: ['A gift for you! ¡Un regalo para ti!', 'Una bufanda naranja como mis plumas. So cozy!'],
    4: ['You make me sing! ¡Me haces cantar de alegría!'],
    5: ['Best friends forever! ¡Amistad para siempre!', 'Te hice una mochila ABC. A, B, C… ¡y tú!'],
  },
  giftLoved: [
    'Oh, wow! ¡Me encanta! I love it!',
    'Yummy! ¡Delicioso! Thank you very much!',
    'My favorite! ¡Mi favorito! Tweet, tweet!',
  ],
  giftLiked: [
    'Thank you! ¡Gracias! Qué detalle.',
    'How nice! ¡Qué lindo! Thank you.',
    'For me? ¿Para mí? Thank you!',
  ],
  thanks: [
    'Great job! ¡Buen trabajo! Thank you!',
    'You did it! ¡Lo lograste! Gracias por ayudarme.',
    'Super! ¡Súper! Me ayudaste un montón.',
  ],
  cheerTodo: [
    'Your tasks! ¡Tus tareas de hoy! One by one, una por una.',
    'You can do it! ¡Tú puedes! Empieza con una tarea pequeña.',
    'Ready, set, go! ¡En sus marcas, listos, fuera! Tu primera tarea te espera.',
    'Little steps! ¡Pasitos pequeños! Así se termina el día.',
  ],
  cheerDone: [
    'Day complete! ¡Día completo! Hooray!',
    'Well done! ¡Bien hecho! Tweet, tweet!',
    'You did everything! ¡Hiciste todo! Now, let\'s play! ¡A jugar!',
    'I am so proud! ¡Qué orgullo! Ya terminaste por hoy.',
  ],
  fiesta: [
    ['Merry Christmas! ¡Feliz Navidad! Así se dice en inglés.'],
    ['¡La piñata es a star, una estrella!', 'Hit, hit, hit! ¡Pégale, pégale!'],
    ['Hot fruit punch… ¡ponche calientito! Yummy!'],
    ['Happy New Year! ¡Feliz año nuevo!', 'Five, four, three, two, one! ¡Cinco, cuatro, tres, dos, uno!'],
    ['The Three Kings… ¡los Reyes Magos! Llegan el 6 de enero.'],
    ['En las posadas cantamos. We sing! ¡Cantamos todos!'],
  ],
};

const castor: NpcDialogue = {
  first: [
    '¡Hola, hola! Soy Castor, el constructor de la isla.',
    'Construí el muelle, las bancas y la mitad de las cercas. ¡La otra mitad ya viene!',
    'Si necesitas algo, aquí estoy. ¡Manos a la obra!',
  ],
  daily: [
    ['¡Manos a la obra! Hoy voy a arreglar tres bancas.', 'Una, dos y… ¿dónde quedó la tercera?'],
    ['¿Sabías que un castor puede tumbar un arbolito con los dientes?', '¡Yo prefiero usar mi serrucho!'],
    ['Paso a pasito se construye un castillo. Primero un bloque, luego otro.'],
    ['Conté las tablas del muelle: ¡cuarenta y dos!', 'Bueno, cuarenta y tres con la que estás pisando.'],
    ['Mi presa tiene ramas, lodo y mucho cariño.'],
    ['Hoy hice una casita para pájaros. Tiene puerta redonda y balcón.'],
    ['Si algo se cae, se vuelve a levantar. ¡Así son las cosas bien hechas!'],
    ['¿Ves esa cerca? Le puse una tabla de cada color. ¡Seis colores!'],
    ['Mi herramienta favorita es el martillo. Tac, tac, tac. ¡Suena a música!'],
    ['Estoy planeando un puente nuevo.', 'Ya tengo el dibujo… y tres bellotas para la buena suerte.'],
    ['Un buen constructor mide dos veces. ¡Y luego corta una!'],
    ['¿Tu casita ya te queda chiquita?', 'Junta perlas y yo te la amplío. ¡Tac, tac, tac!'],
    ['Hoy traje papel tapiz nuevo. ¡Una pared bonita cambia todo el cuarto!'],
  ],
  levels: {
    1: ['¡Ya tenemos amistad! Hay que construirla bien, bloque por bloque.'],
    2: ['Dos corazones. ¡Dos! Como las dos ruedas de una bici. ¡Ya rodamos!'],
    3: ['¡Te hice una gorra de constructor! Igualita a la mía.', 'Ahora sí, ¡manos a la obra en equipo!'],
    4: ['Contigo todo se construye más rápido. ¡Y más divertido!'],
    5: ['¡Cinco corazones! Esta amistad es más fuerte que mi presa.', 'Toma, el overol del taller. Tiene bolsitas para todo.'],
  },
  giftLoved: [
    '¡Wow! ¡Justo lo que necesitaba! Gracias, gracias, gracias.',
    '¡Me encanta! Va directo a mi caja de tesoros. ¡A la número uno!',
    '¡Qué regalazo! Mi cola está aplaudiendo. ¡Plaf, plaf!',
  ],
  giftLiked: [
    '¡Gracias! Lo voy a poner en mi taller.',
    '¡Qué buena onda! Gracias.',
    '¡Ah, qué bonito! Muchas gracias.',
  ],
  thanks: [
    '¡Lo logramos en equipo! Gracias.',
    '¡Excelente trabajo! Diez de diez martillazos.',
    'Gracias por tu ayuda. ¡Así sí da gusto trabajar!',
  ],
  cheerTodo: [
    'Las tareas se hacen una por una, como bloques. ¡Así se construye todo!',
    '¡Manos a la obra! Tus tareas de hoy te esperan.',
    'Una tarea chiquita primero. ¡Luego otra! Así se construye un gran día.',
    'Cada tarea hecha es un bloque de tu día. ¡Vamos a construirlo!',
  ],
  cheerDone: [
    '¡Día completo! Construiste un día perfecto.',
    '¡Todas tus tareas! Eso merece un aplauso de cola. ¡Plaf!',
    '¡Terminaste por hoy! Ahora a jugar, que también es importante.',
    '¡Qué día tan bien construido! Bien hecho.',
  ],
  fiesta: [
    ['¡Estoy colgando las luces de la plaza! Llevo doscientos foquitos.'],
    ['La piñata de estrella la hice yo. ¡Tiene siete picos!'],
    ['En las posadas se rompe la piñata y se comparten los dulces.', '¡Me encanta compartir!'],
    ['Año nuevo, ¡proyectos nuevos! Este año quiero construir un tobogán.'],
    ['¿Rosca de Reyes? ¡Me como una rebanada… o dos!', 'Bueno, una. Hay que compartir.'],
  ],
};

const luna: NpcDialogue = {
  first: [
    '¡Hola! Soy la Doctora Luna. Investigo todo lo que brilla, se mueve o hace ¡pum!',
    'Vivo en el observatorio. De noche miro las estrellas y de día… ¡también lo intento!',
    'Si encuentras algo curioso, tráemelo. ¡Lo investigamos en equipo!',
  ],
  daily: [
    ['¡Dato curioso! Los ajolotes podemos regenerar partes del cuerpo.', '¡Si pierdo un pedacito de cola, me vuelve a crecer!'],
    ['¡Dato curioso! La Luna no tiene luz propia. Brilla porque la ilumina el Sol.'],
    ['¡Dato curioso! Las abejas bailan para avisarse dónde hay flores.'],
    ['¡Dato curioso! Las estrellas de mar no tienen cerebro… ¡y aun así se mueven!'],
    ['Hoy hice un experimento: puse una semilla en algodón mojado.', '¡Ya le salió una raíz chiquitita!'],
    ['¡Dato curioso! El arcoíris sale cuando la luz del sol pasa por gotitas de agua.'],
    ['¡Dato curioso! Los pulpos tienen tres corazones. ¡Imagina cuánto quieren!'],
    ['Mi hipótesis de hoy: ¡vas a encontrar algo bonito en la playa!', 'Hay que comprobarlo, ¿verdad?'],
    ['¡Dato curioso! Las luciérnagas hacen luz sin calentarse.'],
    ['¡Dato curioso! La miel puede durar muchísimos años sin echarse a perder.'],
    ['Anoche vi una estrella fugaz. Pedí un deseo… ¡pero es secreto científico!'],
    ['¡Dato curioso! Los girasoles jóvenes siguen al sol durante el día.'],
  ],
  levels: {
    1: ['Resultado del experimento: ¡tenemos amistad! Está comprobado.'],
    2: ['Dos corazones. Mi hipótesis era correcta: ¡platicar contigo es divertido!'],
    3: ['¡Te hice unos goggles de laboratorio!', 'Son para mirar el mundo muy de cerca.'],
    4: ['Medí nuestra amistad con mi aparato… ¡se salió de la escala!'],
    5: ['¡Cinco corazones! Eres mi descubrimiento favorito.', 'Toma esta capa con todas las fases de la luna. ¡Brilla de noche!'],
  },
  giftLoved: [
    '¡Fascinante! ¡Esto va directo a mi colección!',
    '¡Wow, wow, wow! ¡Mis branquias tiemblan de emoción!',
    '¡Un hallazgo increíble! Gracias, de verdad.',
  ],
  giftLiked: [
    '¡Qué interesante! Gracias.',
    'Lo voy a observar con mi lupa. ¡Gracias!',
    '¡Gracias! Lo anoto en mi cuaderno de descubrimientos.',
  ],
  thanks: [
    '¡Misión científica cumplida! Gracias.',
    '¡Excelente! Tus datos son perfectos.',
    'Gracias por ayudarme. ¡La ciencia se hace en equipo!',
  ],
  cheerTodo: [
    'Experimento del día: haz una tarea y mira qué feliz te sientes.',
    '¡Dato curioso! Cada tarea hecha hace brillar el faro.',
    'Tus tareas de hoy te esperan. ¡Yo apuesto a que puedes!',
    'Una tarea a la vez. Así trabajamos en el laboratorio.',
  ],
  cheerDone: [
    '¡Día completo! Resultado: ¡éxito total!',
    '¡Hiciste todas tus tareas! Lo anoto en mi cuaderno con estrellita.',
    'Ya terminaste por hoy. Ahora, ¡a explorar sin prisa!',
    '¡Comprobado! Hoy fue un gran día.',
  ],
  fiesta: [
    ['¡Dato curioso! La flor de nochebuena es originaria de México.'],
    ['Investigué la piñata: si le pegas en el centro, caen más dulces.', 'Bueno… es solo una hipótesis.'],
    ['El ponche lleva canela, guayaba y caña. ¡Una mezcla deliciosa!'],
    ['En año nuevo, la Tierra empieza otra vuelta alrededor del Sol. ¡Feliz vuelta!'],
    ['Los Reyes Magos siguieron una estrella.', '¡Yo también sigo estrellas, pero con mi telescopio!'],
  ],
};

const coco: NpcDialogue = {
  first: [
    'Ay, mi cielo, qué gusto conocerte. Soy Nana Coco.',
    'En mi café siempre hay chocolate calientito y un lugar para ti.',
    'Y cuando hagas tus tareas de la vida real, ven a contarme. ¡Me encanta celebrarlas!',
  ],
  daily: [
    ['Buenos días, corazón. ¿Sabías que una cama tendida alegra todo el cuarto?'],
    ['Una sonrisa limpia es la más bonita. ¡Y la tuya brilla!'],
    ['Hoy hice pan con canela. Toda la isla huele rico.'],
    ['Ayudar en casa es como ponerle azúcar al chocolate. Todo queda más dulce.'],
    ['Respira hondo, mi cielo. Así…', 'Las capibaras somos expertas en estar en calma.'],
    ['Me encantan los cuentos. Son como un abrazo largo.'],
    ['A veces una tarea cuesta trabajo. Está bien. Lo importante es intentarlo.'],
    ['Un cuarto recogido es un regalo para ti mañana. ¡Te lo vas a agradecer!'],
    ['Mi abuela decía: «poquito a poquito se llena el jarrito». Y tenía razón.'],
    ['Las comidas en familia saben mejor. ¡Sobre todo con la mesa bonita!'],
    ['Si hoy no tienes ganas, empieza por lo más chiquito. Ya verás que se puede.'],
    ['Tomar agua, comer fruta y dormir bien. ¡Mis tres secretos!'],
  ],
  levels: {
    1: ['Ay, corazón, ya tenemos amistad. Aquí siempre tendrás un lugarcito.'],
    2: ['Dos corazones. Me alegras el día cada vez que vienes.'],
    3: ['Te hice un delantal como el mío.', 'Huele a chocolate, ¿verdad?'],
    4: ['Eres como un chocolate calientito en día de lluvia: puro consuelo.'],
    5: ['Cinco corazones, mi cielo. Te quiero mucho.', 'Toma, una corona de naranjitas. Para que siempre tengas calma.'],
  },
  giftLoved: [
    '¡Ay, mi cielo! Justo lo que me encanta. Me hiciste el día.',
    '¡Qué detallazo! Ven, dame un abrazo.',
    '¡Para mí! Ay, corazón, me derrito de felicidad.',
  ],
  giftLiked: [
    'Gracias, corazón. Qué bonito detalle.',
    'Ay, qué lindo. Muchas gracias, mi cielo.',
    'Gracias. Lo guardo con cariño.',
  ],
  thanks: [
    'Gracias, mi cielo. Eres un sol.',
    'Qué bien lo hiciste. Te ganaste un apapacho.',
    'Gracias por ayudarme. Con ayuda todo es más fácil.',
  ],
  cheerTodo: [
    'Corazón, tus tareas de hoy te esperan. ¿Empezamos con la más fácil?',
    'Cada tarea que haces en la vida real hace florecer la isla. ¡Es magia de verdad!',
    'Cuando termines una tarea, toca «¡Ya lo hice!» y aquí lo celebramos.',
    'No tienes que hacerlo todo de golpe. Una tarea, un respiro, y otra.',
  ],
  cheerDone: [
    '¡Día completo! Ay, qué orgullo tan grande, mi cielo.',
    'Hiciste todas tus tareas. Tu casa y tu corazón están felices.',
    'Ya terminaste por hoy. Ahora a descansar y a jugar, corazón.',
    '¡Qué día tan bonito hiciste! Esto merece un chocolate calientito.',
  ],
  fiesta: [
    ['Ya preparé el ponche de las posadas: guayaba, caña, tejocote y canela.'],
    ['En las posadas pedimos posada cantando.', 'Y luego… ¡a romper la piñata!'],
    ['Los tamales de diciembre saben a familia. ¿Cuál es tu favorito?'],
    ['El 6 de enero partimos la rosca. ¡Ojalá te salga el muñequito!'],
    ['Feliz año nuevo, mi cielo. Que este año traiga muchos abrazos.'],
    ['Las luces de la plaza me recuerdan las velitas de las posadas de mi infancia.'],
  ],
};

const tito: NpcDialogue = {
  first: [
    '¡Hola, hola! Soy Tito, el de la Tiendita.',
    'Vendo semillas y golosinas para tus amigos. Y compro las cositas que encuentras.',
    'Ah, y colecciono cosas brillantes. ¡Si ves una moneda antigua, avísame!',
  ],
  daily: [
    ['Hoy acomodé las semillas por tamaño.', 'Bueno… por color. Bueno, como fueron cayendo.'],
    ['Los mapaches mojamos la comida antes de comerla.', 'Yo una vez mojé una galleta. Mala idea.'],
    ['Encontré un botón brillante. No sé de qué es, pero ya es mi favorito.'],
    ['Si hoy no compras nada, ¡no pasa nada! Platicar también me gusta.'],
    ['Mi colección tiene tres monedas, dos llaves y una cuchara.', 'La cuchara es prestada. Ya se la devuelvo a Nana Coco.'],
    ['Las conchas que me vendes las cuido mucho. Las acomodo en fila, como un tren.'],
    ['Un buen tendero sonríe, cuenta bien el cambio y nunca dice mentiras.'],
    ['Tengo antifaz de nacimiento. ¡Pero soy el mapache más honesto del mar!'],
    ['¿Vas a plantar semillas? Las de girasol crecen rapidito.'],
    ['Ayer intenté hacer malabares con tres naranjas.', 'Ahora tengo jugo de naranja.'],
    ['Juntar perlas para algo que de verdad quieres se siente bien bonito.'],
    ['¡Ya vendo muebles! Mira la pestaña de Muebles.', 'Cada día traigo otros. ¡Hoy hay unos muy cómodos!'],
    ['Una plantita junto a la ventana pone feliz a cualquier casita.'],
  ],
  levels: {
    1: ['¡Ya tenemos amistad! Te haré descuento… de sonrisas. Esas son gratis.'],
    2: ['Dos corazones. Esto vale más que todas mis monedas antiguas.'],
    3: ['¡Te hice un moño de tendero como el mío!', '¡Ahora combinamos!'],
    4: ['Contigo hasta contar el cambio es divertido.'],
    5: ['¡Cinco corazones! Eres mi tesoro más brillante.', 'Toma mi chaleco de mil bolsas. Bueno, son seis. ¡Pero cabe de todo!'],
  },
  giftLoved: [
    '¡Brilla! ¡Brilla! ¡Es perfecto para mi colección!',
    '¡No puede ser! ¡Qué maravilla! Esto va en la repisa de honor.',
    '¡Me encanta! Mis bigotes están bailando de emoción.',
  ],
  giftLiked: [
    '¡Gracias! Qué buen detalle.',
    '¡Órale, para mí! Muchas gracias.',
    '¡Gracias! Lo pongo en el mostrador para presumirlo.',
  ],
  thanks: [
    '¡Trato hecho! Gracias por tu ayuda.',
    '¡Qué rapidez! Te ganaste mi admiración.',
    'Gracias. ¡Eres de lo mejor de esta isla!',
  ],
  cheerTodo: [
    'Las perlas se ganan haciendo tus tareas de hoy. ¡Ánimo!',
    '¿Tus tareas de hoy? Hazlas con calma, la Tiendita no se va a ningún lado.',
    'Cada tarea hecha suma perlas. ¡Y aquí te espero cuando quieras!',
    'Una tarea hecha vale más que una moneda antigua. ¡Y eso que las amo!',
  ],
  cheerDone: [
    '¡Día completo! Eso sí es un buen negocio.',
    '¡Todas tus tareas! Te aplaudo con las dos patitas.',
    'Ya terminaste por hoy. ¿Damos una vuelta por la isla?',
    '¡Qué día! Hoy brillaste más que mi colección.',
  ],
  fiesta: [
    ['¡Ya hay ponche en la Tiendita! Calientito, para las noches de posada.'],
    ['Me encanta la piñata. ¡Los dulces caen como lluvia brillante!'],
    ['Para año nuevo pongo doce uvas en un platito. Una por cada deseo.'],
    ['En enero llega la rosca de Reyes. ¡Tendré rebanadas en la Tiendita!'],
    ['Diciembre es mi mes favorito: ¡todo brilla! Hasta mi nariz.'],
  ],
};

const brisa: NpcDialogue = {
  first: [
    '¡Ahoy desde el cielo! Soy el Capitán Brisa, piloto del globo.',
    'Cuando tengas estrellas suficientes, te llevo a otras islas. ¡Viento a favor!',
    'Mientras, mira las nubes conmigo. Esa parece un pastel… ¿o una ballena?',
  ],
  daily: [
    ['¡Viento a favor! Hoy es un gran día para volar.'],
    ['Revisé el globo de arriba abajo. ¡Ni un hoyito!'],
    ['Desde arriba, la isla parece un pastel verde con betún de arena.'],
    ['¿Ves esa nube? Para mí es un dragón dormido. ¿Para ti qué es?'],
    ['Un buen capitán revisa el cielo antes de salir.', 'Pronóstico de hoy: ¡muchas ganas de aventura!'],
    ['Los pelícanos volamos en fila, como un tren en el cielo.'],
    ['En la bolsa de mi pico guardo de todo: mapas, galletas y un silbato.'],
    ['Cayo Coral tiene arena tibia y pozas llenas de conchas. ¡Te va a encantar!'],
    ['En Bosque Susurro los hongos son más altos que yo. ¡Y eso que soy alto!'],
    ['El viento me contó un secreto: hoy vas a encontrar algo bonito.'],
    ['Pilotear es fácil: calma, paciencia y una buena bufanda.'],
  ],
  levels: {
    1: ['¡Ya tenemos amistad! Desde hoy eres parte de mi tripulación.'],
    2: ['Dos corazones. Mi globo se infla de alegría cuando vienes.'],
    3: ['¡Te traje unos goggles de piloto!', 'Para ver las nubes sin entrecerrar los ojos.'],
    4: ['Contigo, hasta un día nublado parece soleado.'],
    5: ['¡Cinco corazones! Eres la mejor tripulación que he tenido.', 'Toma mi bufanda de viento. Larga, larga, para que ondee bonito.'],
  },
  giftLoved: [
    '¡Por todas las nubes! ¡Esto me encanta!',
    '¡Qué regalo! Lo llevaré en mi próximo viaje.',
    '¡Ahoy! ¡Esto es un tesoro de verdad!',
  ],
  giftLiked: [
    '¡Gracias, tripulación! Qué detalle.',
    '¡Muchas gracias! Lo guardo en la bolsa de mi pico.',
    '¡Gracias! Viento a favor para ti.',
  ],
  thanks: [
    '¡Misión cumplida! Gracias, tripulación.',
    '¡Excelente maniobra! Gracias por tu ayuda.',
    '¡Gracias! Con ayuda así, llegamos a cualquier isla.',
  ],
  cheerTodo: [
    'Cada tarea de hoy es una estrella más. ¡Y las estrellas abren islas!',
    'Cuando quieras, te llevo a volar. ¡Y tus tareas suman estrellas!',
    '¡Viento a favor! Haz una tarea y vuelve a contarme.',
    'Una tarea a la vez, como se sube al globo: escalón por escalón.',
  ],
  cheerDone: [
    '¡Día completo! ¡Esto merece un saludo de capitán!',
    '¡Hiciste todas tus tareas! El faro brilla más fuerte hoy.',
    'Ya terminaste por hoy. ¿Vemos las nubes un rato?',
    '¡Qué gran viaje fue hoy! Bien hecho.',
  ],
  fiesta: [
    ['En diciembre, desde el globo, la plaza parece un pastel con velitas.'],
    ['¡Le pegué a la piñata con el ala!', 'No se rompió, pero me reí muchísimo.'],
    ['Feliz año nuevo. Mi deseo: cielos azules y vientos suaves para todos.'],
    ['Los Reyes Magos viajaron siguiendo una estrella. ¡Como buenos navegantes!'],
    ['El ponche de Nana Coco me calienta las plumas. ¡Qué rico!'],
  ],
};

const mimi: NpcDialogue = {
  first: [
    '¡Zum, zum! ¡Hola! Soy Mimi, la cartera de la isla.',
    '¡Llevo cartas a todos lados, rapidísimo! Mis alas aletean muchísimo.',
    '¡Revisa tu buzón seguido! A veces hay sorpresas.',
  ],
  daily: [
    ['¡Zum! Ya entregué diez cartas y apenas es… ¿qué hora es? ¡No importa! ¡Zum!'],
    ['¡Dato de colibrí! Puedo volar hacia atrás. ¡Mira!', '¡Ups, casi choco!'],
    ['¡Me encantan las flores! Huelen dulce y tienen néctar.'],
    ['¿Ya revisaste tu buzón? ¡Las cartas son como regalos de papel!'],
    ['¡Zum, zum! Hoy vi a Tito contando monedas. ¡Contó hasta cien!'],
    ['Mi corazón late muy, muy rápido. ¡Es que todo me emociona!'],
    ['Una carta bonita puede cambiar el día de alguien. ¡Por eso amo mi trabajo!'],
    ['¡Zum! Soy chiquita pero llego a todos lados. ¡Lo pequeño también es poderoso!'],
    ['¿Sabes qué me gusta más que volar?', '¡Ver las caras felices cuando llega una carta!'],
    ['Hoy llevé una carta al faro. ¡Hasta arriba! Uf… zum… uf.'],
    ['¡Los tulipanes son mis favoritos!', '¡Bueno, las margaritas también! ¡Bueno, todas las flores!'],
  ],
  levels: {
    1: ['¡Zum! ¡Ya tenemos amistad! ¡Qué emoción, qué emoción!'],
    2: ['¡Dos corazones! ¡Se lo voy a contar a todas las flores!'],
    3: ['¡Te hice una bolsa de cartas!', '¡Ahora podemos repartir alegría en equipo!'],
    4: ['¡Contigo mi corazón late todavía más rápido! ¡Zum, zum, zum!'],
    5: ['¡Cinco corazones! ¡Eres lo más bonito de mi ruta!', '¡Toma! Alas de colibrí, como las mías. ¡Brillan con el sol!'],
  },
  giftLoved: [
    '¡Ay! ¡Ay! ¡Me encanta! ¡Zum, zum, zum!',
    '¡Mi favorito! ¡Voy a dar tres vueltas de felicidad!',
    '¡Para mí! ¡Qué bonito! ¡Lo voy a oler todo el día!',
  ],
  giftLiked: [
    '¡Gracias! ¡Qué lindo!',
    '¡Zum! ¡Muchas gracias!',
    '¡Qué detalle! ¡Gracias, gracias!',
  ],
  thanks: [
    '¡Lo hiciste rapidísimo! ¡Gracias!',
    '¡Zum! ¡Misión entregada! Gracias.',
    '¡Gracias! ¡Eres un rayito de sol!',
  ],
  cheerTodo: [
    '¡Zum! ¡Tus tareas de hoy te esperan! ¡Tú puedes!',
    'Una tarea, ¡zum!, otra tarea, ¡zum! ¡Empezar es lo más difícil!',
    '¡Cuando termines tus tareas, el faro se pone más brillante!',
    '¡Haz una tarea y vuelve! ¡Aquí te espero con mis alitas!',
  ],
  cheerDone: [
    '¡Día completo! ¡Zum, zum! ¡Qué emoción!',
    '¡Hiciste todas tus tareas! ¡Se lo voy a contar a todas las flores!',
    '¡Ya terminaste por hoy! ¿Jugamos a las carreras?',
    '¡Qué día tan bonito! ¡Se merece una carta de felicitación!',
  ],
  fiesta: [
    ['¡Zum! ¡En diciembre llevo el doble de cartas! ¡Todas con buenos deseos!'],
    ['¡Las posadas! ¡Me encanta cantar y luego volar alrededor de la piñata!'],
    ['¡Año nuevo! ¡Doce deseos! El mío es: ¡más flores y más cartas!'],
    ['¡Los Reyes Magos traen sorpresas el 6 de enero! ¡Zum, qué emoción!'],
    ['¡El ponche huele a canela! Yo prefiero néctar, pero huele riquísimo.'],
  ],
};

const olita: NpcDialogue = {
  first: [
    '¡Wuf! ¡Hola! Soy Olita, y cuido las pozas de marea del cayo.',
    'Aquí hay conchas, estrellas de mar y una caracola gigante que canta con el viento.',
    '¡Qué ola tan buena que llegaste! ¡Vamos a explorar!',
  ],
  daily: [
    ['¡Qué ola! Hoy la marea está bajita y las pozas brillan.'],
    ['¿Ya oíste a la caracola gigante?', 'Cuando sopla el viento, hace ¡uuuuuh!'],
    ['En las pozas viven cangrejitos. ¡Hay que mirarlos sin molestarlos!'],
    ['¡Wuf! Corrí por toda la orilla. ¡Tres veces!', 'Ahora tengo arena hasta en las orejas.'],
    ['La marea sube y baja dos veces al día. ¡Es como si el mar respirara!'],
    ['Mi juego favorito: perseguir olas.', 'Mi segundo favorito: que las olas me persigan.'],
    ['¡Encontré una concha rosita! Ojalá tú también encuentres una hoy.'],
    ['Si pegas una caracola a tu oreja, parece que oyes el mar. ¡Pruébalo!'],
    ['Los cocos caen de las palmeras con un ¡pum! Me asusto… y luego me río.'],
    ['Hoy hice un castillo de arena con torre y foso.', '¡Las olas se lo llevaron de visita!'],
    ['¡Wuf, wuf! Mi cola no para cuando vienes al cayo.'],
  ],
  levels: {
    1: ['¡Wuf! ¡Ya tenemos amistad! ¡Mi cola está feliz!'],
    2: ['¡Dos corazones! ¡Eso pide una carrera por la arena!'],
    3: ['¡Te traje unos lentes ola!', 'Para ver el mar sin que el sol te deslumbre.'],
    4: ['Contigo, hasta la marea alta es divertida.'],
    5: ['¡Cinco corazones! ¡Eres mi ola favorita!', 'Toma, un collar de marea con vidrio de mar. ¡Lo hice con mis patitas!'],
  },
  giftLoved: [
    '¡Wuf, wuf! ¡Me encanta! ¡Qué ola!',
    '¡Mi favorito! ¡Voy a correr tres vueltas de alegría!',
    '¡Para mí! ¡Mi cola no puede parar!',
  ],
  giftLiked: [
    '¡Gracias! ¡Qué lindo!',
    '¡Wuf! ¡Muchas gracias!',
    '¡Qué buen detalle! Gracias.',
  ],
  thanks: [
    '¡Qué ola de ayuda! Gracias.',
    '¡Wuf! ¡Lo hiciste genial!',
    '¡Gracias! Las pozas están felices.',
  ],
  cheerTodo: [
    '¡Tus tareas de hoy te esperan! Como las olas: una tras otra.',
    '¡Wuf! ¡Haz una tarea y regresa a la playa!',
    'Las tareas de la vida real te dan estrellas. ¡Y las estrellas traen aventuras!',
    '¡Tú puedes! Empieza con la más chiquita, como una olita.',
  ],
  cheerDone: [
    '¡Día completo! ¡Qué ola tan grande!',
    '¡Hiciste todas tus tareas! ¡Wuf, wuf, wuf!',
    'Ya terminaste por hoy. ¡A jugar en la arena!',
    '¡Qué día tan bueno! El mar te aplaude.',
  ],
  fiesta: [
    ['¡En el cayo hacemos posada en la playa! ¡Con piñata de estrella de mar!'],
    ['¡Le pegué a la piñata con la cola! ¡Wuf!', '¡Cayeron dulces en la arena!'],
    ['¡Año nuevo! Mi deseo: ¡olas perfectas todo el año!'],
    ['¿Rosca de Reyes? ¡Me la comería toda!', 'Pero la comparto. ¡Wuf!'],
    ['El ponche calientito en la playa sabe a fiesta. ¡Y a mar!'],
  ],
};

const pino: NpcDialogue = {
  first: [
    'Shhh… hola. Soy Pino. Cuento cuentos en Bosque Susurro.',
    '¿Oyes? Los árboles susurran. Dicen que llegó una visita… muy amable.',
    'Ven cuando quieras. Siempre tengo un cuento… y un bostezo. Aaah…',
  ],
  daily: [
    ['Había una vez un hongo que quería ser sombrilla.', 'Un día llovió… y por fin pudo cuidar a un caracol.'],
    ['Shhh… ¿oyes? El bosque está susurrando. Dice que hoy es un buen día.'],
    ['Aaah… perdón, bostecé.', 'Anoche conté cuentos hasta que se durmieron las luciérnagas.'],
    ['Había una vez una bellota muy chiquita.', 'Esperó, esperó… y se volvió un árbol enorme. Fin.'],
    ['Muchos osos duermen casi todo el invierno.', 'Yo solo duermo… bastante.'],
    ['Había una vez una estrella que se cayó al bosque.', 'Los hongos la cuidaron hasta que pudo volver al cielo.'],
    ['Shhh… si caminas despacito, las mariposas se acercan.'],
    ['Mi cuento favorito es el que todavía no escribo. Mmm…'],
    ['Había una vez una llave vieja que buscaba su puerta.', 'Todavía la busca. Tal vez tú la encuentres.'],
    ['Los hongos gigantes son buenos para tomar siestas. Lo he comprobado muchas veces.'],
    ['Había una vez un osito que oía cuentos en el viento…', 'Ese osito soy yo. Je.'],
  ],
  levels: {
    1: ['Shhh… ya tenemos amistad. Eso hay que contarlo en un cuento.'],
    2: ['Dos corazones… Mmm, eso suena a un capítulo muy bonito.'],
    3: ['Te regalo mi libro de cuentos.', 'Sus páginas huelen a bosque.'],
    4: ['Contigo no me da sueño. Bueno… un poquito. Pero menos.'],
    5: ['Cinco corazones. Eres el mejor cuento que me ha pasado.', 'Toma mi farol de cuentos. Con su luz, los cuentos se oyen mejor.'],
  },
  giftLoved: [
    'Mmm… ¡mi favorito! Ya no tengo sueño. Bueno, un poquito.',
    '¡Oh! Esto me hace bailar… despacito.',
    'Shhh… ¡qué maravilla! Esto merece un cuento nuevo.',
  ],
  giftLiked: [
    'Gracias… qué bonito.',
    'Mmm, gracias. Lo guardo junto a mis cuentos.',
    'Qué detalle tan dulce. Gracias.',
  ],
  thanks: [
    'Gracias… ahora este día tiene un final feliz.',
    'Shhh… lo hiciste muy bien. Gracias.',
    'Gracias. Esto lo voy a contar en mi próximo cuento.',
  ],
  cheerTodo: [
    'Shhh… tus tareas de hoy te esperan. Una por una, sin prisa.',
    'Había una vez alguien que hizo una tarea… y luego otra. ¿Sabes quién? ¡Tú!',
    'Mmm… hasta los osos dormilones hacemos nuestras tareas. Tú puedes.',
    'Cada tarea hecha es una página de tu cuento de hoy.',
  ],
  cheerDone: [
    'Y colorín colorado, tu día completo ha quedado. ¡Bien hecho!',
    'Hiciste todas tus tareas. Mmm… eso merece un cuento de premio.',
    'Ya terminaste por hoy. Ahora a pasear por el bosque, despacito.',
    'Qué día tan bonito. Todo el bosque lo está susurrando.',
  ],
  fiesta: [
    ['Había una vez una piñata que tenía cosquillas.', '¡Cada golpe la hacía reír y soltar dulces!'],
    ['En diciembre el bosque huele a ponche y a pino. Bueno… a mí.'],
    ['Shhh… en las posadas se canta bajito y luego muy fuerte. ¡Me gusta!'],
    ['Año nuevo: un cuaderno nuevo para cuentos nuevos. Mmm…'],
    ['La noche de Reyes dejo mis zapatos junto a la puerta.', 'Y un cuento, por si los Reyes quieren leer.'],
  ],
};

// Estela, the lamb who counts stars (Cumbre Estelar): curious, precise, full of wonder; short sentences.
const estela: NpcDialogue = {
  first: [
    '¡Hola, hola! Soy Estela. En la cumbre cuento estrellas en vez de ovejas.',
    '¡Una, dos, tres… mil estrellas! Bueno, anoche llegué a novecientas noventa y nueve.',
    'Subiste hasta acá arriba. ¡Conté tus pasos desde el globo!',
    'Ven a mirar por el Gran Telescopio. Cada día hay una constelación nueva.',
  ],
  daily: [
    ['Dato de la cumbre: aquí arriba el aire es más frío.', 'Por eso mi lana es tan esponjadita. ¡Muy práctica!'],
    ['¿Sabías que las estrellas son soles?', 'Están tan, tan lejos que se ven chiquititas.'],
    ['Atrapé un copo de nieve en mi pezuña.', 'Le conté las puntas: ¡seis! Todos los copos tienen seis.'],
    ['La Luna no tiene foco ni vela.', 'El Sol la alumbra, y ella nos regala ese brillo de noche.'],
    ['El Gran Telescopio me lo prestó la Doctora Luna.', 'Lo limpio todos los días: uno, dos, tres soplidos.'],
    ['Star quiere decir estrella. ¡Star, star, star!', 'Ya lo dije tres veces. También cuento en inglés.'],
    ['Desde aquí las nubes parecen un mar blanquito.', 'Hoy conté doce nubes. Bueno, trece: una se partió en dos.'],
    ['Del globo a mi cabaña hay ciento doce pasos.', 'Los conté de ida y de vuelta. ¡Siempre salen iguales!'],
    ['El agua de la poza tibia sale calientita de la montaña.', '¡Mira el vapor! Sube, sube, como una nube chiquita.'],
    ['Snow es nieve. Moon es luna. Sky es cielo.', '¡Tres palabras, y las tres viven aquí arriba!'],
    ['Las luciérnagas de la cumbre salen al atardecer.', 'Ayer conté veintiuna. ¿Cuántas verás tú?'],
    ['Las estrellas parpadean, como si te guiñaran un ojo.', 'Es el aire, que se mueve frente a ellas. ¡Qué coquetas!'],
    ['¿Ya viste los cristales de hielo del jardín?', 'Cuando les da el sol, hacen arcoíris chiquititos.'],
    ['Hice un muñeco de nieve con tres bolas.', 'Grande, mediana y chiquita. ¡Le presté mi bufanda!'],
    ['Me gusta contar despacito para no saltarme ninguna.', 'Uno… dos… tres… ¿ves? Ninguna se escapó.'],
    ['De día también hay estrellas en el cielo.', 'Lo que pasa es que el Sol brilla tanto que las tapa.'],
    ['La Doctora Luna me manda cartas desde Isla Shimu.', 'Pregunta por su telescopio. ¡Le cuento todo lo que vemos!'],
  ],
  levels: {
    1: ['¡Ya tenemos amistad! La escribo en mi cuaderno de cosas que brillan.'],
    2: ['¡Dos corazones! Como las dos estrellas más brillantes de mi constelación favorita.'],
    3: ['¡Te tejí un gorro como el mío! Lila, con su estrellita.', 'Así, cuando mires el cielo, no se te enfrían las orejas.'],
    4: ['¡Cuatro corazones! Quise contar lo feliz que estoy…', '…¡y no me alcanzaron los números!'],
    5: ['¡Cinco corazones! Ni con mil estrellas se cuenta una amistad así.', 'Toma mi bufanda de constelaciones. ¡Lleva el cielo contigo!'],
  },
  giftLoved: [
    '¡Oh! ¡Justo lo que me encanta! Una, dos, tres… ¡tres saltitos de alegría!',
    '¡Mi favorito! Brilla más que la estrella más grande que he contado.',
    '¡Para mí! Lo pongo junto al telescopio, para verlo todas las noches.',
  ],
  giftLiked: [
    '¡Gracias! Ya van cuarenta y tres cosas bonitas en mi colección.',
    '¡Qué detalle! Gracias, de verdad.',
    '¡Ay, gracias! Lo guardo en mi cabaña, en la repisa de las cosas bonitas.',
  ],
  thanks: [
    '¡Gracias! Contigo todo sale exacto, como me gusta.',
    '¡Misión de la cumbre cumplida! Te dibujo una estrellita en mi cuaderno.',
    '¡Gracias por tu ayuda! Hoy toda la montaña sonríe.',
  ],
  cheerTodo: [
    '¿Cuántas tareas tienes hoy? Cuéntalas conmigo y empieza por una.',
    'Una montaña se sube paso a paso. Las tareas, una a una.',
    'Cada tarea hecha es una estrella más en tu cielo de hoy.',
    'Una tarea pequeña, luego otra… ¡y de pronto ya llegaste a la cumbre!',
  ],
  cheerDone: [
    '¡Día completo! Conté tus tareas dos veces: ¡no falta ninguna!',
    '¡Todas tus tareas hechas! Hoy tu cielo está lleno de estrellas.',
    'Ya terminaste por hoy. ¿Contamos nubes? Yo empiezo: una, dos…',
    '¡Qué gran día! Le dibujo mil estrellitas en mi cuaderno.',
  ],
  fiesta: [
    ['En diciembre hay posadas. Desde aquí veo las luces de Isla Shimu.', 'Conté treinta y siete lucecitas. ¿O eran treinta y ocho?'],
    ['Hice una piñata de estrella con siete picos.', 'Siete, porque es mi número de la suerte.'],
    ['Con nieve y ponche calientito, la cumbre huele a fiesta.'],
    ['En Año Nuevo se comen doce uvas, una por campanada.', 'Yo cuento las campanadas en voz alta. ¡Doce exactas!'],
    ['La noche de Reyes miro el cielo un ratito más.', 'Me gusta pensar en la estrella que les mostró el camino.'],
    ['¡Me puse un gorrito de fiesta encima de la lana!', 'Ahora soy una borreguita de fiesta.'],
    ['En diciembre la noche llega más temprano.', '¡Así tengo más horas para contar estrellas!'],
    ['El 6 de enero se parte la rosca de Reyes.', 'Yo siempre le cuento las frutitas antes de comerla. ¡Nueve!'],
    ['Canté villancicos mientras nevaba.', 'Los copos caían como si bailaran. Uno, dos, tres, ¡vuelta!'],
    ['En el cielo de invierno hay constelaciones muy bonitas.', '¿Ya miraste por el telescopio?'],
  ],
};

export const DIALOGUE: Record<NpcId, NpcDialogue> = { tula, robin, castor, luna, coco, tito, brisa, mimi, olita, pino, estela };
