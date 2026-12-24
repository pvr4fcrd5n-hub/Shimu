/** Chats with the words of the first book, in the order of its lessons. How they are written: docs/CHATS.md. */
import type { ChatDef } from '../schema';

export const BOOK1_CHATS: ChatDef[] = [
  {
    id: 'mimi-2', npc: 'mimi', level: 2, title: 'Una carta para cada día', needs: ['ingles2-repaso/talentos/days'],
    hello: { en: 'Hi, {you}! Seven days, seven letters! And I fly so fast!', es: '¡Hola, {you}! ¡Siete días, siete cartas! ¡Y yo vuelo rapidísimo!', feel: 'spin' },
    turns: [
      {
        kind: 'say', ask: { en: 'Yesterday was Monday. What day is it today? Fast, fast!', es: 'Ayer fue lunes. ¿Qué día es hoy? ¡Rápido, rápido!', feel: 'think' },
        options: [
          { en: 'Today is Monday, too.', es: 'Hoy también es lunes.', back: { en: 'Two Mondays? No, no! One Monday is very, very long!', es: '¿Dos lunes? ¡No, no! ¡Con un lunes basta y sobra!', feel: 'no' } },
          { en: 'Today is Tuesday.', es: 'Hoy es martes.', ok: true, back: { en: 'Tuesday! Yes! One letter for the bakery… Zoom! Here it is!', es: '¡Martes! ¡Sí! Una carta para la panadería… ¡Zum! ¡Aquí está!', feel: 'cheer' } },
          { en: 'Today is Sunday.', es: 'Hoy es domingo.', back: { en: 'Sunday comes before Monday! I fly fast, but not back!', es: '¡El domingo va antes del lunes! ¡Vuelo rápido, pero no para atrás!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Zoom! It is Thursday! The honey is for Friday. The rose is for Thursday.', es: '¡Zum! ¡Ya es jueves! La miel es para el viernes. La rosa es para el jueves.', feel: 'spin' },
        options: [
          { thing: { is: 'rose' }, ok: true, back: { en: 'A rose for today! Thank you! Zoom! Oh, now it is Friday!', es: '¡Una rosa para hoy! ¡Gracias! ¡Zum! ¡Ay, ya es viernes!', feel: 'heart' } },
          { thing: { is: 'honey' }, back: { en: 'The honey is for Friday! Friday is tomorrow. Today is Thursday!', es: '¡La miel es para el viernes! El viernes es mañana. ¡Hoy es jueves!', feel: 'laugh' } },
          { thing: { is: 'boots' }, back: { en: 'Boots? I fly from Sunday to Saturday! I don\'t walk!', es: '¿Botas? ¡Vuelo de domingo a sábado! ¡Nunca camino!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Today is Friday! And tomorrow? Tell me, tell me!', es: '¡Hoy es viernes! ¿Y mañana? ¡Dime, dime!', feel: 'talk' },
        words: ['Tomorrow', 'is', 'Saturday,', 'my', 'friend'], end: '!', es: '¡Mañana es sábado, amiga mía!',
        back: { en: 'Saturday! I love it! Zoom! Look, it is Saturday now!', es: '¡Sábado! ¡Me encanta! ¡Zum! ¡Mira, ya es sábado!', feel: 'spin' },
      },
      {
        kind: 'do', ask: { en: 'It is Saturday! Your letter says, "Jump on Sunday. Dance on Saturday!"', es: '¡Es sábado! Tu carta dice: «El domingo, salta. ¡El sábado, baila!».', feel: 'talk' },
        options: [
          { act: 'jump', back: { en: 'That is for Sunday! Now you have no jump for tomorrow!', es: '¡Eso es para el domingo! ¡Ya te gastaste el salto de mañana!', feel: 'laugh' } },
          { act: 'sit', back: { en: 'Sit down? On a Saturday? I can\'t do that! Read it again, please!', es: '¿Sentarse? ¿En sábado? ¡Yo no puedo hacer eso! ¡Léela otra vez, por favor!', feel: 'surprise' } },
          { act: 'dance', ok: true, back: { en: 'It is Saturday, and we dance! Zoom, zoom, zoom!', es: '¡Es sábado y bailamos! ¡Zum, zum, zum!', feel: 'dance' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Oh! Now it is Sunday! No letters on Sunday! What do I do?', es: '¡Ay! ¡Ya es domingo! ¡Los domingos no hay cartas! ¿Qué hago?', feel: 'surprise' },
        options: [
          { en: 'Take ten letters to the school!', es: '¡Lleva diez cartas a la escuela!', back: { en: 'On Sunday? No letters! And no children at school!', es: '¿En domingo? ¡No hay cartas! ¡Ni niños en la escuela!', feel: 'no' } },
          { en: 'You can sleep today.', es: 'Hoy puedes dormir.', ok: true, back: { en: 'Sleep? Good idea! … Good morning! I sleep fast, too!', es: '¿Dormir? ¡Buena idea! … ¡Buenos días! ¡También duermo rapidísimo!', feel: 'cheer' } },
          { en: 'You can eat the letters.', es: 'Puedes comerte las cartas.', back: { en: 'Eat letters? They are not pizza! And I have no letters today!', es: '¿Comer cartas? ¡No son pizza! ¡Y hoy no tengo cartas!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'One week with you, {you}, and it was so fast! See you on Monday!', es: 'Una semana contigo, {you}, ¡y se fue volando! ¡Nos vemos el lunes!', feel: 'wave' },
  },
  {
    id: 'tito-2', npc: 'tito', level: 2, title: 'Las tarjetas de Tito', needs: ['ingles2-repaso/talentos/nouns', 'ingles2-repaso/talentos/a-an-the'],
    hello: { en: 'Hello, {you}! Oh no! All the name cards in my store fell down!', es: '¡Hola, {you}! ¡Ay, no! ¡Se cayeron todas las tarjetas con los nombres!', feel: 'surprise' },
    turns: [
      {
        kind: 'give', ask: { en: 'This card is very old. I can read "This is an…" An… what?', es: 'Esta tarjeta está muy viejita. Dice «This is an…». ¿An… qué?', feel: 'think' },
        options: [
          { thing: { is: 'banana' }, back: { en: 'Listen: a banana, an apple, an egg… This card is not for a banana!', es: 'Escucha: a banana, an apple, an egg… ¡Esta tarjeta no es de un plátano!', feel: 'talk' } },
          { thing: { is: 'robot' }, back: { en: 'It says, "I am a robot, not an orange!" Now it is angry!', es: 'Dice: «¡Soy un robot, no una naranja!». ¡Y ya se enojó!', feel: 'laugh' } },
          { thing: { is: 'umbrella' }, ok: true, back: { en: 'An umbrella! Yes! Now it can rain in my store!', es: '¡Un paraguas! ¡Sí! ¡Ahora ya puede llover en mi tienda!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Ha ha! There is a card on your back! It says, "a bird." Fly, bird!', es: '¡Ja, ja! ¡Traes una tarjeta en la espalda! Dice «un pájaro». ¡Vuela, pájaro!', feel: 'laugh' },
        options: [
          { act: 'fly', ok: true, back: { en: 'What a big bird! You can sit in my tree, but not on my head!', es: '¡Qué pájaro tan grande! Puedes sentarte en mi árbol, ¡pero no en mi cabeza!', feel: 'cheer' } },
          { act: 'jump', back: { en: 'That is a frog! I have a card for a frog, but this one says, "a bird"!', es: '¡Eso es una rana! Tengo una tarjeta de rana, ¡pero esta dice «un pájaro»!', feel: 'laugh' } },
          { act: 'sit', back: { en: 'Are you a chair? No! A chair is a thing. A bird is an animal!', es: '¿Eres una silla? ¡No! Una silla es una cosa. ¡Un pájaro es un animal!', feel: 'think' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Now I have two cards on my eyes! Who is in my store? Tell me!', es: '¡Ahora tengo dos tarjetas en los ojos! ¿Quién está en mi tienda? ¡Dime!', feel: 'surprise' },
        words: ['I see', 'an', 'owl', 'and', 'a', 'cow'], end: '!', also: [['I see', 'a', 'cow', 'and', 'an', 'owl']], es: '¡Veo un búho y una vaca!',
        back: { en: 'An owl and a cow? The owl wants glasses, and the cow wants a hat!', es: '¿Un búho y una vaca? ¡El búho quiere lentes, y la vaca, un sombrero!', feel: 'cheer' },
      },
      {
        kind: 'give', ask: { en: 'This card says, "a place." Not an animal, not a thing: a place!', es: 'Esta tarjeta dice «un lugar». Ni un animal ni una cosa: ¡un lugar!', feel: 'talk' },
        options: [
          { thing: { is: 'cow' }, back: { en: 'The cow is an animal! And look, now it is eating my card!', es: '¡La vaca es un animal! Y mira, ¡ya se está comiendo mi tarjeta!', feel: 'surprise' } },
          { thing: { is: 'school' }, ok: true, back: { en: 'A school is a place! This one is for very little children!', es: '¡Una escuela es un lugar! ¡Esta es para niños muy, muy chiquitos!', feel: 'nod' } },
          { thing: { is: 'key' }, back: { en: 'A key is a thing. A very pretty thing! Can I look at it all day?', es: 'Una llave es una cosa. ¡Una cosa muy bonita! ¿Puedo verla todo el día?', feel: 'heart' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'The last card! It says, "the sun." Oh no! Where is the sun?', es: '¡La última tarjeta! Dice «el sol». ¡Ay, no! ¿Dónde está el sol?', feel: 'think' },
        options: [
          { en: 'The sun is in the sky.', es: 'El sol está en el cielo.', ok: true, back: { en: 'The sun is up there! Good! It is too big for my store!', es: '¡Está allá arriba! ¡Qué bueno! ¡No cabe en mi tienda!', feel: 'laugh' } },
          { en: 'The sun is in the fridge.', es: 'El sol está en el refrigerador.', back: { en: 'In the fridge? Then my ice cream is hot chocolate now!', es: '¿En el refrigerador? ¡Entonces mi helado ya es chocolate caliente!', feel: 'surprise' } },
          { en: 'The sun is an orange.', es: 'El sol es una naranja.', back: { en: 'An orange? Then I can eat it, and it is night all day! No, no!', es: '¿Una naranja? Entonces me la como, ¡y todo el día es de noche! ¡No, no!', feel: 'no' } },
        ],
      },
    ],
    bye: { en: '{you}, here is a card for you. It says, "the best friend in town"!', es: '{you}, ten una tarjeta para ti. ¡Dice «la mejor amistad del pueblo»!', feel: 'heart' },
  },
  {
    id: 'robin-2', npc: 'robin', level: 2, title: 'Se busca una estrella', needs: ['ingles2-repaso/talentos/talent-show'],
    hello: { en: 'Hello, {you}! The talent show is tonight, and I need a star!', es: '¡Hola, {you}! ¡El show de talentos es hoy en la noche, y necesito una estrella!', feel: 'wave' },
    turns: [
      {
        kind: 'do', ask: { en: 'I can sing, but I need a friend who can dance. Can you dance?', es: 'Yo sé cantar, pero necesito a alguien que baile. ¿Tú sabes bailar?', feel: 'talk' },
        options: [
          { act: 'sit', back: { en: 'You can sit! The children can sit, too, and they want to see a dance!', es: '¡Sabes sentarte! Los niños también saben, ¡y quieren ver un baile!', feel: 'laugh' } },
          { act: 'dance', ok: true, back: { en: 'You can dance! I sing, you dance, and we are both happy!', es: '¡Sí sabes bailar! Yo canto, tú bailas, ¡y felices tú y yo!', feel: 'dance' } },
          { act: 'sleep', back: { en: 'You can sleep! But then the children sleep, too, and there is no show!', es: '¡Sabes dormir! Pero entonces los niños también se duermen, ¡y no hay show!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'We can sing and dance, but we have no music! What can you play?', es: 'Podemos cantar y bailar, ¡pero no hay música! ¿Qué sabes tocar?', feel: 'think' },
        options: [
          { thing: { is: 'guitar' }, ok: true, back: { en: 'A guitar! Now the birds in the tree want to dance, too!', es: '¡Una guitarra! ¡Ahora los pájaros del árbol también quieren bailar!', feel: 'cheer' } },
          { thing: { is: 'cheese' }, back: { en: 'You can eat cheese, but you can\'t play it! Oh, a mouse likes this song!', es: 'El queso se come, ¡pero no se toca! ¡Ay, a un ratón sí le gustó esta canción!', feel: 'laugh' } },
          { thing: { is: 'drum' }, ok: true, back: { en: 'A drum! It is very loud! Now all my friends in town can hear it!', es: '¡Un tambor! ¡Suena fuertísimo! ¡Ahora lo oyen todos mis amigos del pueblo!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Look, a fish! It wants to be in the show, too. What can it do?', es: '¡Mira, un pez! También quiere salir en el show. ¿Qué sabe hacer?', feel: 'surprise' },
        options: [
          { en: 'It can climb a tree.', es: 'Sabe trepar un árbol.', back: { en: 'Climb a tree with no legs and no arms? It only has a tail!', es: '¿Trepar un árbol sin piernas y sin brazos? ¡Solo tiene cola!', feel: 'think' } },
          { en: 'It can play the piano.', es: 'Sabe tocar el piano.', back: { en: 'With no hands? And the piano can\'t go in the water!', es: '¿Sin manos? ¡Y el piano no se puede meter al agua!', feel: 'laugh' } },
          { en: 'It can swim.', es: 'Sabe nadar.', ok: true, back: { en: 'It can swim! Good! Now we need a bathtub for the show!', es: '¡Sabe nadar! ¡Qué bien! ¡Ahora necesitamos una tina para el show!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'And here comes a dog. It wants to fly in the show! Can it fly?', es: 'Y aquí viene un perro. ¡Quiere volar en el show! ¿Puede volar?', feel: 'surprise' },
        words: ['It', 'can jump,', 'but', 'it', "can't", 'fly'], end: '.', es: 'Puede saltar, pero no puede volar.',
        back: { en: 'It can jump, and I can fly. We are different, but we are both great!', es: 'Él salta y yo vuelo. Somos diferentes, ¡pero los dos somos geniales!', feel: 'nod' },
      },
      {
        kind: 'do', ask: { en: 'The show starts now, and we have no star! Can you be a star?', es: 'El show empieza ya, ¡y no tenemos estrella! ¿Puedes ser una estrella?', feel: 'talk' },
        options: [
          { act: 'star', ok: true, back: { en: 'Yes! Two arms, two legs, and you are the star of the show!', es: '¡Sí! Dos brazos, dos piernas, ¡y eres la estrella del show!', feel: 'spin' } },
          { act: 'hide', back: { en: 'Are you scared? I am, too! We are both scared, and we can both do it!', es: '¿Te da miedo? ¡A mí también! Nos da miedo a ti y a mí, ¡y sí podemos!', feel: 'hug' } },
          { act: 'lie', back: { en: 'Oh! You are a star that fell down! Stand up, star! Open your arms!', es: '¡Ay! ¡Eres una estrella que se cayó! ¡Arriba, estrella! ¡Abre los brazos!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'They all love you, {you}! And the fish wants to do it again tomorrow!', es: '¡A todos les encantaste, {you}! ¡Y el pez quiere otro show mañana!', feel: 'heart' },
  },
  {
    id: 'mora-2', npc: 'mora', level: 2, title: 'La poción rosa', needs: ['ingles2-repaso/bosque/n-nk', 'ingles2-repaso/bosque/be'],
    hello: { en: 'Hello, {you}! I am a skunk with a new drink. It is a drink that thinks!', es: '¡Hola, {you}! Soy una zorrillita con una bebida nueva. ¡Es una bebida que piensa!', feel: 'wave' },
    turns: [
      {
        kind: 'give', ask: { en: 'Yesterday my drink was pink. Today it is white! A pink rose, please!', es: 'Ayer mi bebida era rosa. ¡Hoy está blanca! ¡Una rosa de color rosa, por favor!', feel: 'sad' },
        options: [
          { thing: { is: 'rose', color: 'white' }, back: { en: 'My drink is white now, and it is sad. It was happy when it was pink!', es: 'Mi bebida ya está blanca, y está triste. ¡Cuando era rosa estaba feliz!', feel: 'no' } },
          { thing: { is: 'rose', color: 'pink' }, ok: true, back: { en: 'Pink! It was white, and now it is pink again! And it says, "Drink me!"', es: '¡Rosa! Estaba blanca, ¡y ya es rosa otra vez! Y dice: «¡Bébeme!».', feel: 'cheer' } },
          { thing: { is: 'pig', color: 'pink' }, back: { en: 'He is pink, but he is a pig! He is my friend, not a rose!', es: 'Es de color rosa, ¡pero es un cerdito! ¡Es mi amigo, no una rosa!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I drink it, and… Oh! I can\'t think! What was I yesterday?', es: 'Me la bebo, y… ¡Ay! ¡No puedo pensar! ¿Qué era yo ayer?', feel: 'surprise' },
        options: [
          { en: 'You were a skunk.', es: 'Eras una zorrillita.', ok: true, back: { en: 'I was a skunk, and I am a skunk today! Oh, I am so happy!', es: 'Ayer era una zorrillita, ¡y hoy soy una zorrillita! ¡Ay, qué felicidad!', feel: 'spin' } },
          { en: 'You were a bank.', es: 'Eras un banco.', back: { en: 'A bank? Then where are my coins? I think I have a tail, not a door!', es: '¿Un banco? ¿Y mis monedas? ¡Creo que tengo cola, no puerta!', feel: 'think' } },
          { en: 'You were a knee.', es: 'Eras una rodilla.', back: { en: 'A knee? I have two, and they say, "She is not one of us!"', es: '¿Una rodilla? Tengo dos, y dicen: «¡Ella no es de las nuestras!».', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Now you drink it! It is the drink that thinks. Think, think, think!', es: '¡Ahora bébela tú! Es la bebida que piensa. ¡Piensa, piensa, piensa!', feel: 'talk' },
        options: [
          { act: 'jump', back: { en: 'Oh no! That was my frog drink! Sorry! Here is the pink one. Think!', es: '¡Ay, no! ¡Esa era mi bebida de rana! ¡Perdón! La rosa es esta. ¡Piensa!', feel: 'surprise' } },
          { act: 'sleep', back: { en: 'Are you sleepy? That was my good night drink! Here, this one. Think!', es: '¿Te dio sueño? ¡Esa era mi bebida de buenas noches! Ten, esta. ¡Piensa!', feel: 'laugh' } },
          { act: 'think', ok: true, back: { en: 'I can hear you think! You think I am very pretty. Oh, thank you!', es: '¡Oigo lo que piensas! Piensas que soy muy bonita. ¡Ay, gracias!', feel: 'shy' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'My nose was black. And now? Look at it! What do you think?', es: 'Mi nariz era negra. ¿Y ahora? ¡Mírala! ¿Tú qué piensas?', feel: 'think' },
        words: ['I', 'think', 'your', 'nose', 'is', 'pink'], end: '!', es: '¡Pienso que tu nariz es rosa!',
        back: { en: 'Pink? My nose? I love it! Now my nose can think, too!', es: '¿Rosa? ¿Mi nariz? ¡Me encanta! ¡Ahora mi nariz también piensa!', feel: 'cheer' },
      },
      {
        kind: 'say', ask: { en: 'My frogs drink it, too! They were green. What color are they now?', es: '¡Mis ranas también la beben! Eran verdes. ¿De qué color son ahora?', feel: 'surprise' },
        options: [
          { en: 'They were green.', es: 'Eran verdes.', back: { en: 'They were, yes! Yesterday, all green. But look at them now!', es: '¡Eran, sí! Ayer, todas verdes. ¡Pero míralas ahora!', feel: 'think' } },
          { en: 'They are very hungry.', es: 'Tienen mucha hambre.', back: { en: 'My frogs are hungry, yes! But "hungry" is not a color! Look at them!', es: '¡Sí, mis ranas tienen hambre! ¡Pero «hambre» no es un color! ¡Míralas!', feel: 'laugh' } },
          { en: 'They are pink!', es: '¡Son rosas!', ok: true, back: { en: 'Pink frogs! They think they are flowers! Look, a bee likes them!', es: '¡Ranas rosas! ¡Creen que son flores! ¡Mira, le gustaron a una abeja!', feel: 'dance' } },
        ],
      },
    ],
    bye: { en: 'I think you are great, {you}! And my nose thinks so, too. Goodbye!', es: '¡Pienso que eres genial, {you}! Y mi nariz también lo piensa. ¡Adiós!', feel: 'wave' },
  },
  {
    id: 'castor-2', npc: 'castor', level: 2, title: '¿Qué hay en la caja?', needs: ['ingles2-repaso/bosque/there-is'],
    hello: { en: 'Hello, {you}! Today I count all the things in my new house!', es: '¡Hola, {you}! ¡Hoy cuento todas las cosas que hay en mi casa nueva!', feel: 'wave' },
    turns: [
      {
        kind: 'build', ask: { en: 'One log… two logs… three logs! How many are there? Tell me!', es: 'Un tronco… dos troncos… ¡tres troncos! ¿Cuántos hay? ¡Dime!', feel: 'think' },
        words: ['There', 'are', 'three', 'logs', 'here'], end: '.', es: 'Aquí hay tres troncos.',
        back: { en: 'Only three? But there were four! Oh… one was my breakfast.', es: '¿Nada más tres? ¡Pero había cuatro! Ah… uno fue mi desayuno.', feel: 'shy' },
      },
      {
        kind: 'do', ask: { en: 'Oh! There is something in that big box! It walks! Hide, hide!', es: '¡Ay! ¡Hay algo en esa caja grande! ¡Camina! ¡Escóndete, escóndete!', feel: 'surprise' },
        options: [
          { act: 'hug', back: { en: 'A hug for the box? There is something in it! Does it like hugs? Hide!', es: '¿Un abrazo para la caja? ¡Hay algo adentro! ¿Le gustan los abrazos? ¡Escóndete!', feel: 'laugh' } },
          { act: 'hide', ok: true, back: { en: 'Good! I close my eyes, too. Now it can\'t see us!', es: '¡Bien! Yo también cierro los ojos. ¡Ahora no nos puede ver!', feel: 'nod' } },
          { act: 'jump', back: { en: 'Don\'t jump! There are eyes in that box, and they can see you!', es: '¡No saltes! ¡Hay unos ojos en esa caja, y te pueden ver!', feel: 'no' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Listen! The box says, "Moo!" Is there an animal in it?', es: '¡Escucha! La caja dice: «¡Mu!». ¿Hay un animal adentro?', feel: 'think' },
        options: [
          { en: 'No, there isn\'t.', es: 'No, no hay.', back: { en: 'Then there is a box that says "moo"! I want ten boxes like that! Listen!', es: '¡Entonces hay una caja que dice «mu»! ¡Quiero diez así! ¡Escucha!', feel: 'laugh' } },
          { en: 'There is a spoon in it.', es: 'Hay una cuchara adentro.', back: { en: 'A spoon that says "moo"? I want that spoon! But a spoon has no legs!', es: '¿Una cuchara que dice «mu»? ¡La quiero! ¡Pero una cuchara no tiene patas!', feel: 'laugh' } },
          { en: 'Yes, there is a cow in it!', es: '¡Sí, hay una vaca adentro!', ok: true, back: { en: 'There is a cow in my box! Hello, cow! Come and sit with us!', es: '¡Hay una vaca en mi caja! ¡Hola, vaca! ¡Ven a sentarte con nosotros!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'There are three of us, but there is only one chair. Two more, please!', es: 'Somos tres, pero solo hay una silla. ¡Otras dos, por favor!', feel: 'talk' },
        options: [
          { thing: { is: 'chair', n: 2 }, ok: true, back: { en: 'One and two is three! There is a chair for the cow, too!', es: '¡Una y dos son tres! ¡También hay silla para la vaca!', feel: 'cheer' } },
          { thing: { is: 'chair', n: 1 }, back: { en: 'Now there are two chairs. But there are three of us! And the cow is big!', es: 'Ahora hay dos sillas. ¡Pero somos tres! ¡Y la vaca es grande!', feel: 'think' } },
          { thing: { is: 'bathtub' }, back: { en: 'There is a bathtub, and now there is a cow in it! Two chairs, please!', es: 'Hay una tina, ¡y ya hay una vaca adentro! ¡Dos sillas, por favor!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'The cow wants to go home. But there is no door in my house! Help!', es: 'La vaca quiere irse a su casa. ¡Pero mi casa no tiene puerta! ¡Ayuda!', feel: 'surprise' },
        options: [
          { thing: { is: 'key' }, back: { en: 'There is a key now, but there is no door! What does it open? My nose?', es: 'Ya hay una llave, ¡pero no hay puerta! ¿Qué abre? ¿Mi nariz?', feel: 'laugh' } },
          { thing: { is: 'door' }, ok: true, back: { en: 'Now there is a door! Goodbye, cow! There is one happy cow in town!', es: '¡Ya hay puerta! ¡Adiós, vaca! ¡Hay una vaca feliz en el pueblo!', feel: 'cheer' } },
          { thing: { is: 'ball' }, back: { en: 'The cow can play, but she can\'t go home! There is no door in a ball!', es: 'La vaca puede jugar, ¡pero no irse a casa! ¡Una pelota no tiene puerta!', feel: 'no' } },
        ],
      },
    ],
    bye: { en: 'There is only one question, {you}. Who put a cow in my box? Goodbye!', es: 'Solo hay una pregunta, {you}. ¿Quién metió una vaca en mi caja? ¡Adiós!', feel: 'think' },
  },
  {
    id: 'pino-2', npc: 'pino', level: 2, title: '¿Quién se esconde?', needs: ['ingles2-repaso/bosque/where', 'ingles2-repaso/bosque/forest'],
    hello: { en: 'Hello, {you}… I want to sleep, but an animal wants to play. It hides!', es: 'Hola, {you}… Quiero dormir, pero un animal quiere jugar. ¡Se esconde!', feel: 'shy' },
    turns: [
      {
        kind: 'say', ask: { en: 'Listen… It says, "I am next to a tree!" Can we find it now?', es: 'Escucha… Dice: «¡Estoy junto a un árbol!». ¿Ya lo podemos encontrar?', feel: 'think' },
        options: [
          { en: 'Yes, it is in the bathtub.', es: 'Sí, está en la tina.', back: { en: 'A bathtub in the forest? Oh… I want one. But it is next to a tree!', es: '¿Una tina en el bosque? Ay… quiero una. ¡Pero está junto a un árbol!', feel: 'laugh' } },
          { en: 'No, there are many trees here.', es: 'No, aquí hay muchos árboles.', ok: true, back: { en: 'So many trees… I count them, one, two, three… and I sleep.', es: 'Tantos árboles… Los cuento, uno, dos, tres… y me duermo.', feel: 'nod' } },
          { en: 'Yes, it is under your book.', es: 'Sí, está debajo de tu libro.', back: { en: 'Under my book there is only honey… And honey is not a tree!', es: 'Debajo de mi libro solo hay miel… ¡Y la miel no es un árbol!', feel: 'think' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Now it says, "I am behind you!" Behind you, {you}! Turn around!', es: 'Ahora dice: «¡Estoy detrás de ti!». ¡Detrás de ti, {you}! ¡Date la vuelta!', feel: 'surprise' },
        options: [
          { act: 'turn', ok: true, back: { en: 'There is only a log… Oh no! Now it is behind me!', es: 'Solo hay un tronco… ¡Ay, no! ¡Ahora está detrás de mí!', feel: 'spin' } },
          { act: 'sit', back: { en: 'I love to sit, too… But it is not under you. It is behind you!', es: 'A mí también me encanta sentarme… Pero no está debajo de ti. ¡Está detrás!', feel: 'laugh' } },
          { act: 'hide', back: { en: 'Now two friends hide from me! It is behind you. Turn around!', es: '¡Ahora se me esconden dos! Está detrás de ti. ¡Date la vuelta!', feel: 'sad' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'It has a big tail, and it climbs trees. It is hungry! What does it eat?', es: 'Tiene una cola grande y trepa árboles. ¡Tiene hambre! ¿Qué come?', feel: 'talk' },
        options: [
          { thing: { is: 'honey' }, back: { en: 'Honey… That is for a bear. For me! Thank you… And for our friend?', es: 'Miel… Eso es para un oso. ¡Para mí! Gracias… ¿Y para nuestro amigo?', feel: 'heart' } },
          { thing: { is: 'bed' }, back: { en: 'A bed in the forest! Good night… No, wait! It wants to eat!', es: '¡Una cama en el bosque! Buenas noches… ¡No, espera! ¡Quiere comer!', feel: 'laugh' } },
          { thing: { is: 'nuts' }, ok: true, back: { en: 'Nuts! We put them on the log, and… Look! There are no nuts now!', es: '¡Nueces! Las ponemos en el tronco, y… ¡Mira! ¡Ya no hay nueces!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'I see a big tail behind that tree! Who is there? Tell me, please…', es: '¡Veo una cola grande detrás de ese árbol! ¿Quién está ahí? Dime, por favor…', feel: 'think' },
        words: ['A', 'squirrel', 'is', 'behind', 'the', 'tree'], end: '!', es: '¡Hay una ardilla detrás del árbol!',
        back: { en: 'A squirrel! But now it is not behind the tree. It is so fast…', es: '¡Una ardilla! Pero ya no está detrás del árbol. Es rapidísima…', feel: 'surprise' },
      },
      {
        kind: 'say', ask: { en: 'Now it says, "I am between two big brown ears." Where is it?', es: 'Ahora dice: «Estoy entre dos orejas grandes y cafés». ¿Dónde está?', feel: 'talk' },
        options: [
          { en: 'It is on your head, Pino!', es: '¡Está en tu cabeza, Pino!', ok: true, back: { en: 'On my head? Oh… It is sleeping. Good. Now I can sleep, too.', es: '¿En mi cabeza? Ah… Está dormida. Qué bueno. Ya puedo dormir yo también.', feel: 'shy' } },
          { en: 'It is in the pond.', es: 'Está en el estanque.', back: { en: 'A frog lives in the pond, and it has no big ears! Who has big brown ears?', es: 'En el estanque vive una rana, ¡y no tiene orejas grandes! ¿Quién las tiene grandes y cafés?', feel: 'think' } },
          { en: 'It is between my feet.', es: 'Está entre mis pies.', back: { en: 'Do your feet have ears? Ha ha! Do they listen to my stories, too?', es: '¿Tus pies tienen orejas? ¡Ja, ja! ¿También oyen mis cuentos?', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Good night, {you}… Good night, squirrel… Good night, tree… Good night…', es: 'Buenas noches, {you}… Buenas noches, ardilla… Buenas noches, árbol… Buenas noches…', feel: 'wave' },
  },
  {
    id: 'tula-2', npc: 'tula', level: 2, title: '¿Pregunta o sorpresa?', needs: ['ingles2-repaso/aprender/marks'],
    hello: { en: 'Hello, {you}. Oh dear! There are no question marks in my new book!', es: 'Hola, {you}. ¡Ay, caray! ¡Mi libro nuevo no tiene signos de pregunta!', feel: 'sad' },
    turns: [
      {
        kind: 'say', ask: { en: 'I read it, and you listen. "Is it a duck?" Is that a question?', es: 'Yo lo leo y tú escuchas. «¿Es un pato?». ¿Eso es una pregunta?', feel: 'talk' },
        options: [
          { en: 'Yes, it is a question.', es: 'Sí, es una pregunta.', ok: true, back: { en: 'Good ears! It is a question. And the duck says, "Yes, I am!"', es: '¡Qué buen oído! Es una pregunta. Y el pato dice: «¡Sí, soy yo!».', feel: 'nod' } },
          { en: 'No, it is a duck.', es: 'No, es un pato.', back: { en: 'Ha ha! The duck is a duck. But "Is it a duck?" asks you something!', es: '¡Ja, ja! El pato es un pato. ¡Pero «¿Es un pato?» te pregunta algo!', feel: 'laugh' } },
          { en: 'No, it is a big surprise!', es: '¡No, es una gran sorpresa!', back: { en: '"Wow, a duck!" is a surprise. But I say, "Is it?" and I ask you!', es: '«¡Guau, un pato!» es una sorpresa. Pero yo digo: «¿Es?», ¡y te pregunto!', feel: 'think' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'For a question, think. For a surprise, hands up! "Wow, a big cake!"', es: 'Si es pregunta, piensa. Si es sorpresa, ¡manos arriba! «¡Guau, un pastelote!».', feel: 'surprise' },
        options: [
          { act: 'think', back: { en: 'You think? For a question, yes. But "wow" is a surprise! Hands up!', es: '¿Piensas? Con una pregunta, sí. ¡Pero «guau» es sorpresa! ¡Manos arriba!', feel: 'laugh' } },
          { act: 'hide', back: { en: 'Don\'t hide from the cake! It is a good surprise. And it has no teeth!', es: '¡No te escondas del pastel! Es una sorpresa buena. ¡Y no tiene dientes!', feel: 'laugh' } },
          { act: 'hands_up', ok: true, back: { en: 'Wow, wow, wow! A surprise needs an exclamation point!', es: '¡Guau, guau, guau! ¡Una sorpresa lleva signo de exclamación!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Look, a frog with a hat! Whose hat is it? Ask the frog a question!', es: '¡Mira, una rana con sombrero! ¿De quién es? ¡Hazle una pregunta a la rana!', feel: 'surprise' },
        words: ['Is', 'that', 'your', 'hat'], end: '?', es: '¿Ese es tu sombrero?',
        back: { en: 'A very good question! The frog says, "Yes! Is that your nose?"', es: '¡Muy buena pregunta! La rana dice: «¡Sí! ¿Y esa es tu nariz?».', feel: 'laugh' },
      },
      {
        kind: 'give', ask: { en: 'Now I ask you a question. "Is that cake for me?" What do I want?', es: 'Ahora yo te pregunto algo. «¿Ese pastel es para mí?». ¿Qué quiero?', feel: 'shy' },
        options: [
          { thing: { is: 'soap' }, back: { en: '"Is that soap for me?" Oh… That is a new question. Am I dirty?', es: '«¿Ese jabón es para mí?». Ay… Esa es otra pregunta. ¿Estoy sucia?', feel: 'surprise' } },
          { thing: { is: 'cake' }, ok: true, back: { en: '"Is that cake for me?" was a question. "That cake is for me!" Yum!', es: '«¿Ese pastel es para mí?» era pregunta. «¡Ese pastel es para mí!». ¡Qué rico!', feel: 'heart' } },
          { thing: { is: 'bus' }, back: { en: 'Wow, a bus! That is a surprise! But I can\'t eat it with my tea.', es: '¡Guau, un autobús! ¡Qué sorpresa! Pero no me lo puedo comer con mi té.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'The story ends, "They were all happy"… What goes at the end?', es: 'El cuento termina así: «Todos estaban felices»… ¿Qué va al final?', feel: 'think' },
        options: [
          { en: 'A question mark.', es: 'Un signo de pregunta.', back: { en: '"They were all happy?" Oh no! Were they? Now I can\'t sleep!', es: '«¿Todos estaban felices?». ¡Ay, no! ¿Sí estaban? ¡Ya no voy a poder dormir!', feel: 'surprise' } },
          { en: 'An exclamation point.', es: 'Un signo de exclamación.', ok: true, back: { en: '"They were all happy!" Yes! They jump, they dance, they eat my cake!', es: '«¡Todos estaban felices!». ¡Sí! ¡Saltan, bailan y se comen mi pastel!', feel: 'cheer' } },
          { en: 'A period.', es: 'Un punto.', ok: true, back: { en: '"They were all happy." Good. Now they can close their eyes.', es: '«Todos estaban felices». Punto. Qué bien. Ya pueden cerrar los ojos.', feel: 'nod' } },
        ],
      },
    ],
    bye: { en: 'The end? The end! The end. Goodbye, {you}.', es: '¿Fin? ¡Fin! Fin. Adiós, {you}.', feel: 'wave' },
  },
  {
    id: 'cuarzo-2', npc: 'cuarzo', level: 2, title: 'Lo que no soy', needs: ['ingles2-repaso/aprender/not'],
    hello: { en: 'Hello, {you}… I am not here. This isn\'t me. This is a ball.', es: 'Hola, {you}… No estoy aquí. Este no soy yo. Es una pelota.', feel: 'shy' },
    turns: [
      {
        kind: 'do', ask: { en: 'A ball doesn\'t talk. Please, don\'t look at me! Close your eyes!', es: 'Las pelotas no hablan. ¡Por favor, no me mires! ¡Cierra los ojos!', feel: 'shy' },
        options: [
          { act: 'wave', back: { en: 'Oh no, don\'t wave! I can\'t wave back. A ball doesn\'t have hands!', es: '¡Ay, no me saludes! No puedo contestarte. ¡Las pelotas no tienen manos!', feel: 'no' } },
          { act: 'dance', back: { en: 'Ha ha! I can\'t be a ball when you dance! But your eyes aren\'t closed!', es: '¡Ja, ja! ¡Si bailas, no puedo ser pelota! ¡Pero no cerraste los ojos!', feel: 'laugh' } },
          { act: 'hide', ok: true, back: { en: 'Thank you. You can\'t see me, so I am not so shy now.', es: 'Gracias. Como no me ves, ya no me da tanta pena.', feel: 'nod' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Can you help me? I want a gem. It isn\'t red, and it isn\'t blue.', es: '¿Me ayudas? Quiero una gema. No es roja, y tampoco es azul.', feel: 'talk' },
        options: [
          { thing: { is: 'gem', color: 'red' }, back: { en: 'My face is red, too, now! But my gem isn\'t red. I don\'t like loud colors.', es: '¡Ya me puse rojo yo también! Pero mi gema no es roja. No me gustan los colores fuertes.', feel: 'shy' } },
          { thing: { is: 'gem', color: 'green' }, ok: true, back: { en: 'Green! It isn\'t red, and it isn\'t blue. It is so, so pretty!', es: '¡Verde! No es roja, y no es azul. ¡Es bonita, bonita!', feel: 'heart' } },
          { thing: { is: 'gem', color: 'blue' }, back: { en: 'Blue like the sea… But I can\'t swim! No, my gem isn\'t blue.', es: 'Azul como el mar… ¡Pero no sé nadar! No, mi gema no es azul.', feel: 'think' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I don\'t like storms. They are too loud! What don\'t you like?', es: 'No me gustan las tormentas. ¡Hacen mucho ruido! ¿A ti qué no te gusta?', feel: 'sad' },
        options: [
          { en: 'I like pizza.', es: 'Me gusta la pizza.', back: { en: 'I like it, too! And I don\'t like it cold. But what don\'t you like?', es: '¡A mí también! Y fría no me gusta. ¿Pero a ti qué no te gusta?', feel: 'laugh' } },
          { en: 'I don\'t like cold soup.', es: 'No me gusta la sopa fría.', ok: true, back: { en: 'Cold soup isn\'t nice! It doesn\'t hug your tummy.', es: '¡La sopa fría no es rica! No te abraza la panza.', feel: 'hug' } },
          { en: 'I don\'t like spiders.', es: 'No me gustan las arañas.', ok: true, back: { en: 'I know one. She isn\'t bad. She is shy, like me!', es: 'Yo conozco una. No es mala. ¡Es tímida, como yo!', feel: 'shy' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Oh no! That big rock is looking at me! It doesn\'t like me!', es: '¡Ay, no! ¡Esa piedra grandota me está mirando! ¡No le caigo bien!', feel: 'surprise' },
        words: ['A', 'rock', "doesn't", 'have', 'eyes'], end: '!', es: '¡Las piedras no tienen ojos!',
        back: { en: 'No eyes? Then it can\'t see me! Hello, rock! You aren\'t so bad!', es: '¿No tienen ojos? ¡Entonces no me ve! ¡Hola, piedra! ¡No eres tan mala!', feel: 'cheer' },
      },
      {
        kind: 'say', ask: { en: 'I am not big. I am not fast. I can\'t fly… What am I to you?', es: 'No soy grande. No soy rápido. No puedo volar… ¿Qué soy para ti?', feel: 'sad' },
        options: [
          { en: 'You are my friend.', es: 'Eres mi amigo.', ok: true, back: { en: 'Your friend? Me? Then I don\'t want to be a ball today!', es: '¿Tu amigo? ¿Yo? ¡Entonces hoy no quiero ser pelota!', feel: 'spin' } },
          { en: 'You are a ball.', es: 'Eres una pelota.', back: { en: 'I was a ball before. But a ball doesn\'t like you, and I do!', es: 'Antes era una pelota. Pero las pelotas no te quieren, ¡y yo sí!', feel: 'heart' } },
          { en: 'You aren\'t a cookie.', es: 'No eres una galleta.', back: { en: 'You are right, I am not a cookie. I love cookies! But what am I?', es: 'Es verdad, no soy una galleta. ¡Me encantan! ¿Pero qué soy?', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'I don\'t like to say goodbye, {you}. So I don\'t say it. Hello again!', es: 'No me gusta decir adiós, {you}. Así que no lo digo. ¡Hola otra vez!', feel: 'wave' },
  },
  {
    id: 'luna-2', npc: 'luna', level: 2, title: 'El reloj al revés', needs: ['ingles2-repaso/aprender/time'],
    hello: { en: 'Hello, {you}! Look at my new clock. It is very funny. It goes backward!', es: '¡Hola, {you}! Mira mi reloj nuevo. Es muy chistoso. ¡Camina para atrás!', feel: 'laugh' },
    turns: [
      {
        kind: 'say', ask: { en: 'It says three o\'clock… Now two o\'clock… And then? It goes backward!', es: 'Dice las tres… Ahora, las dos… ¿Y luego? ¡Va para atrás!', feel: 'think' },
        options: [
          { en: 'It\'s four o\'clock.', es: 'Son las cuatro.', back: { en: 'On your clock, yes! But my clock goes backward. Three, two…', es: '¡En tu reloj, sí! Pero el mío va para atrás. Tres, dos…', feel: 'laugh' } },
          { en: 'It\'s ice cream o\'clock.', es: 'Es la hora del helado.', back: { en: 'I love that time! But there is no ice cream on my clock. Three, two…', es: '¡Me encanta esa hora! Pero en mi reloj no hay helado. Tres, dos…', feel: 'heart' } },
          { en: 'It\'s one o\'clock.', es: 'Es la una.', ok: true, back: { en: 'Yes! Three, two, one! Oh no, now it runs very fast!', es: '¡Sí! ¡Tres, dos, uno! ¡Ay, no, ahora va rapidísimo!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'It says ten o\'clock at night! What do we do at ten at night?', es: '¡Dice que son las diez de la noche! ¿Qué hacemos a las diez de la noche?', feel: 'surprise' },
        options: [
          { act: 'wave', back: { en: 'Good morning? No, no! It\'s night! The sun is in bed. And you?', es: '¿Buenos días? ¡No, no! ¡Es de noche! El sol ya se acostó. ¿Y tú?', feel: 'laugh' } },
          { act: 'sleep', ok: true, back: { en: 'Good night! Fun fact: a dolphin sleeps with one eye open!', es: '¡Buenas noches! Dato curioso: ¡el delfín duerme con un ojo abierto!', feel: 'nod' } },
          { act: 'jump', back: { en: 'Jump at ten at night? The town wants to sleep! And we do, too!', es: '¿Saltar a las diez de la noche? ¡El pueblo quiere dormir! ¡Y tú y yo también!', feel: 'no' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Wake up! Now it\'s half past seven in the morning! Time for breakfast!', es: '¡Despierta! ¡Ya son las siete y media de la mañana! ¡A desayunar!', feel: 'cheer' },
        options: [
          { thing: { is: 'pancakes' }, ok: true, back: { en: 'Pancakes! We eat them now. And then my clock goes back, and we eat again!', es: '¡Hot cakes! Los comemos, mi reloj va para atrás, ¡y los comemos otra vez!', feel: 'dance' } },
          { thing: { is: 'pajamas' }, back: { en: 'Pajamas are for the night. And I don\'t eat them in the morning!', es: 'La pijama es para la noche. ¡Y no me la como en la mañana!', feel: 'laugh' } },
          { thing: { is: 'moon' }, back: { en: 'The moon in the morning? It is tired! It wants to sleep, not to eat!', es: '¿La luna en la mañana? ¡Está cansada! ¡Quiere dormir, no desayunar!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'My class is at half past three. Now it\'s quarter past three. Am I late?', es: 'Mi clase es a las tres y media. Son las tres y cuarto. ¿Voy tarde?', feel: 'think' },
        options: [
          { en: 'Yes, it\'s five o\'clock!', es: '¡Sí, son las cinco!', back: { en: 'Five? Oh no! … Wait. My clock says quarter past three!', es: '¿Las cinco? ¡Ay, no! … Espera. ¡Mi reloj dice que son las tres y cuarto!', feel: 'surprise' } },
          { en: 'No, you have time.', es: 'No, tienes tiempo.', ok: true, back: { en: 'I have time! And my clock goes backward, so I have more and more!', es: '¡Tengo tiempo! Y como mi reloj va para atrás, ¡tengo más y más!', feel: 'spin' } },
          { en: 'Yes, it\'s summer!', es: '¡Sí, es verano!', back: { en: 'I love summer! But summer isn\'t a time. Look at the clock again!', es: '¡Me encanta el verano! Pero no es una hora. ¡Mira otra vez el reloj!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'I eat pancakes in the morning, and I sleep at night. When can we play?', es: 'En la mañana como hot cakes y en la noche duermo. ¿Cuándo podemos jugar?', feel: 'talk' },
        words: ['We', 'can', 'play', 'in', 'the', 'afternoon'], end: '!', es: '¡Podemos jugar en la tarde!',
        back: { en: 'In the afternoon! Good idea! Oh, look! It\'s afternoon now! We can play!', es: '¡En la tarde! ¡Buena idea! ¡Ay, mira! ¡Ya es la tarde! ¡Podemos jugar!', feel: 'cheer' },
      },
    ],
    bye: { en: 'Oh no! Now my clock says it\'s yesterday! See you yesterday, {you}!', es: '¡Ay, no! ¡Ahora mi reloj dice que es ayer! ¡Nos vemos ayer, {you}!', feel: 'wave' },
  },
  {
    id: 'olita-2', npc: 'olita', level: 2, title: 'Siete caídas', needs: ['ingles2-repaso/aprender/new-things'],
    hello: { en: 'Hi, {you}! Today I learn something new! And my school is the sea!', es: '¡Hola, {you}! ¡Hoy aprendo algo nuevo! ¡Y mi escuela es el mar!', feel: 'cheer' },
    turns: [
      {
        kind: 'give', ask: { en: 'I want to stand on the water and go very fast! What do I need?', es: '¡Quiero pararme sobre el agua e ir rapidísimo! ¿Qué necesito?', feel: 'talk' },
        options: [
          { thing: { is: 'piano' }, back: { en: 'A piano? It goes down, down, down! Now the fish learn to play it!', es: '¿Un piano? ¡Se va para abajo, abajo, abajo! ¡Ya aprenden a tocarlo los peces!', feel: 'laugh' } },
          { thing: { is: 'surfboard' }, ok: true, back: { en: 'My surfboard! Look at me! I stand, and… Oh! One! I fell one time!', es: '¡Mi tabla de surf! ¡Mírame! Me paro, y… ¡Ay! ¡Una! ¡Me caí una vez!', feel: 'cheer' } },
          { thing: { is: 'sofa' }, back: { en: 'I can sit on a sofa. I am very good at that! But I want to stand!', es: 'En un sofá me siento. ¡Eso me sale muy bien! ¡Pero me quiero parar!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Two! Three! I can\'t stand! Open your arms and legs, and I can do it, too!', es: '¡Dos! ¡Tres! ¡No me puedo parar! ¡Abre los brazos y las piernas, y yo te copio!', feel: 'sad' },
        options: [
          { act: 'star', ok: true, back: { en: 'Like a star! Now I do it… Four! But I was a very pretty star!', es: '¡Como estrella! Ahora yo… ¡Cuatro! ¡Pero fui una estrella muy bonita!', feel: 'spin' } },
          { act: 'lie', back: { en: 'You lie down? I know that one! I learned it three times today!', es: '¿Te acuestas? ¡Eso ya lo sé! ¡Hoy lo aprendí tres veces!', feel: 'laugh' } },
          { act: 'hug', back: { en: 'A hug is nice, but my arms are closed, and I fall! Open them!', es: 'Un abrazo es rico, pero con los brazos cerrados me caigo. ¡Ábrelos!', feel: 'hug' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Five! I fell five times, and a fish is laughing at me! What do I do now?', es: '¡Cinco! ¡Me caí cinco veces, y un pez se ríe de mí! ¿Qué hago?', feel: 'sad' },
        options: [
          { en: 'Go to sleep on the water.', es: 'Duérmete en el agua.', back: { en: 'And who learns for me? The fish? No, I want to learn!', es: '¿Y quién aprende por mí? ¿El pez? ¡No, yo quiero aprender!', feel: 'laugh' } },
          { en: 'Stand up again!', es: '¡Levántate otra vez!', ok: true, back: { en: 'Yes! Up again! … Six! Now I laugh, too, and the fish is my friend!', es: '¡Sí! ¡Otra vez arriba! … ¡Seis! ¡Ya me río yo también, y el pez es mi amigo!', feel: 'cheer' } },
          { en: 'Eat your surfboard.', es: 'Cómete tu tabla.', back: { en: 'Then I have a full tummy and no surfboard! I can\'t learn like that!', es: '¡Entonces tengo la panza llena y no tengo tabla! ¡Así no aprendo!', feel: 'no' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Six times, {you}! I am a little sad. Can I do it? Tell me something nice!', es: '¡Seis veces, {you}! Estoy un poquito triste. ¿Podré? ¡Dime algo bonito!', feel: 'shy' },
        words: ['You', 'can', 'do', 'it,', 'Olita'], end: '!', es: '¡Tú puedes, Olita!',
        back: { en: 'I can do it! … Seven! And now… I can stand! Look, look! I can stand!', es: '¡Yo puedo! … ¡Siete! Y ahora… ¡Estoy de pie! ¡Mira, mira! ¡De pie!', feel: 'spin' },
      },
      {
        kind: 'say', ask: { en: 'And you, my friend? What do you want to learn?', es: '¿Y tú? ¿Qué quieres aprender?', feel: 'talk' },
        options: [
          { en: 'I want to learn to swim.', es: 'Quiero aprender a nadar.', ok: true, back: { en: 'I can teach you! You need water and a friend. I am the friend!', es: '¡Yo te enseño! Necesitas agua y una amiga. ¡La amiga soy yo!', feel: 'cheer' } },
          { en: 'I want to learn to fly.', es: 'Quiero aprender a volar.', ok: true, back: { en: 'Wow! Open your arms, run, and… One! You fell one time! Me too!', es: '¡Guau! Abre los brazos, corre, y… ¡Una! ¡Te caíste una vez! ¡Igual que yo!', feel: 'laugh' } },
          { en: 'I want to learn to cook.', es: 'Quiero aprender a cocinar.', ok: true, back: { en: 'Yum! You cook, and I eat. I don\'t need to learn that!', es: '¡Qué rico! Tú cocinas y yo como. ¡Eso no necesito aprenderlo!', feel: 'heart' } },
        ],
      },
    ],
    bye: { en: 'Fall seven times, stand up eight! Goodbye, {you}!', es: '¡Siete veces al agua, y ocho veces arriba! ¡Adiós, {you}!', feel: 'wave' },
  },
  {
    id: 'coco-2', npc: 'coco', level: 2, title: 'La sopa de Nana Coco', needs: ['ingles2-repaso/fin-de-semana/often'],
    hello: { en: 'Hello, my dear {you}! It is soup day. You can cook with me!', es: '¡Hola, mi cielo! Hoy toca sopa, {you}. ¡Puedes cocinar conmigo!', feel: 'hug' },
    turns: [
      {
        kind: 'do', ask: { en: 'In my kitchen we never jump. We always dance! Dance with me!', es: 'En mi cocina nunca saltamos. ¡Siempre bailamos! ¡Baila conmigo!', feel: 'dance' },
        options: [
          { act: 'sleep', back: { en: 'I sometimes sleep in my kitchen, too. But now, my dear, we dance!', es: 'Yo a veces también me duermo en la cocina. ¡Pero ahora, mi cielo, a bailar!', feel: 'laugh' } },
          { act: 'dance', ok: true, back: { en: 'Yes! The soup is always happy when we dance!', es: '¡Eso! ¡La sopa siempre se pone feliz cuando bailamos!', feel: 'spin' } },
          { act: 'jump', back: { en: 'Oh, we never jump! The soup jumps, too, and then I wear it!', es: '¡Ay, nunca saltamos! La sopa también salta, ¡y acabo con ella encima!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'I always put a carrot in my soup. I never put candy in it! Help me!', es: 'A mi sopa siempre le pongo una zanahoria. ¡Nunca le pongo dulces! ¡Ayúdame!', feel: 'talk' },
        options: [
          { thing: { is: 'carrot' }, ok: true, back: { en: 'A carrot, always! It is the star of my soup. Thank you, my dear!', es: '¡Una zanahoria, siempre! Es la estrella de mi sopa. ¡Gracias, mi cielo!', feel: 'heart' } },
          { thing: { is: 'candy' }, back: { en: 'Candy? Never! … Well, one time. My spoon was so happy!', es: '¿Dulces? ¡Nunca! … Bueno, una vez. ¡Mi cuchara estaba feliz!', feel: 'laugh' } },
          { thing: { is: 'soap' }, back: { en: 'Soup, soap… Soup, soap… No, my dear! Those two are never friends!', es: 'Soup, soap… En inglés suenan casi igual. ¡Pero la sopa y el jabón nunca son amigos!', feel: 'no' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'And you, my dear? Do you eat soup at home?', es: '¿Y tú, corazón? ¿Comes sopa en tu casa?', feel: 'talk' },
        options: [
          { en: 'I always eat soup.', es: 'Siempre como sopa.', ok: true, back: { en: 'Always? Come here! My big, big bowl is for you!', es: '¿Siempre? ¡Ven acá! ¡Mi plato más grande es para ti!', feel: 'cheer' } },
          { en: 'I sometimes eat soup.', es: 'A veces como sopa.', ok: true, back: { en: 'Sometimes is good. And today is a "sometimes" day!', es: 'A veces está muy bien. ¡Y hoy es un día de «a veces»!', feel: 'nod' } },
          { en: 'I never eat soup.', es: 'Nunca como sopa.', ok: true, back: { en: 'Never? Then you can dance next to it. My soup likes that, too!', es: '¿Nunca? Entonces puedes bailar junto a ella. ¡A mi sopa también le gusta!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Oh! There is a boot in my soup! Do I usually put boots in it?', es: '¡Ay! ¡Hay una bota en mi sopa! ¿Normalmente le pongo botas?', feel: 'surprise' },
        options: [
          { en: 'Yes, you always put two in it.', es: 'Sí, siempre le pones dos.', back: { en: 'Two? Then there is one in your bowl! Look! … Ha ha! I never do that!', es: '¿Dos? ¡Entonces hay una en tu plato! ¡Mira! … ¡Ja, ja! ¡Yo nunca hago eso!', feel: 'laugh' } },
          { en: 'Yes, but only on Sunday.', es: 'Sí, pero solo los domingos.', back: { en: 'On Sunday I usually put cheese in it, my dear. Boots go on my feet!', es: 'Los domingos normalmente le pongo queso, corazón. ¡Las botas van en los pies!', feel: 'think' } },
          { en: 'No, you never put boots in it.', es: 'No, nunca le pones botas.', ok: true, back: { en: 'Never! But now my soup can walk to the table. How nice!', es: '¡Nunca! Pero ahora mi sopa puede ir a la mesa caminando. ¡Qué bien!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'The soup is ready! Is it good? Be nice, my dear… I am an old grandma!', es: '¡Ya está la sopa! ¿Está rica? Sé amable, mi cielo… ¡Soy una abuelita!', feel: 'shy' },
        words: ['Your', 'soup', 'is', 'always', 'very', 'good'], end: '!', es: '¡Tu sopa siempre está muy rica!',
        back: { en: 'Always! Oh, my heart! Here, one more bowl for you. With no boots!', es: '¡Siempre! ¡Ay, mi corazón! Ten, otro plato para ti. ¡Sin botas!', feel: 'heart' },
      },
    ],
    bye: { en: 'Goodbye, {you}! There is always a hug for you in my kitchen.', es: '¡Adiós, {you}! En mi cocina siempre hay un abrazo para ti.', feel: 'wave' },
  },
  {
    id: 'estela-2', npc: 'estela', level: 2, title: 'La carrera de caracoles', needs: ['ingles2-repaso/fin-de-semana/ordinals'],
    hello: { en: 'Look, {you}! A race! Five snails! It is so fast… No, it is so slow!', es: '¡Mira, {you}! ¡Una carrera! ¡Cinco caracoles! Es rapidísima… No, ¡es lentísima!', feel: 'surprise' },
    turns: [
      {
        kind: 'do', ask: { en: 'First, we wave. Second, we sit. Third, we sleep. What do we do first?', es: 'Primero, saludamos. Segundo, nos sentamos. Tercero, dormimos. ¿Qué hacemos primero?', feel: 'talk' },
        options: [
          { act: 'wave', ok: true, back: { en: 'Hello, snails! One, two, three, four, five… They all wave, too!', es: '¡Hola, caracoles! Uno, dos, tres, cuatro, cinco… ¡Todos nos saludan!', feel: 'wave' } },
          { act: 'sit', back: { en: 'Sit down? That is second! The snails are slow, but you are so fast!', es: '¿Sentarnos? ¡Eso va segundo! Los caracoles son lentos, ¡pero tú vas rapidísimo!', feel: 'laugh' } },
          { act: 'sleep', back: { en: 'Sleep? That is third! The race is long, but it starts now!', es: '¿Dormir? ¡Eso va tercero! La carrera es larga, ¡pero apenas empieza!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Dot is first. Pip is behind Dot. Bob is behind Pip. Who is third?', es: 'Dot va primero. Pip va detrás de Dot. Bob va detrás de Pip. ¿Quién va tercero?', feel: 'think' },
        options: [
          { en: 'Dot is third.', es: 'Dot va en tercer lugar.', back: { en: 'Dot is first! In front of her there is only a flower!', es: '¡Dot va primero! ¡Adelante de ella solo hay una flor!', feel: 'no' } },
          { en: 'I am third!', es: '¡Yo voy en tercer lugar!', back: { en: 'You? Are you a snail? Then where is your little house?', es: '¿Tú? ¿Eres un caracol? Entonces, ¿dónde está tu casita?', feel: 'laugh' } },
          { en: 'Bob is third.', es: 'Bob va en tercer lugar.', ok: true, back: { en: 'Yes, Bob! He is slow, but he sings when he walks!', es: '¡Sí, Bob! Es lento, ¡pero canta cuando camina!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Lunch! The first snail likes apples. The second likes pears. Pip is second!', es: '¡A comer! Al primer caracol le gustan las manzanas. Al segundo, las peras. ¡Pip va segundo!', feel: 'talk' },
        options: [
          { thing: { is: 'apple' }, back: { en: 'Dot says, "Thank you!" She is first. But Pip is second, and hungry!', es: 'Dot dice: «¡Gracias!». Va en primer lugar. ¡Pero Pip va segundo, y tiene hambre!', feel: 'think' } },
          { thing: { is: 'pear' }, ok: true, back: { en: 'Yum! First, second, third… They all eat now, and the race waits!', es: '¡Qué rico! Primero, segundo, tercero… ¡Todos comen, y la carrera espera!', feel: 'heart' } },
          { thing: { is: 'boots' }, back: { en: 'Two boots? But a snail has only one foot! And Pip is hungry!', es: '¿Dos botas? ¡Pero un caracol solo tiene un pie! ¡Y Pip tiene hambre!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'It is night. Dot sleeps, and Bob is in front of her! Who is first now?', es: 'Es de noche. Dot se durmió, ¡y Bob va adelante de ella! ¿Quién va primero ahora?', feel: 'surprise' },
        words: ['Bob', 'is', 'first', 'and', 'Dot', 'is second'], end: '!', also: [['Dot', 'is second', 'and', 'Bob', 'is', 'first']], es: '¡Bob va en primer lugar y Dot en segundo!',
        back: { en: 'Bob was third, and now he is first! Go, Bob! Go… slowly!', es: '¡Bob iba tercero, y ya va primero! ¡Corre, Bob! ¡Corre… despacito!', feel: 'cheer' },
      },
      {
        kind: 'do', ask: { en: 'The end! Bob is first! But the fifth snail is sad. Give it a big hug!', es: '¡Se acabó! ¡Bob ganó! Pero el quinto caracol está triste. ¡Dale un abrazote!', feel: 'sad' },
        options: [
          { act: 'fly', back: { en: 'You fly? Oh no, now the fifth snail wants to fly, too! A hug, please!', es: '¿Vuelas? ¡Ay, no, ahora el quinto caracol también quiere volar! ¡Un abrazo!', feel: 'laugh' } },
          { act: 'hug', ok: true, back: { en: 'Now it is happy! It is fifth in the race, but first in hugs!', es: '¡Ya está feliz! Quedó en quinto lugar, ¡pero en abrazos es el primero!', feel: 'hug' } },
          { act: 'lie', back: { en: 'Are you tired? Yes, it was a long race! But first, a hug!', es: '¿Te cansaste? ¡Sí, fue una carrera larga! ¡Pero primero, un abrazo!', feel: 'think' } },
        ],
      },
    ],
    bye: { en: 'The first star… the second star… the third star… Good night, {you}!', es: 'La primera estrella… la segunda… la tercera… ¡Buenas noches, {you}!', feel: 'wave' },
  },
  {
    id: 'brisa-2', npc: 'brisa', level: 2, title: 'Un plan para el sábado', needs: ['ingles2-repaso/fin-de-semana/weekend'],
    hello: { en: 'Hello, {you}! Tomorrow is Saturday, so we need a plan. A plan with wind!', es: '¡Hola, {you}! Mañana es sábado, así que hay que hacer un plan. ¡Uno con viento!', feel: 'wave' },
    turns: [
      {
        kind: 'give', ask: { en: 'Look at the sky! It is raining, so I need something. What is it?', es: '¡Mira el cielo! Está lloviendo, así que necesito algo. ¿Qué es?', feel: 'think' },
        options: [
          { thing: { is: 'sunglasses' }, back: { en: 'It is raining, so there is no sun! Now I can\'t see, so I fly into a tree!', es: 'Llueve, así que no hay sol. ¡Y con esto no veo, así que choco con un árbol!', feel: 'laugh' } },
          { thing: { is: 'ice_cream' }, back: { en: 'Yum! But it is raining, so now it is ice cream soup!', es: '¡Qué rico! Pero está lloviendo, ¡así que ya es sopa de helado!', feel: 'surprise' } },
          { thing: { is: 'umbrella' }, ok: true, back: { en: 'An umbrella! I love it, because it is a very little balloon!', es: '¡Un paraguas! ¡Me encanta, porque es un globo muy chiquito!', feel: 'heart' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'The sun is out! We go in my balloon, not on the bus. Why?', es: '¡Salió el sol! Nos vamos en mi globo, no en el autobús. ¿Por qué?', feel: 'talk' },
        options: [
          { en: 'Because the balloon can fly.', es: 'Porque el globo puede volar.', ok: true, back: { en: 'It can fly, so we can say good morning to the birds! Up, up, up!', es: '¡Vuela, así que podemos darles los buenos días a los pájaros! ¡Arriba!', feel: 'cheer' } },
          { en: 'Because the balloon is a fish.', es: 'Porque el globo es un pez.', back: { en: 'A fish? Then we go under the water, so we need a new plan!', es: '¿Un pez? Entonces nos vamos abajo del agua, ¡así que hay que cambiar el plan!', feel: 'laugh' } },
          { en: 'Because I am a bus.', es: 'Porque yo soy un autobús.', back: { en: 'You are a bus? Good morning, bus! But can you fly? My balloon can!', es: '¿Eres un autobús? ¡Buenos días, autobús! ¿Pero puedes volar? ¡Mi globo sí!', feel: 'think' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'It is very windy, so the balloon jumps! Sit down, please!', es: 'Hace mucho viento, ¡así que el globo brinca! ¡Siéntate, por favor!', feel: 'surprise' },
        options: [
          { act: 'dance', back: { en: 'Oh no! You dance, so the balloon dances, too! Sit, sit, sit!', es: '¡Ay, no! ¡Tú bailas, así que el globo también baila! ¡Siéntate, siéntate!', feel: 'dance' } },
          { act: 'sit', ok: true, back: { en: 'You sit, so the balloon sits, too. Now my tummy is happy!', es: 'Tú te sientas, así que el globo se calma. ¡Ahora mi panza está feliz!', feel: 'nod' } },
          { act: 'fly', back: { en: 'You can fly, so you don\'t need a balloon! But I need you here. Sit!', es: '¡Vuelas, así que no necesitas globo! Pero te necesito aquí. ¡Siéntate!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'We are in the clouds, and it is very cold! So… what do you need?', es: '¡Estamos en las nubes, y hace mucho frío! Entonces… ¿qué necesitas?', feel: 'talk' },
        words: ['I', 'am', 'cold,', 'so', 'I', 'need a coat'], end: '.', es: 'Tengo frío, así que necesito un abrigo.',
        back: { en: 'Here is my coat! Now I am cold, so I need a hot chocolate!', es: '¡Ten mi abrigo! Ahora yo tengo frío, ¡así que necesito un chocolate caliente!', feel: 'hug' },
      },
      {
        kind: 'say', ask: { en: 'Wait! Today is Friday! That was our plan for Saturday! And tomorrow?', es: '¡Espera! ¡Hoy es viernes! ¡Ese era nuestro plan del sábado! ¿Y mañana?', feel: 'surprise' },
        options: [
          { en: 'We can do it again!', es: '¡Podemos hacerlo otra vez!', ok: true, back: { en: 'Again! Because two balloon days are better than one!', es: '¡Otra vez! ¡Porque dos días en globo son mejores que uno!', feel: 'spin' } },
          { en: 'We can go to school.', es: 'Podemos ir a la escuela.', back: { en: 'Tomorrow is Saturday, so there is no school. The door is sleepy!', es: 'Mañana es sábado, así que no hay escuela. ¡Hasta la puerta tiene sueño!', feel: 'laugh' } },
          { en: 'We can sleep, because we like it.', es: 'Podemos dormir, porque nos gusta.', ok: true, back: { en: 'A great plan! We sleep in the balloon, and the wind sings to us!', es: '¡Gran plan! Dormimos en el globo, ¡y el viento nos canta!', feel: 'cheer' } },
        ],
      },
    ],
    bye: { en: 'You are my friend, so my sky is your sky. Goodbye, {you}!', es: 'Te quiero mucho, así que mi cielo es tu cielo. ¡Adiós, {you}!', feel: 'heart' },
  },
];
