/** Chats with the words of "Inglés para empezar", in the order of its lessons. How they are written: docs/CHATS.md. */
import type { ChatDef } from '../schema';

export const BASE_CHATS: ChatDef[] = [
  {
    id: 'robin-1', npc: 'robin', level: 1, title: '¡Hola, Miss Robin!', needs: [],
    hello: { en: 'Hello, {you}! I am so happy to see you!', es: '¡Hola, {you}! ¡Qué gusto me da verte!', feel: 'wave' },
    turns: [
      {
        kind: 'do', ask: { en: 'Can you wave to me, too?', es: '¿Tú también me saludas con la mano?', feel: 'wave' },
        options: [
          { act: 'sleep', back: { en: 'Good night? No, no! Wake up, please!', es: '¿Buenas noches? ¡No, no! ¡Despierta, por favor!', feel: 'laugh' } },
          { act: 'wave', ok: true, back: { en: 'Hello, hello, hello! I love it!', es: '¡Hola, hola, hola! ¡Me encanta!', feel: 'cheer' } },
          { act: 'jump', back: { en: 'Wow! That is a big jump. Now, wave to me!', es: '¡Guau! Qué salto tan grande. ¡Ahora salúdame con la mano!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'How are you today?', es: '¿Cómo estás hoy?', feel: 'talk' },
        options: [
          { en: 'I am fine, thank you.', es: 'Estoy muy bien, gracias.', ok: true, back: { en: 'Great! I am fine, too.', es: '¡Qué bueno! Yo también estoy muy bien.', feel: 'cheer' } },
          { en: 'I am a banana.', es: 'Soy un plátano.', back: { en: 'A banana? But you are not yellow!', es: '¿Un plátano? ¡Pero si no eres de color amarillo!', feel: 'laugh' } },
          { en: 'I am happy!', es: '¡Estoy muy feliz!', ok: true, back: { en: 'Me too! Happy, happy, happy!', es: '¡Yo también! ¡Feliz, feliz, feliz!', feel: 'spin' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Oh, look! A little bird. Tell it your name.', es: '¡Ay, mira! Un pajarito. Dile cómo te llamas.', feel: 'surprise' },
        words: ['My', 'name', 'is', '{you}'], end: '.', es: 'Me llamo {you}.',
        back: { en: 'It says, "Hello, {you}!" It likes your name.', es: 'Dice: «¡Hola, {you}!». Le gusta tu nombre.', feel: 'nod' },
      },
      {
        kind: 'give', ask: { en: 'The little bird is hungry. An apple, please!', es: 'El pajarito tiene hambre. ¡Una manzana, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'apple' }, ok: true, back: { en: 'Yum! It says, "Thank you!"', es: '¡Qué rico! Dice: «¡Gracias!».', feel: 'heart' } },
          { thing: { is: 'shoes' }, back: { en: 'Shoes? A bird does not eat shoes!', es: '¿Zapatos? ¡El pajarito no come zapatos!', feel: 'laugh' } },
          { thing: { is: 'bed' }, back: { en: 'A bed! It is not sleepy. It is hungry!', es: '¡Una cama! No tiene sueño. ¡Tiene hambre!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Now it is happy, and it sleeps. What do we say?', es: 'Ya está feliz, y se durmió. ¿Qué le decimos?', feel: 'think' },
        options: [
          { en: 'Good morning!', es: '¡Buenos días!', back: { en: 'Oh no, now it is awake again!', es: '¡Ay, no, ya se despertó otra vez!', feel: 'surprise' } },
          { en: 'Good night!', es: '¡Buenas noches!', ok: true, back: { en: 'Good night, little bird…', es: 'Buenas noches, pajarito…', feel: 'shy' } },
          { en: 'Red, blue, green!', es: '¡Rojo, azul, verde!', back: { en: 'Pretty colors! But it wants to sleep.', es: '¡Qué bonitos colores! Pero quiere dormir.', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'You are a good friend, {you}. Goodbye!', es: 'Qué gran amistad la nuestra, {you}. ¡Adiós!', feel: 'wave' },
  },
  {
    id: 'mimi-1', npc: 'mimi', level: 1, title: 'Cartas de colores', needs: ['ingles-inicio/colores/colores'],
    hello: { en: 'Zoom, zoom! Hello, {you}! Oh no, my letters! Help me!', es: '¡Zum, zum! ¡Hola, {you}! ¡Ay, no, mis cartas! ¡Ayúdame!', feel: 'spin' },
    turns: [
      {
        kind: 'give', ask: { en: 'Oh, the wind! My letter is blue. The blue one, please!', es: '¡Ay, este viento! Mi carta es azul. ¡La azul, por favor!', feel: 'surprise' },
        options: [
          { thing: { is: 'letter', color: 'red' }, back: { en: 'Red? Oh, that is a love letter! Do not look, please!', es: '¿Roja? ¡Ay, esa es una carta de amor! ¡No mires, por favor!', feel: 'shy' } },
          { thing: { is: 'letter', color: 'yellow' }, back: { en: 'Yellow? That is a letter for the sun! Blue, please!', es: '¿Amarilla? ¡Esa es una carta para el sol! ¡La azul, por favor!', feel: 'laugh' } },
          { thing: { is: 'letter', color: 'blue' }, ok: true, back: { en: 'Blue, blue, blue! Thank you, thank you! Zoom!', es: '¡Azul, azul, azul! ¡Gracias, gracias! ¡Zum!', feel: 'spin' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'It is for my friend, the frog! What color is a frog?', es: '¡Es para mi amiga la rana! ¿De qué color es una rana?', feel: 'think' },
        options: [
          { en: 'It is pink.', es: 'Es rosa.', back: { en: 'A pink frog? No, no! That is a pig in a hat!', es: '¿Una rana rosa? ¡No, no! ¡Ese es un cerdito con sombrero!', feel: 'laugh' } },
          { en: 'It is green.', es: 'Es verde.', ok: true, back: { en: 'Yes, green! Hello, frog! A letter for you!', es: '¡Sí, verde! ¡Hola, rana! ¡Una carta para ti!', feel: 'wave' } },
          { en: 'It is white.', es: 'Es blanca.', back: { en: 'White? Look, look! Is my friend in the milk?', es: '¿Blanca? ¡A ver, a ver! ¿Mi amiga se metió en la leche?', feel: 'surprise' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'I am a fast little bird! Fly with me, {you}! Zoom!', es: '¡Soy un pajarito muy veloz! ¡Vuela conmigo, {you}! ¡Zum!', feel: 'cheer' },
        options: [
          { act: 'fly', ok: true, back: { en: 'You fly! Red house, blue house, yellow house… Zoom!', es: '¡Estás volando! Casa roja, casa azul, casa amarilla… ¡Zum!', feel: 'spin' } },
          { act: 'sleep', back: { en: 'You sleep? Oh no, now my letters sleep, too! Fly, fly!', es: '¿Te duermes? ¡Ay, no, ya se durmieron también mis cartas! ¡A volar, a volar!', feel: 'surprise' } },
          { act: 'dance', back: { en: 'I love your dance! But birds fly! Zoom, zoom!', es: '¡Me encanta tu baile! ¡Pero los pájaros vuelan! ¡Zum, zum!', feel: 'dance' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'And a letter for the red house! Zoom! Where is it?', es: '¡Y una carta para la casa roja! ¡Zum! ¿Dónde está?', feel: 'think' },
        words: ['The', 'red', 'house', 'is', 'here'], end: '!', es: '¡La casa roja está aquí!',
        back: { en: 'Here? Zoom! Oh no… That is the window, not the door!', es: '¿Aquí? ¡Zum! Ay, no… ¡Entré por la ventana, no por la puerta!', feel: 'laugh' },
      },
      {
        kind: 'give', ask: { en: 'And now, a flower for me! I love pink and I love purple!', es: '¡Y ahora, una flor para mí! ¡Me encanta el rosa y me encanta el morado!', feel: 'heart' },
        options: [
          { thing: { is: 'rose', color: 'pink' }, ok: true, back: { en: 'Pink! For me? Oh, thank you! I love it!', es: '¡Rosa! ¿Para mí? ¡Ay, gracias! ¡Me encanta!', feel: 'heart' } },
          { thing: { is: 'rose', color: 'brown' }, back: { en: 'Brown? Yum, a chocolate flower! But I love pink!', es: '¿Café? ¡Qué rico, una flor de chocolate! ¡Pero a mí me encanta el rosa!', feel: 'laugh' } },
          { thing: { is: 'rose', color: 'purple' }, ok: true, back: { en: 'Purple! Purple! I am so happy! Zoom, zoom!', es: '¡Morada! ¡Morada! ¡Qué feliz estoy! ¡Zum, zum!', feel: 'spin' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, {you}! Zoom! Oh… my bag! Hello again! Zoom!', es: '¡Adiós, {you}! ¡Zum! Ay… ¡mi bolsa! ¡Hola otra vez! ¡Zum!', feel: 'wave' },
  },
  {
    id: 'castor-1', npc: 'castor', level: 1, title: 'Una casa muy chiquita', needs: ['ingles-inicio/numeros/del-1-al-10'],
    hello: { en: 'Hello, {you}! Look, a little house for a little friend!', es: '¡Hola, {you}! ¡Mira, una casa chiquita para alguien chiquito!', feel: 'cheer' },
    turns: [
      {
        kind: 'say', ask: { en: 'I count my blocks. Five, six, seven… What is next?', es: 'Cuento mis bloques. Cinco, seis, siete… ¿Qué sigue?', feel: 'think' },
        options: [
          { en: 'Ten!', es: '¡Diez!', back: { en: 'Ten? But eight and nine want to play, too!', es: '¿Diez? ¡Pero el ocho y el nueve también quieren jugar!', feel: 'sad' } },
          { en: 'One!', es: '¡Uno!', back: { en: 'One? Oh no, not again! One, two, three, four…', es: '¿Uno? ¡Ay, no, otra vez no! Uno, dos, tres, cuatro…', feel: 'surprise' } },
          { en: 'Eight!', es: '¡Ocho!', ok: true, back: { en: 'Eight! Nine! Ten! Good! Now, the house!', es: '¡Ocho! ¡Nueve! ¡Diez! ¡Muy bien! ¡Ahora sí, la casa!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'My friend wants two doors. Two, please!', es: 'Mi amigo quiere dos puertas. ¡Dos, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'door' }, back: { en: 'One? My friend goes in… and then? One more, please!', es: '¿Una? Mi amigo entra… ¿y luego? ¡Una más, por favor!', feel: 'think' } },
          { thing: { is: 'door', n: 2 }, ok: true, back: { en: 'One, two! Hello, house! Goodbye, house! I love it!', es: '¡Una, dos! ¡Hola, casa! ¡Adiós, casa! ¡Me encanta!', feel: 'wave' } },
          { thing: { is: 'door', n: 4 }, back: { en: 'Four doors? That is not a house. That is a car!', es: '¿Cuatro puertas? Eso no es una casa. ¡Eso es un coche!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Now the windows! One, two, three… What do I need?', es: '¡Ahora las ventanas! Una, dos, tres… ¿Qué me falta?', feel: 'think' },
        words: ['You', 'need', 'one', 'more', 'window'], end: '!', es: '¡Te falta una ventana más!',
        back: { en: 'Yes! One more! And one more! And one more! And…', es: '¡Sí! ¡Una más! ¡Y una más! ¡Y una más! Y…', feel: 'spin' },
      },
      {
        kind: 'do', ask: { en: 'And now I need one star for my house! Be my star!', es: '¡Y ahora necesito una estrella para mi casa! ¡Sé mi estrella!', feel: 'talk' },
        options: [
          { act: 'star', ok: true, back: { en: 'One, two, three, four, five! A star with two eyes!', es: '¡Una, dos, tres, cuatro, cinco puntas! ¡Una estrella con dos ojos!', feel: 'cheer' } },
          { act: 'sit', back: { en: 'You sit on my house? No, no! It is very little!', es: '¿Te sientas en mi casa? ¡No, no! ¡Es muy chiquita!', feel: 'surprise' } },
          { act: 'heart', back: { en: 'One heart for me? Thank you! And one star, please!', es: '¿Un corazón para mí? ¡Gracias! ¡Y una estrella, por favor!', feel: 'shy' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Good! Now my little friend. One snail, please!', es: '¡Muy bien! Ahora, mi amigo chiquito. ¡Un caracol, por favor!', feel: 'nod' },
        options: [
          { thing: { is: 'snail', n: 2 }, back: { en: 'Two? One is my friend. And you, who are you?', es: '¿Dos? Uno es mi amigo. Y tú, ¿quién eres?', feel: 'surprise' } },
          { thing: { is: 'cow' }, back: { en: 'One cow? In my little house? Goodbye, house!', es: '¿Una vaca? ¿En mi casa chiquita? ¡Adiós, casa!', feel: 'laugh' } },
          { thing: { is: 'snail' }, ok: true, back: { en: 'Hello, my friend! Look, a house for you!', es: '¡Hola, amigo mío! ¡Mira, una casa para ti!', feel: 'heart' } },
        ],
      },
    ],
    bye: { en: 'Oh… A snail has a house! One snail, two houses! Goodbye!', es: 'Ay… ¡El caracol ya tenía casa! ¡Un caracol, dos casas! ¡Adiós!', feel: 'laugh' },
  },
  {
    id: 'mora-1', npc: 'mora', level: 1, title: 'La poción traviesa', needs: ['ingles-inicio/saludos/emociones'],
    hello: { en: 'Bubble, bubble, magic! Hello, {you}! Smell my potion!', es: '¡Blup, blup, magia! ¡Hola, {you}! ¡Huele mi poción!', feel: 'wave' },
    turns: [
      {
        kind: 'give', ask: { en: 'Oh, I am so thirsty! Help me, please!', es: '¡Ay, qué sed tengo! ¡Ayúdame, por favor!', feel: 'sad' },
        options: [
          { thing: { is: 'boot' }, back: { en: 'A boot? Oh, the smell! And I can\'t drink it!', es: '¿Una bota? ¡Ay, qué olor! ¡Y no me la puedo beber!', feel: 'surprise' } },
          { thing: { is: 'water' }, ok: true, back: { en: 'Yum! Oh no… This is my potion, not the water!', es: '¡Qué rico! Ay, no… ¡Esta es mi poción, no el agua!', feel: 'surprise' } },
          { thing: { is: 'bread' }, back: { en: 'Yum, for later! But I am not hungry. I am thirsty!', es: '¡Qué rico, para al rato! Pero no tengo hambre. ¡Tengo sed!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Oh, my potion! Now I want my mom! How do I feel?', es: '¡Ay, mi poción! ¡Ahora quiero a mi mamá! ¿Cómo me siento?', feel: 'sad' },
        options: [
          { en: 'You are sad.', es: 'Estás triste.', ok: true, back: { en: 'Yes, so sad! And now I am happy! What a potion!', es: '¡Sí, qué triste! ¡Y ahora estoy feliz! ¡Qué poción!', feel: 'cheer' } },
          { en: 'You are hungry.', es: 'Tienes hambre.', back: { en: 'Hungry? I do not want a cookie. I want my mom!', es: '¿Hambre? No quiero una galleta. ¡Quiero a mi mamá!', feel: 'sad' } },
          { en: 'You are happy.', es: 'Estás feliz.', back: { en: 'Happy? No! Look, there is water in my eyes!', es: '¿Feliz? ¡No! ¡Mira, tengo agua en los ojos!', feel: 'no' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'And you? One little drink… How are you now?', es: '¿Y tú? Un traguito… ¿Cómo estás ahora?', feel: 'talk' },
        words: ['I', 'am', 'happy', 'and', 'hungry'], end: '!', es: '¡Estoy feliz y con hambre!', also: [['I', 'am', 'hungry', 'and', 'happy']],
        back: { en: 'Happy and hungry? Me too! It is a cookie potion!', es: '¿Feliz y con hambre? ¡Yo también! ¡Es poción de galleta!', feel: 'dance' },
      },
      {
        kind: 'do', ask: { en: 'One more drink! Now you are tired. Very, very tired!', es: '¡Otro traguito! Ahora tienes sueño. ¡Mucho, mucho sueño!', feel: 'think' },
        options: [
          { act: 'jump', back: { en: 'You jump? You are not tired! You are a happy frog!', es: '¿Saltas? ¡Tú no tienes sueño! ¡Pareces una rana feliz!', feel: 'laugh' } },
          { act: 'dance', back: { en: 'What a dance! Now I am tired, and you are not!', es: '¡Qué baile! ¡Ahora la que tiene sueño soy yo, y tú no!', feel: 'surprise' } },
          { act: 'sleep', ok: true, back: { en: 'Good night! And… good morning! My magic is fast!', es: '¡Buenas noches! Y… ¡buenos días! ¡Mi magia es muy rápida!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Look! My potion is red! It says, "No, no!" Why?', es: '¡Mira! ¡Mi poción está roja! Dice: «¡No, no!». ¿Por qué?', feel: 'surprise' },
        options: [
          { en: 'It is thirsty.', es: 'Tiene sed.', back: { en: 'Thirsty? But it is a drink!', es: '¿Tiene sed? ¡Pero si es una bebida!', feel: 'laugh' } },
          { en: 'It is angry.', es: 'Está enojada.', ok: true, back: { en: 'Yes, very angry! It wants to be soup, not a potion!', es: '¡Sí, enojadísima! ¡Quiere ser sopa, no poción!', feel: 'nod' } },
          { en: 'It is tired.', es: 'Está cansada.', back: { en: 'Tired? Look! It jumps, and it is on my hat!', es: '¿Cansada? ¡Mira! ¡Salta, y ya está en mi sombrero!', feel: 'no' } },
        ],
      },
    ],
    bye: { en: 'Good, good! Today we have soup! Goodbye, {you}!', es: '¡Bueno, bueno! ¡Hoy hay sopa! ¡Adiós, {you}!', feel: 'wave' },
  },
  {
    id: 'pino-1', npc: 'pino', level: 1, title: 'Una cama para todos', needs: ['ingles-inicio/familia/familia'],
    hello: { en: 'Hello, {you}… Tonight my family sleeps in my little bed.', es: 'Hola, {you}… Esta noche mi familia duerme en mi camita.', feel: 'shy' },
    turns: [
      {
        kind: 'do', ask: { en: 'This is my mom. She is so happy! She wants a hug!', es: 'Ella es mi mamá. ¡Está muy feliz! ¡Quiere un abrazo!', feel: 'hug' },
        options: [
          { act: 'hide', back: { en: 'You hide? She is big, but she is a very nice mom!', es: '¿Te escondes? Es grandota, ¡pero es una mamá muy linda!', feel: 'laugh' } },
          { act: 'hug', ok: true, back: { en: 'A big, big hug! Now Dad wants one, and Grandpa, too!', es: '¡Qué abrazote! Ahora mi papá quiere uno, ¡y mi abuelo también!', feel: 'heart' } },
          { act: 'dance', back: { en: 'You dance, and Mom dances, too! And the hug?', es: 'Tú bailas, ¡y mi mamá también! ¿Y el abrazo?', feel: 'dance' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'And look, this is my mom\'s mom. Who is she?', es: 'Y mira, ella es la mamá de mi mamá. ¿Quién es?', feel: 'talk' },
        options: [
          { en: 'She is your baby.', es: 'Es tu bebé.', back: { en: 'My baby? But she says, "Pino, you are my baby!"', es: '¿Mi bebé? Pero si ella me dice: «¡Pino, tú eres mi bebé!».', feel: 'shy' } },
          { en: 'She is your sister.', es: 'Es tu hermana.', back: { en: 'My sister is four. She is not my mom\'s mom!', es: 'Mi hermana tiene cuatro años. ¡No es la mamá de mi mamá!', feel: 'laugh' } },
          { en: 'She is your grandma.', es: 'Es tu abuela.', ok: true, back: { en: 'Yes, Grandma! She has honey in her hat. Always!', es: '¡Sí, mi abuela! Trae miel en el sombrero. ¡Siempre!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'My baby brother is sad. He wants his teddy bear.', es: 'Mi hermanito bebé está triste. Quiere su osito de peluche.', feel: 'sad' },
        options: [
          { thing: { is: 'teddy_bear' }, ok: true, back: { en: 'Oh, look! A little bear with a very little bear!', es: '¡Ay, mira! ¡Un osito con un osito más chiquito!', feel: 'heart' } },
          { thing: { is: 'bear' }, back: { en: 'Oh! That is not a teddy bear. That is my dad!', es: '¡Ay! Ese no es un osito de peluche. ¡Ese es mi papá!', feel: 'surprise' } },
          { thing: { is: 'drum' }, back: { en: 'A drum? Boom, boom! Now Grandpa is not happy!', es: '¿Un tambor? ¡Bum, bum! ¡Ahora mi abuelo no está contento!', feel: 'no' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Good night… Oh! Who is this, on my nose?', es: 'Buenas noches… ¡Ay! ¿Quién es, aquí en mi nariz?', feel: 'surprise' },
        words: ['It', 'is', 'your', 'little', 'sister'], end: '.', es: 'Es tu hermanita.',
        back: { en: 'My sister, my mom, my dad… and no bed for me!', es: 'Mi hermana, mi mamá, mi papá… ¡y ya no hay cama para mí!', feel: 'think' },
      },
      {
        kind: 'give', ask: { en: 'I am so tired. Where do I sleep? In my hat?', es: 'Tengo mucho sueño. ¿Dónde duermo? ¿En mi sombrero?', feel: 'sad' },
        options: [
          { thing: { is: 'cactus' }, back: { en: 'A cactus? A bear on a cactus? Not today, thank you!', es: '¿Un cactus? ¿Un oso en un cactus? ¡Hoy no, gracias!', feel: 'laugh' } },
          { thing: { is: 'piano' }, back: { en: 'A piano is for music. And my grandma loves to dance!', es: 'Un piano es para hacer música. ¡Y a mi abuela le encanta bailar!', feel: 'no' } },
          { thing: { is: 'sofa' }, ok: true, back: { en: 'A sofa for me! So good… Oh. Hello, Mom. Hello, Dad.', es: '¡Un sofá para mí! Qué rico… Ah. Hola, mamá. Hola, papá.', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'Good night, {you}. Good night, Mom. Good night, Dad…', es: 'Buenas noches, {you}. Buenas noches, mamá. Buenas noches, papá…', feel: 'wave' },
  },
  {
    id: 'luna-1', npc: 'luna', level: 1, title: 'Un robot muy raro', needs: ['ingles-inicio/yo/cuerpo'],
    hello: { en: 'Hello, {you}! Fun fact: my new robot can\'t see me!', es: '¡Hola, {you}! Dato curioso: ¡mi robot nuevo no puede verme!', feel: 'wave' },
    turns: [
      {
        kind: 'give', ask: { en: 'It needs two eyes. Cookies are good eyes. Two, please!', es: 'Necesita dos ojos. Las galletas son buenos ojos. ¡Dos, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'cookie', n: 4 }, back: { en: 'Four eyes? It sees you, me, and all my secrets!', es: '¿Cuatro ojos? ¡Te ve a ti, a mí y todos mis secretos!', feel: 'laugh' } },
          { thing: { is: 'cookie', n: 2 }, ok: true, back: { en: 'One eye, two eyes! Look, it sees you! It likes you!', es: '¡Un ojo, dos ojos! ¡Mira, ya te ve! ¡Le caes bien!', feel: 'cheer' } },
          { thing: { is: 'cookie' }, back: { en: 'One eye? Now it is a pirate robot! One more, please!', es: '¿Un ojo? ¡Ahora es un robot pirata! ¡Uno más, por favor!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'It has a mouth, too! What does my robot say?', es: '¡También tiene boca! ¿Qué dice mi robot?', feel: 'think' },
        words: ['I', 'see', 'with', 'my', 'eyes'], end: '!', es: '¡Veo con mis ojos!',
        back: { en: 'Wow! It sees with cookies, and it is happy!', es: '¡Guau! ¡Ve con galletas, y está feliz!', feel: 'spin' },
      },
      {
        kind: 'give', ask: { en: 'But it has no nose! An orange nose, please!', es: '¡Pero no tiene nariz! ¡Una nariz anaranjada, por favor!', feel: 'surprise' },
        options: [
          { thing: { is: 'carrot' }, ok: true, back: { en: 'What a nose! It smells cookies… Oh no! Its eyes!', es: '¡Qué nariz! Huele a galletas… ¡Ay, no! ¡Son sus ojos!', feel: 'laugh' } },
          { thing: { is: 'strawberry' }, back: { en: 'A red nose? Then my robot is cold! Orange, please!', es: '¿Una nariz roja? ¡Entonces mi robot tiene frío! ¡Anaranjada, por favor!', feel: 'no' } },
          { thing: { is: 'banana' }, back: { en: 'A yellow nose? Now it is a duck, not a robot!', es: '¿Una nariz amarilla? ¡Ahora es un pato, no un robot!', feel: 'think' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'It has two arms! Hands up, robot! And you, {you}!', es: '¡Tiene dos brazos! ¡Arriba las manos, robot! ¡Y tú, {you}!', feel: 'cheer' },
        options: [
          { act: 'sit', back: { en: 'You sit, and my robot sits, too. On my foot!', es: 'Tú te sientas, y mi robot también. ¡En mi pie!', feel: 'surprise' } },
          { act: 'hug', back: { en: 'A robot hug! It has cold arms! Now, hands up!', es: '¡Un abrazo de robot! ¡Tiene los brazos fríos! ¡Ahora, manos arriba!', feel: 'hug' } },
          { act: 'hands_up', ok: true, back: { en: 'Two hands, four hands! And my hands, too! Six!', es: '¡Dos manos, cuatro manos! ¡Y las mías también! ¡Seis!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Dance, robot! Oh… it can\'t dance. Look at it! Why?', es: '¡Baila, robot! Ay… no puede bailar. ¡Míralo! ¿Por qué?', feel: 'think' },
        options: [
          { en: 'It has no nose!', es: '¡No tiene nariz!', back: { en: 'No nose? Look, the carrot! Yum… no, no, no!', es: '¿No tiene nariz? ¡Mira, la zanahoria! Qué rica… ¡no, no, no!', feel: 'laugh' } },
          { en: 'It has no legs!', es: '¡No tiene piernas!', ok: true, back: { en: 'No legs! Oh, silly me! I need… two bananas!', es: '¡No tiene piernas! ¡Ay, qué cabeza la mía! Necesito… ¡dos plátanos!', feel: 'laugh' } },
          { en: 'It has no arms!', es: '¡No tiene brazos!', back: { en: 'No arms? It has two! Hands up, robot! See?', es: '¿No tiene brazos? ¡Tiene dos! ¡Manos arriba, robot! ¿Ves?', feel: 'nod' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, {you}! My robot says, "Goodbye, Cookie!"', es: '¡Adiós, {you}! Mi robot dice: «¡Adiós, Galleta!».', feel: 'wave' },
  },
  {
    id: 'estela-1', npc: 'estela', level: 1, title: 'Diez abrigos', needs: ['ingles-inicio/yo/ropa', 'ingles-inicio/mundo/clima'],
    hello: { en: 'Hello, {you}! One cold nose, two cold ears! Come in!', es: '¡Hola, {you}! ¡Una nariz fría, dos orejas frías! ¡Pásale!', feel: 'wave' },
    turns: [
      {
        kind: 'say', ask: { en: 'Look! White, white, white! How is the weather today?', es: '¡Mira! ¡Blanco, blanco, blanco! ¿Cómo está el clima hoy?', feel: 'surprise' },
        options: [
          { en: 'It is snowy.', es: 'Está nevando.', ok: true, back: { en: 'Snowy! One, two, three… a hundred little stars!', es: '¡Nieve! Una, dos, tres… ¡cien estrellitas!', feel: 'spin' } },
          { en: 'It is sunny.', es: 'Está soleado.', back: { en: 'Sunny? Then why is my nose an ice cream?', es: '¿Soleado? ¿Entonces por qué mi nariz parece un helado?', feel: 'laugh' } },
          { en: 'It is hot.', es: 'Hace calor.', back: { en: 'Hot? My ten socks say, "No, no, no!"', es: '¿Calor? Mis diez calcetines dicen: «¡No, no, no!».', feel: 'no' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'It is so cold! Dance with me! One, two, three!', es: '¡Qué frío hace! ¡Baila conmigo! ¡Un, dos, tres!', feel: 'dance' },
        options: [
          { act: 'lie', back: { en: 'You are in the snow! So cold! Now you are an ice cream!', es: '¡Te acostaste en la nieve! ¡Qué frío! ¡Ahora eres un helado!', feel: 'surprise' } },
          { act: 'dance', ok: true, back: { en: 'One, two, three! One, two, three! My feet are hot!', es: '¡Un, dos, tres! ¡Un, dos, tres! ¡Ya se me calentaron los pies!', feel: 'dance' } },
          { act: 'think', back: { en: 'You think? I think, too. I think it is cold! Dance!', es: '¿Estás pensando? Yo también. ¡Pienso que hace frío! ¡A bailar!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'But look, my hands are cold! One hand, two hands!', es: 'Pero mira, ¡mis manos están frías! ¡Una mano, dos manos!', feel: 'sad' },
        options: [
          { thing: { is: 'hat' }, back: { en: 'One hat? One, two… I have two hands!', es: '¿Un sombrero? Una, dos… ¡Yo tengo dos manos!', feel: 'think' } },
          { thing: { is: 'boots' }, back: { en: 'Boots on my hands? One, two, three, four feet!', es: '¿Botas en las manos? ¡Uno, dos, tres, cuatro pies!', feel: 'laugh' } },
          { thing: { is: 'gloves' }, ok: true, back: { en: 'One glove, two gloves! Hello, happy hands!', es: '¡Un guante, dos guantes! ¡Hola, manos felices!', feel: 'wave' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Hat, scarf, boots, gloves… What do I put on now?', es: 'Gorro, bufanda, botas, guantes… ¿Y ahora qué me pongo?', feel: 'think' },
        words: ['Put', 'on', 'your', 'green', 'coat'], end: '.', es: 'Ponte tu abrigo verde.', also: [['Put', 'your', 'green', 'coat', 'on']],
        back: { en: 'Green coat, blue coat, red coat… Ten! I am so big!', es: 'Abrigo verde, abrigo azul, abrigo rojo… ¡Diez! ¡Qué grandota estoy!', feel: 'spin' },
      },
      {
        kind: 'give', ask: { en: 'Look, now it is sunny! Ten coats, and I am so hot!', es: '¡Mira, ya salió el sol! ¡Diez abrigos, y qué calor tengo!', feel: 'surprise' },
        options: [
          { thing: { is: 'ice_cream' }, ok: true, back: { en: 'Yum! Ice cream! Oh… it is on my ten coats!', es: '¡Qué rico! ¡Helado! Ay… ¡ya está en mis diez abrigos!', feel: 'laugh' } },
          { thing: { is: 'coat' }, back: { en: 'One more coat? Eleven? Now I am a hot potato!', es: '¿Otro abrigo? ¿Once? ¡Ahora soy una papa caliente!', feel: 'no' } },
          { thing: { is: 'sunglasses' }, ok: true, back: { en: 'Ten coats and sunglasses! Look at me, {you}!', es: '¡Diez abrigos y lentes de sol! ¡Mírame, {you}!', feel: 'cheer' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, coats! Goodbye, {you}! Oh… Snow? My coats!', es: '¡Adiós, abrigos! ¡Adiós, {you}! Ay… ¿Nieve? ¡Mis abrigos!', feel: 'surprise' },
  },
  {
    id: 'tula-1', npc: 'tula', level: 1, title: '¿Dónde están mis lentes?', needs: ['ingles-inicio/yo/casa', 'ingles-inicio/yo/donde'],
    hello: { en: 'Hello, {you}. Slowly, slowly… I can\'t find my glasses.', es: 'Hola, {you}. Despacito, despacito… No encuentro mis lentes.', feel: 'sad' },
    turns: [
      {
        kind: 'say', ask: { en: 'I look here, I look there… Where are they?', es: 'Busco por aquí, busco por allá… ¿Dónde están?', feel: 'think' },
        options: [
          { en: 'They are in the kitchen.', es: 'Están en la cocina.', ok: true, back: { en: 'In the kitchen… I look in the soup. No glasses!', es: 'En la cocina… Busco en la sopa. ¡No hay lentes!', feel: 'no' } },
          { en: 'They are on your nose!', es: '¡Están en tu nariz!', ok: true, back: { en: 'On my rose? I look, I look… No glasses on my rose!', es: '¿«Rose»? ¿En mi rosa? Busco, busco… ¡En mi rosa no hay lentes!', feel: 'think' } },
          { en: 'They are under the bed.', es: 'Están debajo de la cama.', ok: true, back: { en: 'Under the bed… One sock, and a very old banana!', es: 'Debajo de la cama… ¡Un calcetín y un plátano muy viejo!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'I can\'t see in my wardrobe. A lamp, please.', es: 'No veo nada en mi ropero. Una lámpara, por favor.', feel: 'talk' },
        options: [
          { thing: { is: 'lamp' }, ok: true, back: { en: 'Now I see! A coat, a hat and a duck. No glasses!', es: '¡Ahora sí veo! Un abrigo, un sombrero y un pato. ¡Lentes no!', feel: 'surprise' } },
          { thing: { is: 'toilet' }, back: { en: 'A toilet? In my wardrobe? Oh no, thank you!', es: '¿Una taza de baño? ¿En mi ropero? ¡Ay, no, gracias!', feel: 'laugh' } },
          { thing: { is: 'chair' }, back: { en: 'A chair… I sit, and I see my feet. A lamp, please.', es: 'Una silla… Me siento, y me veo los pies. Una lámpara, por favor.', feel: 'nod' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Are they on your back? Turn around, please.', es: '¿Los traes en la espalda? Date la vuelta, por favor.', feel: 'think' },
        options: [
          { act: 'hide', back: { en: 'You hide, too? Like my glasses! Turn, please.', es: '¿Tú también te escondes? ¡Igual que mis lentes! Date la vuelta, por favor.', feel: 'laugh' } },
          { act: 'sit', back: { en: 'You sit? Oh! Are my glasses under you?', es: '¿Te sientas? ¡Ay! ¿Y si mis lentes están debajo de ti?', feel: 'surprise' } },
          { act: 'turn', ok: true, back: { en: 'No glasses… I turn, too. Oh! My house turns with me!', es: 'No hay lentes… Yo también me doy la vuelta. ¡Ay! ¡Mi casa gira conmigo!', feel: 'spin' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Not in, not on, not under! {you}, where are they?', es: '¡Ni adentro, ni encima, ni debajo! {you}, ¿dónde están?', feel: 'sad' },
        words: ['They', 'are', 'on', 'your', 'nose'], end: '!', es: '¡Están en tu nariz!',
        back: { en: 'On my… nose? Oh! Hello, my dear glasses!', es: '¿En mi… nariz? ¡Ay! ¡Hola, mis queridos lentes!', feel: 'laugh' },
      },
      {
        kind: 'say', ask: { en: 'Now it is night. Where do I put my glasses?', es: 'Ya es de noche. ¿Dónde pongo mis lentes?', feel: 'talk' },
        options: [
          { en: 'In the fridge.', es: 'En el refrigerador.', back: { en: 'With the cheese? Oh, my nose is cold!', es: '¿Con el queso? ¡Ay, qué fría mi nariz!', feel: 'laugh' } },
          { en: 'Under the rug.', es: 'Debajo del tapete.', back: { en: 'I walk on my rug! Oh, my poor glasses!', es: '¡Yo camino sobre el tapete! ¡Ay, mis pobres lentes!', feel: 'no' } },
          { en: 'Next to your bed.', es: 'Junto a tu cama.', ok: true, back: { en: 'Next to my bed. Slowly, slowly… Very good!', es: 'Junto a mi cama. Despacito, despacito… ¡Muy bien!', feel: 'nod' } },
        ],
      },
    ],
    bye: { en: 'Thank you. Oh! Now I see you, {you}. What a nice nose!', es: 'Gracias. ¡Ah! Ahora sí te veo, {you}. ¡Qué bonita nariz!', feel: 'heart' },
  },
  {
    id: 'coco-1', npc: 'coco', level: 1, title: 'El café al revés', needs: ['ingles-inicio/yo/comida', 'ingles-inicio/yo/tengo'],
    hello: { en: 'Hello, my dear {you}! What a day! Can you help me?', es: '¡Hola, {you}, mi cielo! ¡Qué día! ¿Me ayudas?', feel: 'hug' },
    turns: [
      {
        kind: 'give', ask: { en: 'The rabbit says, "I don\'t like carrots. Pizza, please!"', es: 'El conejo dice: «No me gustan las zanahorias. ¡Pizza, por favor!».', feel: 'surprise' },
        options: [
          { thing: { is: 'carrot' }, back: { en: 'It says, "Carrots, carrots, carrots! Not today!"', es: 'Dice: «¡Zanahorias, zanahorias, zanahorias! ¡Hoy no!».', feel: 'no' } },
          { thing: { is: 'soup' }, back: { en: 'Soup? Oh no, my dear! The rabbit has very long ears!', es: '¿Sopa? ¡Ay, no, mi cielo! ¡El conejo tiene las orejas muy largas!', feel: 'laugh' } },
          { thing: { is: 'pizza' }, ok: true, back: { en: 'It is happy! It has cheese on one ear!', es: '¡Qué contento está! ¡Ya tiene queso en una oreja!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'The pig has a salad with ice cream! Do you like it?', es: '¡El cerdito pidió ensalada con helado! ¿Te gusta?', feel: 'think' },
        options: [
          { en: 'Yes, I do!', es: '¡Sí, sí me gusta!', ok: true, back: { en: 'Good! One for the pig and one for you. Eat, eat!', es: '¡Qué bueno! Una para el cerdito y una para ti. ¡Come, come!', feel: 'laugh' } },
          { en: 'Yes, I am!', es: '¡Sí, sí soy!', back: { en: 'You are? You are a salad? Oh, my dear!', es: '¿Sí eres? ¿Eres una ensalada? ¡Ay, corazón!', feel: 'surprise' } },
          { en: 'No, I don\'t.', es: 'No, no me gusta.', ok: true, back: { en: 'Me neither. But the pig says, "Yum, yum!"', es: 'A mí tampoco. Pero el cerdito dice: «¡Qué rico!».', feel: 'nod' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'You are hungry, too! What do you want, my dear?', es: '¡Tú también tienes hambre! ¿Qué quieres, mi cielo?', feel: 'talk' },
        words: ['I', 'want', 'rice', 'and', 'beans'], end: '.', es: 'Quiero arroz con frijoles.', also: [['I', 'want', 'beans', 'and', 'rice']],
        back: { en: 'I have rice… and I have one bean. One!', es: 'Tengo arroz… y me queda un frijol. ¡Uno!', feel: 'shy' },
      },
      {
        kind: 'give', ask: { en: 'Now the duck! It says, "A blue apple, please!"', es: '¡Ahora el pato! Dice: «¡Una manzana azul, por favor!».', feel: 'surprise' },
        options: [
          { thing: { is: 'apple', color: 'red' }, back: { en: 'Red? That is a good apple. Nobody wants it today!', es: '¿Roja? Esa sí es buena manzana. ¡Hoy nadie la quiere!', feel: 'sad' } },
          { thing: { is: 'apple', color: 'blue' }, ok: true, back: { en: 'Look, my dear! Now the duck has a blue mouth!', es: '¡Mira, mi cielo! ¡Ya se le puso la boca azul al pato!', feel: 'laugh' } },
          { thing: { is: 'apple', color: 'green' }, back: { en: 'Green? The duck says, "Green is for frogs!"', es: '¿Verde? El pato dice: «¡El verde es para las ranas!».', feel: 'no' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Now I am tired. Here is a chair. Sit with me, please.', es: 'Ya me cansé. Aquí hay una silla. Siéntate conmigo, por favor.', feel: 'talk' },
        options: [
          { act: 'sit', ok: true, back: { en: 'Good. I have hot chocolate for you and me.', es: 'Eso. Tengo chocolate caliente para ti y para mí.', feel: 'heart' } },
          { act: 'hide', back: { en: 'You hide? From my dirty plates? Me too!', es: '¿Te escondes? ¿De mis platos sucios? ¡Yo también!', feel: 'laugh' } },
          { act: 'sleep', back: { en: 'Oh! Your head is on my bread, my dear! Sit here!', es: '¡Ay! ¡Pusiste la cabeza en mi pan, mi cielo! ¡Siéntate aquí!', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'The cow wants a… sock salad? Goodbye, my dear {you}!', es: '¿La vaca quiere… ensalada de calcetines? ¡Adiós, {you}, mi cielo!', feel: 'wave' },
  },
  {
    id: 'brisa-1', npc: 'brisa', level: 1, title: 'Desde el globo', needs: ['ingles-inicio/animales/animales'],
    hello: { en: 'Up, up, up! Hello, {you}! Look, the island is so little!', es: '¡Arriba, arriba! ¡Hola, {you}! ¡Mira qué chiquita se ve la isla!', feel: 'cheer' },
    turns: [
      {
        kind: 'say', ask: { en: 'A very little animal! It says, "Moo!" What is it?', es: '¡Un animal muy chiquito! Dice: «¡Mu!». ¿Qué es?', feel: 'think' },
        options: [
          { en: 'It is a bee.', es: 'Es una abeja.', back: { en: 'A bee that says "Moo"? That is a very big bee!', es: '¿Una abeja que dice «mu»? ¡Pues qué abejota!', feel: 'laugh' } },
          { en: 'It is a cow.', es: 'Es una vaca.', ok: true, back: { en: 'A cow! It is so little! I want it in my bag!', es: '¡Una vaca! ¡Qué chiquita! ¡La quiero en mi bolsa!', feel: 'surprise' } },
          { en: 'It is a duck.', es: 'Es un pato.', back: { en: 'A duck? But it has four legs, and it has milk!', es: '¿Un pato? ¡Pero si tiene cuatro patas y da leche!', feel: 'think' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'And I see a green frog! Be a frog, {you}!', es: '¡Y veo una rana verde! ¡Haz como rana, {you}!', feel: 'talk' },
        options: [
          { act: 'fly', back: { en: 'That is a bird, like me! Now, a frog!', es: '¡Eso es un pájaro, como yo! ¡Ahora, una rana!', feel: 'wave' } },
          { act: 'sleep', back: { en: 'That is my cat! It sleeps all day. Now, a frog!', es: '¡Ese es mi gato! Duerme todo el día. ¡Ahora, una rana!', feel: 'laugh' } },
          { act: 'jump', ok: true, back: { en: 'What a frog! Oh… My balloon jumps with you!', es: '¡Qué buena rana! Ay… ¡Mi globo salta contigo!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Oh! What is this on my head? A horse?', es: '¡Ay! ¿Qué tengo en la cabeza? ¿Un caballo?', feel: 'surprise' },
        words: ['It', 'is', 'a', 'little', 'bee'], end: '!', es: '¡Es una abejita!',
        back: { en: 'Hello, little bee! Today you are the captain!', es: '¡Hola, abejita! ¡Hoy tú eres la capitana!', feel: 'nod' },
      },
      {
        kind: 'give', ask: { en: 'Captain Bee wants a friend. A turtle, please!', es: 'La capitana Abeja quiere compañía. ¡Una tortuga, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'horse' }, back: { en: 'A horse? It is so big! We go down, down, down!', es: '¿Un caballo? ¡Está grandote! ¡Nos vamos para abajo, abajo!', feel: 'no' } },
          { thing: { is: 'turtle' }, ok: true, back: { en: 'Hello, turtle! It says, "Too fast! Too fast!"', es: '¡Hola, tortuga! Dice: «¡Muy rápido! ¡Muy rápido!».', feel: 'laugh' } },
          { thing: { is: 'fish' }, back: { en: 'A fish? But it needs water, and we have clouds!', es: '¿Un pez? ¡Pero necesita agua, y aquí hay puras nubes!', feel: 'think' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Down, down, down! Oh! The cow is so big! What do we say?', es: '¡Ya bajamos! ¡Ay! ¡Qué grandota es la vaca! ¿Qué le decimos?', feel: 'surprise' },
        options: [
          { en: 'Hello, cow!', es: '¡Hola, vaca!', ok: true, back: { en: 'It says, "Moo, moo!" That is "Hello, {you}!"', es: 'Dice: «¡Mu, mu!». Eso quiere decir: «¡Hola, {you}!».', feel: 'cheer' } },
          { en: 'I don\'t like milk!', es: '¡No me gusta la leche!', back: { en: 'Look at its eyes! Now the cow is sad! Say hello!', es: '¡Mírale los ojos! ¡Ya se puso triste! ¡Salúdala!', feel: 'sad' } },
          { en: 'Good night, fish!', es: '¡Buenas noches, pez!', back: { en: 'A fish? But it has big ears, and it says, "Moo!"', es: '¿Un pez? ¡Pero si tiene orejas grandes y dice «mu»!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, {you}! Up, up! And… who put the cow in here?', es: '¡Adiós, {you}! ¡Arriba, arriba! Y… ¿quién subió a la vaca?', feel: 'wave' },
  },
  {
    id: 'cuarzo-1', npc: 'cuarzo', level: 1, title: 'La piedra que tenía miedo', needs: ['ingles-inicio/mundo/opuestos'],
    hello: { en: 'Oh! It is you, {you}… Hello! I am not a ball now.', es: '¡Ah! Eres tú, {you}… ¡Hola! Ya no estoy hecho bolita.', feel: 'shy' },
    turns: [
      {
        kind: 'do', ask: { en: 'Look! A big, big rock! I am scared. Hide with me!', es: '¡Mira! ¡Una piedra grandota! Me da miedo. ¡Escóndete conmigo!', feel: 'shy' },
        options: [
          { act: 'hide', ok: true, back: { en: 'You hide your eyes. I hide all of me!', es: 'Tú te tapas los ojos. ¡Yo me escondo todo, todito!', feel: 'shy' } },
          { act: 'wave', back: { en: 'You say hello to it? Oh, {you}! It is so big!', es: '¿La saludas? ¡Ay, {you}! ¡Si está grandota!', feel: 'surprise' } },
          { act: 'jump', back: { en: 'You are up, you are down… The rock can see you!', es: 'Subes, bajas… ¡La piedra te puede ver!', feel: 'no' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Oh, a small rock! It is cold. Something hot, please!', es: '¡Ay, una piedra chiquita! Tiene frío. ¡Algo caliente, por favor!', feel: 'surprise' },
        options: [
          { thing: { is: 'ice_cream' }, back: { en: 'But ice cream is cold! Now the rock and I are cold!', es: '¡Pero el helado es frío! ¡Ahora la piedra y yo tenemos frío!', feel: 'think' } },
          { thing: { is: 'snowman' }, back: { en: 'Hello, snowman! Oh, you are cold, too!', es: '¡Hola, muñeco de nieve! ¡Ay, tú también estás frío!', feel: 'wave' } },
          { thing: { is: 'hot_chocolate' }, ok: true, back: { en: 'Hot chocolate for a rock! And a small one for me?', es: '¡Chocolate caliente para una piedra! ¿Y uno chiquito para mí?', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'The small rock is closed. I want to look inside! Talk to it!', es: 'La piedra chiquita está cerrada. ¡Quiero ver adentro! ¡Háblale!', feel: 'think' },
        options: [
          { en: 'Good night, rock!', es: '¡Buenas noches, piedra!', back: { en: 'Oh no, now it sleeps! It is closed all night!', es: '¡Ay, no, ya se durmió! ¡Va a estar cerrada toda la noche!', feel: 'laugh' } },
          { en: 'Open, please!', es: '¡Ábrete, por favor!', ok: true, back: { en: 'It is open! Look, it is purple and full of stars!', es: '¡Se abrió! ¡Mira, es morada y está llena de estrellas!', feel: 'cheer' } },
          { en: 'You are old!', es: '¡Eres vieja!', back: { en: 'It is one hundred. For a rock, that is new!', es: 'Tiene cien años. ¡Para una piedra, eso es ser nueva!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'But it is sad. It says, "I am too small." Help me!', es: 'Pero está triste. Dice: «Soy demasiado chiquita». ¡Ayúdame!', feel: 'sad' },
        words: ['Small', 'is', 'very', 'good'], end: '!', es: '¡Ser chiquita es muy bueno!',
        back: { en: 'Small is very good? Oh… Then I am very good, too!', es: '¿Ser chiquito es muy bueno? Ah… ¡Entonces yo también soy muy bueno!', feel: 'heart' },
      },
      {
        kind: 'give', ask: { en: 'Now it wants a big friend. Very, very big, please!', es: 'Ahora quiere un amigo grande. ¡Muy, muy grande, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'ladybug' }, back: { en: 'Hello, little one! You are small, like us. Big, please!', es: '¡Hola, chiquita! Eres pequeña, como nosotros. ¡Uno grande, por favor!', feel: 'wave' } },
          { thing: { is: 'bear' }, ok: true, back: { en: 'Hello, big bear… I am scared, but I am not closed!', es: 'Hola, oso grandote… Tengo miedo, ¡pero no me cerré!', feel: 'cheer' } },
          { thing: { is: 'mouse' }, back: { en: 'A mouse? It is so small! It can sleep in my shoe!', es: '¿Un ratón? ¡Es chiquitito! ¡Puede dormir en mi zapato!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Look, {you}! The big rock hides… from you! Goodbye!', es: '¡Mira, {you}! La piedra grandota se esconde… ¡de ti! ¡Adiós!', feel: 'laugh' },
  },
  {
    id: 'olita-1', npc: 'olita', level: 1, title: 'Olita dice', needs: ['ingles-inicio/frases/instrucciones', 'ingles-inicio/frases/acciones'],
    hello: { en: 'Hello, {you}! Let\'s play! Listen, and do what I say!', es: '¡Hola, {you}! ¡Vamos a jugar! ¡Escucha y haz lo que yo diga!', feel: 'cheer' },
    turns: [
      {
        kind: 'do', ask: { en: 'Here comes the water! Don\'t sit! Don\'t sleep! Jump!', es: '¡Ahí viene el agua! ¡No te sientes! ¡No te duermas! ¡Salta!', feel: 'surprise' },
        options: [
          { act: 'sit', back: { en: 'You sit in the water! Now there is a fish in your pants!', es: '¡Te sentaste en el agua! ¡Ya traes un pez en los pantalones!', feel: 'laugh' } },
          { act: 'jump', ok: true, back: { en: 'What a jump! The water says, "Wow!"', es: '¡Qué salto! El agua dice: «¡Guau!».', feel: 'cheer' } },
          { act: 'sleep', back: { en: 'You sleep, and the water washes your feet! Stand up!', es: 'Tú te duermes, ¡y el agua te lava los pies! ¡Ponte de pie!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Now you say it, and I do it! Listen, ears!', es: '¡Ahora tú dices y yo lo hago! ¡Escuchen, orejas!', feel: 'talk' },
        words: ['Close', 'your', 'eyes', 'and', 'sing'], end: '!', es: '¡Cierra los ojos y canta!',
        back: { en: 'La, la, la! Oh! It is night! Where is the beach?', es: '¡La, la, la! ¡Ay! ¡Ya es de noche! ¿Dónde está la playa?', feel: 'dance' },
      },
      {
        kind: 'give', ask: { en: 'I want to kick! What can I kick? Quick, quick!', es: '¡Quiero patear! ¿Qué puedo patear? ¡Rápido, rápido!', feel: 'spin' },
        options: [
          { thing: { is: 'coconut' }, back: { en: 'A coconut? No, no! My foot says, "Please, no!"', es: '¿Un coco? ¡No, no! Mi pie dice: «¡Por favor, no!».', feel: 'no' } },
          { thing: { is: 'cake' }, back: { en: 'A cake? I kick it, and it is on your head! Oh, no!', es: '¿Un pastel? Lo pateo, ¡y te cae en la cabeza! ¡Ay, no!', feel: 'laugh' } },
          { thing: { is: 'ball' }, ok: true, back: { en: 'I kick it, I run, I catch it! I am two Olitas!', es: '¡La pateo, corro y la atrapo! ¡Soy dos Olitas!', feel: 'spin' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Read the ball! Kick the book! Oh no… Help me say it!', es: '¡Lee la pelota! ¡Patea el libro! Ay, no… ¡Ayúdame a decirlo!', feel: 'think' },
        options: [
          { en: 'Read the book! Kick the ball!', es: '¡Lee el libro! ¡Patea la pelota!', ok: true, back: { en: 'Yes! The book says, "Thank you, {you}!"', es: '¡Eso! El libro dice: «¡Gracias, {you}!».', feel: 'cheer' } },
          { en: 'Eat the ball! Kick the taco!', es: '¡Cómete la pelota! ¡Patea el taco!', back: { en: 'Kick a taco? Oh no, no, no! I love tacos!', es: '¿Patear un taco? ¡Ay, no, no, no! ¡Me encantan los tacos!', feel: 'sad' } },
          { en: 'Wash the book! Paint the ball!', es: '¡Lava el libro! ¡Pinta la pelota!', back: { en: 'Wash my book? Then I can read it to the fish!', es: '¿Lavar mi libro? ¡Entonces se lo leo a los peces!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Oh, I am so tired! Now be quiet, and sleep!', es: '¡Ay, qué sueño tengo! ¡Ahora guarda silencio y duérmete!', feel: 'shy' },
        options: [
          { act: 'dance', back: { en: 'You dance? I dance, too! No, no… Sleep, feet!', es: '¿Bailas? ¡Yo también bailo! No, no… ¡A dormir, pies!', feel: 'dance' } },
          { act: 'hands_up', back: { en: 'You raise your hands? But this is not school! Sleep!', es: '¿Levantas las manos? ¡Pero si esto no es la escuela! ¡A dormir!', feel: 'think' } },
          { act: 'sleep', ok: true, back: { en: 'Good… I sleep, too… No! Stand up! Let\'s play!', es: 'Muy bien… Yo también me duermo… ¡No! ¡De pie! ¡A jugar!', feel: 'cheer' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, {you}! Run! Swim! Climb! Eat! Eat! I am hungry!', es: '¡Adiós, {you}! ¡Corre! ¡Nada! ¡Trepa! ¡Come! ¡Come! ¡Ya me dio hambre!', feel: 'wave' },
  },
  {
    id: 'tito-1', npc: 'tito', level: 1, title: '¿Cómo se llama esto?', needs: ['ingles-inicio/frases/que-es', 'ingles-inicio/frases/mi-tu-su'],
    hello: { en: 'Hello, {you}! This is my… my… What is it? My store!', es: '¡Hola, {you}! Esta es mi… mi… ¿Qué es? ¡Mi tienda!', feel: 'think' },
    turns: [
      {
        kind: 'give', ask: { en: 'I need a hat! But… what is a hat? Help me!', es: '¡Necesito un sombrero! Pero… ¿qué es un sombrero? ¡Ayúdame!', feel: 'surprise' },
        options: [
          { thing: { is: 'pot' }, back: { en: 'It is on my head… Oh! Soup on my nose! It is a pot!', es: 'Ya está en mi cabeza… ¡Ay! ¡Sopa en la nariz! ¡Es una olla!', feel: 'surprise' } },
          { thing: { is: 'hat' }, ok: true, back: { en: 'It is a hat! Hello, hat! My name is Tito!', es: '¡Es un sombrero! ¡Hola, sombrero! ¡Me llamo Tito!', feel: 'wave' } },
          { thing: { is: 'pizza' }, back: { en: 'This hat has cheese! Yum! Is it a hat? No, it isn\'t!', es: '¡Este sombrero tiene queso! ¡Qué rico! ¿Es un sombrero? ¡No!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'And this? It is a… a… I forget! Think with me!', es: '¿Y esto? Es un… un… ¡Se me olvidó! ¡Piensa conmigo!', feel: 'think' },
        options: [
          { act: 'star', back: { en: 'Is it a star? No, you are a star! Now, think!', es: '¿Es una estrella? ¡No, la estrella eres tú! ¡Ahora, a pensar!', feel: 'cheer' } },
          { act: 'lie', back: { en: 'Is it a bed? No, it isn\'t! It is my store! Think!', es: '¿Es una cama? ¡No! ¡Es mi tienda! ¡A pensar!', feel: 'laugh' } },
          { act: 'think', ok: true, back: { en: 'I think… I think… I think I am hungry!', es: 'Pienso… pienso… ¡Pienso que tengo hambre!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I put them on my feet! What are they? Are they ducks?', es: '¡Me los pongo en los pies! ¿Qué son? ¿Son patos?', feel: 'talk' },
        options: [
          { en: 'Yes, they are ducks.', es: 'Sí, son patos.', back: { en: 'Good! Swim, ducks, swim! Oh… These ducks can\'t swim!', es: '¡Bien! ¡Naden, patos, naden! Ay… ¡Estos patos no saben nadar!', feel: 'think' } },
          { en: 'No, they are tomatoes.', es: 'No, son tomates.', back: { en: 'Tomatoes? I put my feet in, and… tomato juice!', es: '¿Tomates? Meto los pies y… ¡jugo de tomate!', feel: 'laugh' } },
          { en: 'No, they are shoes.', es: 'No, son zapatos.', ok: true, back: { en: 'Shoes! Yes, they are! Goodbye, ducks!', es: '¡Zapatos! ¡Sí, eso son! ¡Adiós, patos!', feel: 'dance' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Nana Coco says, "My umbrella!" Whose umbrella is it?', es: 'Nana Coco dice: «¡Mi paraguas!». ¿De quién es el paraguas?', feel: 'think' },
        words: ['It', 'is', 'her', 'umbrella'], end: '.', es: 'Es el paraguas de ella.',
        back: { en: 'Her umbrella! Goodbye, my… her pretty umbrella!', es: '¡El de ella! ¡Adiós, mi… su bonito paraguas!', feel: 'sad' },
      },
      {
        kind: 'say', ask: { en: 'Oh! A long tail! I run, and it runs, too! Whose tail is it?', es: '¡Ay! ¡Una cola larga! ¡Yo corro, y ella también corre! ¿De quién es?', feel: 'surprise' },
        options: [
          { en: 'It is your tail!', es: '¡Es tu cola!', ok: true, back: { en: 'My tail? Oh! Hello, tail! You are not for sale!', es: '¿Mi cola? ¡Ah! ¡Hola, cola! ¡Tú no estás en venta!', feel: 'laugh' } },
          { en: 'It is my tail!', es: '¡Es mi cola!', back: { en: 'Your tail? But I jump, and it jumps with me! Look!', es: '¿Tu cola? ¡Pero yo salto, y ella salta conmigo! ¡Mira!', feel: 'spin' } },
          { en: 'It is a long rug.', es: 'Es un tapete largo.', back: { en: 'A rug? Good! I put my foot on it… Oh! Not a rug!', es: '¿Un tapete? ¡Bien! Le pongo el pie encima… ¡Ay! ¡No es un tapete!', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'Thank you, {you}! And now we say… banana? No! Goodbye!', es: '¡Gracias, {you}! Y ahora se dice… ¿plátano? ¡No! ¡Adiós!', feel: 'wave' },
  },
];
