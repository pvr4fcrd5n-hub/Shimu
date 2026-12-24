/** Chats with the words of the second book, in the order of its lessons. How they are written: docs/CHATS.md. */
import type { ChatDef } from '../schema';

export const BOOK2_CHATS: ChatDef[] = [
  {
    id: 'coco-3', npc: 'coco', level: 3, title: 'La lista sin comas', needs: ['ingles2-nuevo/aburrido/commas'],
    hello: { en: 'Oh, {you}, help! My list has no commas, and my party is today!', es: '¡Ay, {you}, ayúdame! ¡Mi lista no tiene comas y mi fiesta es hoy!', feel: 'surprise' },
    turns: [
      {
        kind: 'give', ask: { en: 'My list says, "an orange hat." There is no comma, so it is one thing! What is it?', es: 'Mi lista dice: «un sombrero anaranjado». No hay coma, ¡así que es una sola cosa! ¿Qué es?', feel: 'think' },
        options: [
          { thing: { is: 'orange' }, back: { en: 'An orange on my head? It falls! I want a hat, my dear.', es: '¿Una naranja en la cabeza? ¡Se me cae! Quiero un sombrero, corazón.', feel: 'laugh' } },
          { thing: { is: 'hat', color: 'orange' }, ok: true, back: { en: 'That is my hat! Look at me. I am a big, happy carrot!', es: '¡Ese es mi sombrero! Mírame. ¡Soy una zanahoria grande y feliz!', feel: 'spin' } },
          { thing: { is: 'hat', color: 'blue' }, back: { en: 'A hat, yes! But this one is blue, and my list says orange.', es: '¡Un sombrero, sí! Pero este es azul, y mi lista dice anaranjado.', feel: 'no' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Now my cake! I need three things. Tell me my list, with two commas!', es: '¡Ahora mi pastel! Necesito tres cosas. Dime mi lista, ¡con dos comas!', feel: 'talk' },
        words: ['You', 'need', 'eggs,', 'milk,', 'and', 'bananas'], also: [['You', 'need', 'milk,', 'eggs,', 'and', 'bananas']], end: '.', es: 'Necesitas huevos, leche y plátanos.',
        back: { en: 'Three things and two little commas. Now I can cook!', es: 'Tres cosas y dos comitas. ¡Ahora sí puedo cocinar!', feel: 'cheer' },
      },
      {
        kind: 'say', ask: { en: 'Oh, look! Here I have a comma: "chocolate, milk." What do I buy?', es: '¡Ay, mira! Aquí sí tengo una coma: «chocolate, leche». ¿Qué compro?', feel: 'surprise' },
        options: [
          { en: 'You buy a chocolate cow.', es: 'Compras una vaca de chocolate.', back: { en: 'A chocolate cow! It is too big for my bag. My list says two things.', es: '¡Una vaca de chocolate! No cabe en mi bolsa. Mi lista dice dos cosas.', feel: 'laugh' } },
          { en: 'You buy one chocolate milk.', es: 'Compras una leche con chocolate.', back: { en: 'One drink? But there is a comma between them. It is two things!', es: '¿Una sola bebida? Pero hay una coma en medio. ¡Son dos cosas!', feel: 'think' } },
          { en: 'You buy chocolate, and you buy milk.', es: 'Compras chocolate y compras leche.', ok: true, back: { en: 'Two things for my bag! That is a very good comma.', es: '¡Dos cosas para mi bolsa! ¡Qué coma tan buena!', feel: 'nod' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'My list says, "a music box." There is no comma. What do I need?', es: 'Mi lista dice: «una caja de música». No hay coma. ¿Qué necesito?', feel: 'think' },
        options: [
          { thing: { is: 'music_box' }, ok: true, back: { en: 'One little box, and it sings! Now we can dance at my party.', es: 'Una cajita, ¡y canta! Ahora sí podemos bailar en mi fiesta.', feel: 'heart' } },
          { thing: { is: 'box' }, back: { en: 'A box! I open it, and I listen… Nothing! It is a very quiet box, my dear.', es: '¡Una caja! La abro y escucho… ¡Nada! Es una caja muy callada, corazón.', feel: 'think' } },
          { thing: { is: 'piano' }, back: { en: 'Music, yes! But a piano is not a box. And now my bag has four legs!', es: '¡Música, sí! Pero un piano no es una caja. ¡Y ahora mi bolsa tiene cuatro patas!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Party time! My list says, "First, we dance. Then, we sit and eat." What is first?', es: '¡A la fiesta! Mi lista dice: «Primero bailamos. Luego nos sentamos y comemos». ¿Qué va primero?', feel: 'dance' },
        options: [
          { act: 'sit', back: { en: 'Are you hungry? Me too! But the cake is very hot. We do that later!', es: '¿Tienes hambre? ¡Yo también! Pero el pastel está muy caliente. Eso va después.', feel: 'laugh' } },
          { act: 'dance', ok: true, back: { en: 'Dance, my dear, dance! My orange hat is dancing, too.', es: '¡Baila, corazón, baila! Mi sombrero anaranjado también está bailando.', feel: 'dance' } },
          { act: 'sleep', back: { en: 'Asleep? The music is not for sleeping! Look at my list again.', es: '¿Ya te dormiste? ¡La música no es para dormir! Mira otra vez mi lista.', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'Thank you, {you}! You are sweet, funny, and very good with commas.', es: '¡Gracias, {you}! Tienes dulzura, gracia y muy buen ojo para las comas.', feel: 'hug' },
  },
  {
    id: 'castor-3', npc: 'castor', level: 3, title: 'La máquina obediente', needs: ['ingles2-nuevo/aburrido/orders'],
    hello: { en: 'Look, {you}! This is my new machine. It does everything I say. Everything!', es: '¡Mira, {you}! Esta es mi máquina nueva. Hace lo que le digo. ¡Todo, todito!', feel: 'cheer' },
    turns: [
      {
        kind: 'do', ask: { en: 'It is asleep. It wakes up when somebody turns around. Turn around, please!', es: 'Está dormida. Se despierta cuando alguien se da una vuelta. ¡Date una vuelta, por favor!', feel: 'talk' },
        options: [
          { act: 'turn', ok: true, back: { en: 'It opens one eye. It opens two eyes. It says, "What do I do, boss?"', es: 'Abre un ojo. Abre dos ojos. Dice: «¿Qué hago, jefe?».', feel: 'cheer' } },
          { act: 'sleep', back: { en: 'Now you are both asleep! Wake up, and turn around.', es: '¡Ahora hay dos durmiendo! Despierta y date una vuelta.', feel: 'laugh' } },
          { act: 'jump', back: { en: 'My table is jumping, too! But the machine is asleep. Turn around!', es: '¡Mi mesa también brinca! Pero la máquina sigue dormida. ¡Date una vuelta!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I say, "Run!" and it runs to the beach with my lunch! What do I say now?', es: 'Le digo: «¡Corre!», ¡y se va corriendo a la playa con mi comida! ¿Ahora qué le digo?', feel: 'surprise' },
        options: [
          { en: 'Don\'t stop!', es: '¡No te detengas!', back: { en: 'It doesn\'t stop! Now it is in the water, and my sandwich is swimming.', es: '¡No se detiene! Ya está en el agua, y mi sándwich va nadando.', feel: 'surprise' } },
          { en: 'Stop, please, and come back!', es: '¡Detente, por favor, y regresa!', ok: true, back: { en: 'It stops. It comes back. It says, "Good lunch, boss!" Oh…', es: 'Se detiene. Regresa. Dice: «¡Qué rica comida, jefe!». Ay…', feel: 'sad' } },
          { en: 'Run very fast!', es: '¡Corre muy rápido!', back: { en: 'Fast? Now I can\'t see it! And I am very hungry.', es: '¿Rápido? ¡Ya ni la veo! Y yo tengo mucha hambre.', feel: 'no' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'It is cold, and the machine opens the door again and again! Tell it, please.', es: 'Hace frío, ¡y la máquina abre la puerta una y otra vez! Dile algo, por favor.', feel: 'sad' },
        words: ['Don\'t', 'open', 'the', 'door', 'again,', 'please'], end: '.', es: 'No abras la puerta otra vez, por favor.',
        back: { en: 'It closes the door. And now it doesn\'t open it for me! Ha ha!', es: 'Cierra la puerta. ¡Y ahora no me la abre a mí! ¡Ja, ja!', feel: 'laugh' },
      },
      {
        kind: 'give', ask: { en: 'I say, "First, wash the apple. Then, cut it." What does the machine need first?', es: 'Le digo: «Primero, lava la manzana. Luego, córtala». ¿Qué necesita primero la máquina?', feel: 'think' },
        options: [
          { thing: { is: 'cake' }, back: { en: 'Oh no, it is washing the cake! Now it is cake soup. The apple, please!', es: '¡Ay, no, está lavando el pastel! Ahora es sopa de pastel. ¡La manzana, por favor!', feel: 'laugh' } },
          { thing: { is: 'shoes' }, back: { en: 'Look, my shoes are clean! And it is cutting them. Stop! The apple!', es: '¡Mira, mis zapatos quedaron limpios! Y los está cortando. ¡Alto! ¡La manzana!', feel: 'surprise' } },
          { thing: { is: 'apple' }, ok: true, back: { en: 'It washes it. It cuts it. One for you, one for me. Good machine!', es: 'La lava. La corta. Un pedazo para ti y otro para mí. ¡Buena máquina!', feel: 'nod' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Finally, the machine wants something nice from you. Tell it what to do!', es: 'Por último, la máquina quiere que tú le pidas algo bonito. ¡Dile qué hacer!', feel: 'talk' },
        options: [
          { en: 'Dance with Castor!', es: '¡Baila con Castor!', ok: true, back: { en: 'One, two, three! It dances very well. I don\'t!', es: '¡Uno, dos, tres! Ella baila muy bien. ¡Yo no!', feel: 'dance' } },
          { en: 'Give Castor a big hug!', es: '¡Dale un abrazo grandote a Castor!', ok: true, back: { en: 'Oh! Its arms are cold, but this is a very good hug.', es: '¡Ay! Tiene los brazos fríos, pero es un abrazo muy bueno.', feel: 'hug' } },
          { en: 'Eat the table!', es: '¡Cómete la mesa!', back: { en: 'It is eating the table! Stop, stop! Something nice, please.', es: '¡Se está comiendo la mesa! ¡Alto, alto! Algo bonito, por favor.', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'I say, "Say goodbye." It says, "Say goodbye." Ha ha! See you, {you}!', es: 'Le digo: «Di adiós». Y dice: «Di adiós». ¡Ja, ja! ¡Nos vemos, {you}!', feel: 'wave' },
  },
  {
    id: 'robin-3', npc: 'robin', level: 3, title: 'Hoy tú das la clase', needs: ['ingles2-nuevo/aburrido/classroom'],
    hello: { en: 'Hello, {you}! Today you are the teacher, and I am a little girl in your class.', es: '¡Hola, {you}! Hoy tú das la clase, y yo soy una niña de tu salón.', feel: 'spin' },
    turns: [
      {
        kind: 'say', ask: { en: 'Good morning, teacher! It is time to be quiet. Can I play the drum?', es: '¡Buenos días, profe! Es hora de estar en silencio. ¿Puedo tocar el tambor?', feel: 'talk' },
        options: [
          { en: 'No, the drum is very noisy.', es: 'No, el tambor hace mucho ruido.', ok: true, back: { en: 'Oh. Then I can play it very slowly… No? OK, teacher.', es: 'Ah. ¿Y si lo toco muy despacito…? ¿No? Está bien, profe.', feel: 'shy' } },
          { en: 'Yes, the drum is very quiet.', es: 'Sí, el tambor es muy silencioso.', back: { en: 'Quiet? Listen! Now the windows are dancing, and the cat is under the table!', es: '¿Silencioso? ¡Escucha! ¡Ya bailan las ventanas, y el gato está debajo de la mesa!', feel: 'laugh' } },
          { en: 'Good night, class!', es: '¡Buenas noches, clase!', back: { en: 'Good night? But it is morning! Don\'t sleep, teacher. What about my drum?', es: '¿Buenas noches? ¡Pero si es de mañana! No te duermas, profe. ¿Y mi tambor?', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'I want to do something quiet, teacher. What can I have?', es: 'Quiero hacer algo sin hacer ruido, profe. ¿Qué me das?', feel: 'think' },
        options: [
          { thing: { is: 'trumpet' }, back: { en: 'A trumpet! I love it! But it is very noisy. All the babies are awake now.', es: '¡Una trompeta! ¡Me encanta! Pero hace mucho ruido. Ya despertaron todos los bebés.', feel: 'dance' } },
          { thing: { is: 'ball' }, back: { en: 'I play ball in the classroom… Oh no, the lamp! That is not quiet.', es: 'Juego a la pelota en el salón… ¡Ay, no, la lámpara! Eso sí hace ruido.', feel: 'surprise' } },
          { thing: { is: 'book' }, ok: true, back: { en: 'A book! Reading is quiet… Ha ha ha! This book is very funny!', es: '¡Un libro! Leer es silencioso… ¡Ja, ja, ja! ¡Este libro es muy chistoso!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'What do I do in class when I have a question? Show me, teacher!', es: '¿Qué hago en clase cuando tengo una pregunta? ¡Enséñame, profe!', feel: 'think' },
        options: [
          { act: 'dance', back: { en: 'I dance when I have a question? I have a lot of questions! I dance all day!', es: '¿Bailo cuando tengo una pregunta? ¡Tengo muchas preguntas! ¡Bailo todo el día!', feel: 'dance' } },
          { act: 'hands_up', ok: true, back: { en: 'Oh! I raise my hand! Teacher! Teacher! Here! Me! Me!', es: '¡Ah! ¡Levanto la mano! ¡Profe! ¡Profe! ¡Aquí! ¡Yo! ¡Yo!', feel: 'cheer' } },
          { act: 'hide', back: { en: 'Don\'t hide, teacher! It is only one little question.', es: '¡No te escondas, profe! Es solo una preguntita.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'My question is: can a fish read? I say yes! Is that right, teacher?', es: 'Mi pregunta es: ¿un pez puede leer? ¡Yo digo que sí! ¿Está bien, profe?', feel: 'talk' },
        options: [
          { en: 'Yes, it reads in the bathtub.', es: 'Sí, lee en la tina.', back: { en: 'In the bathtub? Then all the words are swimming! Nobody can read that.', es: '¿En la tina? ¡Entonces todas las palabras andan nadando! Eso nadie lo puede leer.', feel: 'laugh' } },
          { en: 'No, a fish can\'t read.', es: 'No, un pez no puede leer.', ok: true, back: { en: 'It can\'t? Oh… Then why does my fish have glasses?', es: '¿No puede? Ah… ¿Entonces por qué mi pez trae lentes?', feel: 'surprise' } },
          { en: 'Yes, but only on Mondays.', es: 'Sí, pero solo los lunes.', back: { en: 'Only on Mondays? Teacher, you are very funny! Fish don\'t go to school.', es: '¿Solo los lunes? ¡Qué risa, profe! Los peces no van a la escuela.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'It is time to go home. What do you write about me today, teacher?', es: 'Ya es hora de ir a casa. ¿Qué escribes hoy de mí, profe?', feel: 'shy' },
        words: ['Miss', 'Robin', 'is', 'noisy,', 'but', 'very', 'funny'], also: [['Miss', 'Robin', 'is', 'very', 'noisy,', 'but', 'funny']], end: '.', es: 'Miss Robin es ruidosa, pero muy chistosa.',
        back: { en: 'It is true! It is all true! I love my new teacher!', es: '¡Es verdad! ¡Todo es verdad! ¡Me encanta cómo das la clase!', feel: 'heart' },
      },
    ],
    bye: { en: 'I get a ten in "noisy"! See you tomorrow, Teacher {you}!', es: '¡Saqué diez en «ruido»! ¡Hasta mañana, profe {you}!', feel: 'wave' },
  },
  {
    id: 'mimi-3', npc: 'mimi', level: 3, title: 'La carta sin nombre', needs: ['ingles2-nuevo/mensajes/ask'],
    hello: { en: 'Zoom, zoom! Hello, {you}! This letter has no name! No name! Can you help me?', es: '¡Zum, zum! ¡Hola, {you}! ¡Esta carta no tiene nombre! ¡No tiene! ¿Me ayudas?', feel: 'surprise' },
    turns: [
      {
        kind: 'build', ask: { en: 'Look, a door! Somebody is at home. Ask a question about the letter!', es: '¡Mira, una puerta! Hay alguien en casa. ¡Pregunta por la carta!', feel: 'talk' },
        words: ['Who', 'is', 'this', 'letter', 'for'], end: '?', es: '¿Para quién es esta carta?',
        back: { en: 'Good question! It says, "It isn\'t for me. But can I eat it?" It is a horse!', es: '¡Buena pregunta! Dice: «Para mí no es. Pero ¿me la puedo comer?». ¡Es un caballo!', feel: 'laugh' },
      },
      {
        kind: 'give', ask: { en: 'Let\'s read it! Oh, the words are very, very small! What do I need?', es: '¡Vamos a leerla! ¡Ay, las palabras son chiquititas! ¿Qué necesito?', feel: 'think' },
        options: [
          { thing: { is: 'spoon' }, back: { en: 'A spoon? I don\'t want to eat the letter! I want to see it!', es: '¿Una cuchara? ¡No me quiero comer la carta! ¡La quiero ver!', feel: 'laugh' } },
          { thing: { is: 'magnifying_glass' }, ok: true, back: { en: 'Oh! Now the words are big! And my eye is very big, too!', es: '¡Oh! ¡Ahora las palabras son grandes! ¡Y mi ojo también es grandote!', feel: 'cheer' } },
          { thing: { is: 'umbrella' }, back: { en: 'Is it raining? No, it isn\'t! I can\'t see the words with an umbrella!', es: '¿Está lloviendo? ¡No! ¡Con un paraguas no veo las palabras!', feel: 'no' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'It says, "You are small and fast. You fly to my house every day." Who is it?', es: 'Dice: «Eres pequeña y rápida. Vuelas a mi casa todos los días». ¿Quién es?', feel: 'think' },
        options: [
          { en: 'It is you, Mimi!', es: '¡Eres tú, Mimi!', ok: true, back: { en: 'Me? Me! I bring letters every day, but I never get one! Oh, oh, oh!', es: '¿Yo? ¡Yo! Llevo cartas todos los días, ¡y a mí nunca me llega una! ¡Ay, ay, ay!', feel: 'spin' } },
          { en: 'It is Tula, the turtle.', es: 'Es Tula, la tortuga.', back: { en: 'Tula? She is very slow! She gets to your house on Friday!', es: '¿Tula? ¡Ella es muy lenta! ¡Llega a tu casa el viernes!', feel: 'laugh' } },
          { en: 'It is a very fast potato.', es: 'Es una papa muy rápida.', back: { en: 'A potato? At my house, potatoes don\'t fly! Who brings your letters?', es: '¿Una papa? ¡En mi casa las papas no vuelan! ¿Quién te lleva las cartas?', feel: 'laugh' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'There is a party for me at the cafe, at four o\'clock! Oh, I forgot! When is it?', es: '¡Hay una fiesta para mí en el café, a las cuatro! ¡Ay, se me olvidó! ¿Cuándo es?', feel: 'spin' },
        options: [
          { en: 'It is at the cafe.', es: 'Es en el café.', back: { en: 'That is where! I know where. But when? When do I fly?', es: '¡Eso es dónde! Ya sé dónde. Pero ¿cuándo? ¿Cuándo vuelo?', feel: 'think' } },
          { en: 'It is a party for you.', es: 'Es una fiesta para ti.', back: { en: 'That is what! I know, I know, a party! But when is it?', es: '¡Eso es qué! Ya sé, ya sé, ¡una fiesta! Pero ¿cuándo es?', feel: 'laugh' } },
          { en: 'It is at four o\'clock.', es: 'Es a las cuatro.', ok: true, back: { en: 'At four! And what time is it now? Four! Oh no, it is now!', es: '¡A las cuatro! ¿Y qué hora es? ¡Las cuatro! ¡Ay, no, es ahorita!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'How does a bird go to a party? Come with me! Show me how!', es: '¿Cómo va un pájaro a una fiesta? ¡Ven conmigo! ¡Enséñame cómo!', feel: 'talk' },
        options: [
          { act: 'lie', back: { en: 'On your tummy? That is how a snake goes! I am a bird!', es: '¿Sobre la panza? ¡Así va una serpiente! ¡Yo soy un pájaro!', feel: 'laugh' } },
          { act: 'fly', ok: true, back: { en: 'Yes! We are flying! Who is there? All my friends, with flowers!', es: '¡Sí! ¡Estamos volando! ¿Quiénes están ahí? ¡Todos mis amigos, con flores!', feel: 'heart' } },
          { act: 'jump', back: { en: 'Jump, jump, jump… That is how a frog goes! I am a bird!', es: 'Brinca, brinca, brinca… ¡Así va una rana! ¡Yo soy un pájaro!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Who always helps me? You do! When do I see you? Tomorrow! Zoom! Bye, {you}!', es: '¿Quién me ayuda siempre? ¡Tú! ¿Cuándo te veo? ¡Mañana! ¡Zum! ¡Adiós, {you}!', feel: 'wave' },
  },
  {
    id: 'cuarzo-3', npc: 'cuarzo', level: 3, title: 'La piedra de sus sueños', needs: ['ingles2-nuevo/mensajes/adjectives'],
    hello: { en: 'Oh! It is you, {you}. I was a small round ball. I am a little shy…', es: '¡Ah! Eres tú, {you}. Me había hecho bolita. Me da un poquito de pena…', feel: 'shy' },
    turns: [
      {
        kind: 'do', ask: { en: 'I hear a big noise! I am scared. Hide your eyes with me, please!', es: '¡Oigo un ruido grandote! Tengo miedo. ¡Tápate los ojos conmigo, por favor!', feel: 'surprise' },
        options: [
          { act: 'star', back: { en: 'Now you are a big star! Everybody can see you! Hide, hide!', es: '¡Ahora eres una estrella grandota! ¡Todos te ven! ¡Escóndete!', feel: 'surprise' } },
          { act: 'dance', back: { en: 'A scared dance? That is new! But I can see your eyes. Hide them!', es: '¿Un baile de miedo? ¡Eso es nuevo! Pero te veo los ojos. ¡Tápatelos!', feel: 'laugh' } },
          { act: 'hide', ok: true, back: { en: 'One, two, three… Can we look? Oh. It was my hungry tummy.', es: 'Uno, dos, tres… ¿Ya podemos ver? Ah. Era mi panza, que tiene hambre.', feel: 'shy' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'I think about one stone all day. It is round, and it is purple! Do you have it?', es: 'Pienso en una piedra todo el día. ¡Es redonda y es morada! ¿La tienes?', feel: 'heart' },
        options: [
          { thing: { is: 'rock', color: 'yellow' }, back: { en: 'Hello, yellow stone. You are pretty! But my stone is purple.', es: 'Hola, piedra amarilla. ¡Qué bonita eres! Pero mi piedra es morada.', feel: 'nod' } },
          { thing: { is: 'rock', color: 'purple' }, ok: true, back: { en: 'Oh! Oh! It is so purple! Now I am red…', es: '¡Ay! ¡Ay! ¡Qué morada es! Ahora yo estoy rojo…', feel: 'shy' } },
          { thing: { is: 'grapes', color: 'purple' }, back: { en: 'They are round, and they are purple. But they are grapes! I eat them.', es: 'Son redondas y son moradas. ¡Pero son uvas! Esas me las como.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Tell the mountain what it is! "Big" goes first, and the color goes last.', es: '¡Dile a la montaña qué es! «Big» va primero, y el color va al final.', feel: 'talk' },
        words: ['It', 'is', 'a', 'big', 'round', 'purple', 'stone'], end: '!', es: '¡Es una piedra grande, redonda y morada!',
        back: { en: 'Big, round, purple… Say it again, please. It is like a song!', es: 'Grande, redonda, morada… Dilo otra vez, por favor. ¡Es como una canción!', feel: 'dance' },
      },
      {
        kind: 'say', ask: { en: 'It is a closed stone, so it has a surprise in it. What do you think it is?', es: 'Es una piedra cerrada, así que guarda una sorpresa. ¿Qué crees que haya adentro?', feel: 'think' },
        options: [
          { en: 'A little white star.', es: 'Una estrellita blanca.', ok: true, back: { en: 'A star! Then the stone is its little bed. Good night, star…', es: '¡Una estrella! Entonces la piedra es su camita. Buenas noches, estrella…', feel: 'heart' } },
          { en: 'A long green sock.', es: 'Un calcetín largo y verde.', ok: true, back: { en: 'My green sock! I only have one. Now I know where the other one is!', es: '¡Mi calcetín verde! Solo tengo uno. ¡Ya sé dónde está el otro!', feel: 'laugh' } },
          { en: 'A small sleepy bear.', es: 'Un oso pequeño con sueño.', ok: true, back: { en: 'A bear? Then let\'s be very quiet. It is a small bear, but it is a bear!', es: '¿Un oso? Entonces no hagamos ruido. Es un oso pequeño, ¡pero es un oso!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'I don\'t want to open it today. But it is cold! It wants something long and red.', es: 'Hoy no quiero abrirla. ¡Pero tiene frío! Quiere algo largo y rojo.', feel: 'hug' },
        options: [
          { thing: { is: 'scarf', color: 'red' }, ok: true, back: { en: 'A long red scarf! Now it is a happy stone. I can see it in its face.', es: '¡Una bufanda larga y roja! Ya es una piedra feliz. Se le ve en la cara.', feel: 'cheer' } },
          { thing: { is: 'boots', color: 'red' }, back: { en: 'Two red boots! But where are its feet? Something long, please.', es: '¡Dos botas rojas! Pero ¿dónde tiene los pies? Algo largo, por favor.', feel: 'laugh' } },
          { thing: { is: 'scarf', color: 'blue' }, back: { en: 'It is long, but it is blue. That is the color of ice! Red, please.', es: 'Es larga, pero es azul. ¡Es el color del hielo! Roja, por favor.', feel: 'think' } },
        ],
      },
    ],
    bye: { en: 'What is in it? We don\'t know! Come back, {you}, and we can think about it again.', es: '¿Qué hay adentro? ¡No sabemos! Vuelve, {you}, y lo pensamos otra vez.', feel: 'wave' },
  },
  {
    id: 'pino-3', npc: 'pino', level: 3, title: '¿Qué hace un oso en la tarde?', needs: ['ingles2-nuevo/mensajes/after-school'],
    hello: { en: 'Hello, {you}… I am not sleeping. I am listening with my eyes closed.', es: 'Hola, {you}… No estoy durmiendo. Estoy escuchando con los ojos cerrados.', feel: 'shy' },
    turns: [
      {
        kind: 'say', ask: { en: 'Tell me a story. What do you do after school?', es: 'Cuéntame un cuento. ¿Qué haces después de la escuela?', feel: 'talk' },
        options: [
          { en: 'I play soccer with my friends.', es: 'Juego futbol con mis amigos.', ok: true, back: { en: 'You run, and you kick, and you run… Oh, now I am very tired.', es: 'Corres, y pateas, y corres… Uy, ya me cansé mucho.', feel: 'surprise' } },
          { en: 'I do my homework, and then I play.', es: 'Hago mi tarea y luego juego.', ok: true, back: { en: 'Homework first! That is a good story. My homework is under my bed.', es: '¡Primero la tarea! Es un buen cuento. La mía está debajo de mi cama.', feel: 'nod' } },
          { en: 'I am a chair, and I sit all day.', es: 'Soy una silla y me siento todo el día.', back: { en: 'A chair! Can I sit on you? No, no… Chairs don\'t go to school.', es: '¡Una silla! ¿Me puedo sentar en ti? No, no… Las sillas no van a la escuela.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Look! The squirrels are dancing after school. Let\'s do it, too!', es: '¡Mira! Las ardillas están bailando después de la escuela. ¡Vamos a hacer lo mismo!', feel: 'surprise' },
        options: [
          { act: 'sleep', back: { en: 'Yes… good idea… Oh, no, no! That is what bears do! Do what they do.', es: 'Sí… buena idea… ¡Ay, no, no! ¡Eso hacen los osos! Haz lo que hacen ellas.', feel: 'laugh' } },
          { act: 'dance', ok: true, back: { en: 'We are dancing! One foot is dancing. The other foot is sleeping.', es: '¡Estamos bailando! Un pie baila. El otro pie está durmiendo.', feel: 'dance' } },
          { act: 'think', back: { en: 'Are you thinking? My feet are thinking, too. Look at the squirrels!', es: '¿Estás pensando? Mis pies también piensan. ¡Mira a las ardillas!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'On Tuesdays, the rabbits play basketball. What do they need?', es: 'Los martes, los conejos juegan basquetbol. ¿Qué necesitan?', feel: 'talk' },
        options: [
          { thing: { is: 'basketball' }, ok: true, back: { en: 'They are jumping, and they are very good! Can I sleep in the basket?', es: 'Están saltando, ¡y juegan muy bien! ¿Me puedo dormir en la canasta?', feel: 'cheer' } },
          { thing: { is: 'watermelon' }, back: { en: 'It is big and round, but it is a watermelon! The rabbits are eating it.', es: 'Es grande y redonda, ¡pero es una sandía! Los conejos se la están comiendo.', feel: 'laugh' } },
          { thing: { is: 'soccer_ball' }, back: { en: 'They are kicking it. Now they are playing soccer! That is on Fridays.', es: 'La están pateando. ¡Ya están jugando futbol! Eso es los viernes.', feel: 'think' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Look at the owl. She has a pencil and a notebook. What is she doing?', es: 'Mira a la lechuza. Tiene un lápiz y un cuaderno. ¿Qué está haciendo?', feel: 'think' },
        options: [
          { en: 'She is swimming in the pond.', es: 'Está nadando en el estanque.', back: { en: 'With a notebook? Then the fish are doing the homework!', es: '¿Con un cuaderno? ¡Entonces los peces están haciendo la tarea!', feel: 'laugh' } },
          { en: 'She is playing the guitar.', es: 'Está tocando la guitarra.', back: { en: 'With a pencil? That is a very quiet guitar! Look at her notebook.', es: '¿Con un lápiz? ¡Qué guitarra tan callada! Mira su cuaderno.', feel: 'laugh' } },
          { en: 'She is doing her homework.', es: 'Está haciendo su tarea.', ok: true, back: { en: 'Yes, and it is night! Owls go to school when we go to bed.', es: 'Sí, ¡y es de noche! Las lechuzas van a la escuela cuando nos vamos a dormir.', feel: 'nod' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'And now, {you}… look at me… What am I doing…?', es: 'Y ahora, {you}… mírame… ¿Qué estoy haciendo…?', feel: 'shy' },
        words: ['You', 'are', 'sleeping', 'after', 'school', 'again'], also: [['You', 'are', 'sleeping', 'again', 'after', 'school']], end: '!', es: '¡Otra vez te estás durmiendo después de la escuela!',
        back: { en: 'I am not sleeping! I am doing my homework. It is bear homework!', es: '¡No estoy durmiendo! Estoy haciendo mi tarea. ¡Es tarea de osos!', feel: 'surprise' },
      },
    ],
    bye: { en: 'What a good story! Come back after school, {you}. I am always… here… in bed…', es: '¡Qué buen cuento! Vuelve después de la escuela, {you}. Siempre estoy… aquí… en la cama…', feel: 'wave' },
  },
  {
    id: 'olita-3', npc: 'olita', level: 3, title: 'Todo sale de dos en dos', needs: ['ingles2-nuevo/granja/plurals'],
    hello: { en: 'What a wave, {you}! This water is magic. One goes in, and two come out!', es: '¡Qué ola, {you}! Esta agua es mágica. ¡Entra uno y salen dos!', feel: 'cheer' },
    turns: [
      {
        kind: 'give', ask: { en: 'One goose goes in the water. Splash! What comes out? Show me!', es: 'Un ganso entra al agua. ¡Splash! ¿Qué sale? ¡Enséñame!', feel: 'talk' },
        options: [
          { thing: { is: 'goose' }, back: { en: 'One goose? But this water is magic! One goes in, and two come out.', es: '¿Un ganso? ¡Pero si esta agua es mágica! Entra uno y salen dos.', feel: 'think' } },
          { thing: { is: 'goose', n: 2 }, ok: true, back: { en: 'Two geese! One says, "Hello!" and the other one says, "Hello! Hello!"', es: '¡Dos gansos! Uno dice: «¡Hola!», y el otro dice: «¡Hola! ¡Hola!».', feel: 'cheer' } },
          { thing: { is: 'dog', n: 2 }, back: { en: 'Two dogs? My goose isn\'t a dog! She is very angry now.', es: '¿Dos perros? ¡Mi gansa no es un perro! Ya se enojó mucho.', feel: 'laugh' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Oh no! One sheep is in the magic water. And now? Tell everybody!', es: '¡Ay, no! Una oveja está en el agua mágica. ¿Y ahora? ¡Dile a todo el mundo!', feel: 'surprise' },
        words: ['There', 'are', 'two', 'sheep', 'in', 'the', 'water'], end: '!', es: '¡Hay dos ovejas en el agua!',
        back: { en: 'One sheep, two sheep. The word is the same! Sheep don\'t like long words.', es: 'Una oveja, dos ovejas: ¡en inglés la palabra es igual! A las ovejas no les gustan las palabras largas.', feel: 'laugh' },
      },
      {
        kind: 'do', ask: { en: 'And you? Are you one child or two children? Put both hands up!', es: '¿Y tú? ¿Eres una sola persona o son dos? ¡Arriba las dos manos!', feel: 'think' },
        options: [
          { act: 'lie', back: { en: 'Now I see two feet! Hello, feet! But I want to see your hands. Up!', es: '¡Ahora veo dos pies! ¡Hola, pies! Pero quiero ver tus manos. ¡Arriba!', feel: 'laugh' } },
          { act: 'hide', back: { en: 'I see two hands, but they are on your eyes! Put them up, up, up!', es: 'Veo dos manos, ¡pero están en tus ojos! ¡Ponlas arriba, arriba, arriba!', feel: 'laugh' } },
          { act: 'hands_up', ok: true, back: { en: 'Two hands, two feet… You are only one child. That is good. I only have one towel!', es: 'Dos manos, dos pies… Eres una sola persona. Qué bueno. ¡Solo tengo una toalla!', feel: 'nod' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'One mouse wants one cookie. But now there are two mice! What do I need?', es: 'Un ratón quiere una galleta. ¡Pero ahora hay dos ratones! ¿Qué necesito?', feel: 'talk' },
        options: [
          { thing: { is: 'cookie', n: 2 }, ok: true, back: { en: 'One for you, and one for you. Look at their little teeth!', es: 'Una para ti y una para ti. ¡Mira sus dientitos!', feel: 'heart' } },
          { thing: { is: 'cookie' }, back: { en: 'One cookie for two mice? Now they are both angry! I need one more.', es: '¿Una galleta para dos ratones? ¡Ya se enojaron los dos! Necesito otra.', feel: 'surprise' } },
          { thing: { is: 'cat', n: 2 }, back: { en: 'Two cats? Now the two mice are in my hat! They want cookies.', es: '¿Dos gatos? ¡Ahora los dos ratones están en mi sombrero! Quieren galletas.', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I am dancing, and I am jumping… Splash! I am in the water! What do you see now?', es: 'Estoy bailando, estoy brincando… ¡Splash! ¡Me caí al agua! ¿Qué ves ahora?', feel: 'spin' },
        options: [
          { en: 'I see one puppy.', es: 'Veo una perrita.', back: { en: 'One? Look behind me! There is another Olita, and she is laughing.', es: '¿Una? ¡Mira detrás de mí! Hay otra Olita, y se está riendo.', feel: 'laugh' } },
          { en: 'I see two puppies!', es: '¡Veo dos perritas!', ok: true, back: { en: 'Two puppies! Now I have a sister, and she is me! We can play all day!', es: '¡Dos perritas! ¡Ahora tengo una hermana, y soy yo! ¡Podemos jugar todo el día!', feel: 'cheer' } },
          { en: 'I see two sandwiches.', es: 'Veo dos sándwiches.', back: { en: 'Where? We are hungry! But we are not sandwiches. We have tails!', es: '¿Dónde? ¡Tenemos hambre! Pero no somos sándwiches. ¡Tenemos cola!', feel: 'surprise' } },
        ],
      },
    ],
    bye: { en: 'Goodbye, {you}! Goodbye, {you}! We are two, so we say it two times!', es: '¡Adiós, {you}! ¡Adiós, {you}! ¡Somos dos, así que lo decimos dos veces!', feel: 'wave' },
  },
  {
    id: 'tula-3', npc: 'tula', level: 3, title: 'Ese libro de allá arriba', needs: ['ingles2-nuevo/granja/this-that'],
    hello: { en: 'Hello, {you}… This book is here. That book is up there. And I am short…', es: 'Hola, {you}… Este libro está aquí. Ese libro está allá arriba. Y yo soy bajita…', feel: 'shy' },
    turns: [
      {
        kind: 'build', ask: { en: 'I want the red book. It is up there, far from us. How do we ask for it?', es: 'Quiero el libro rojo. Está allá arriba, lejos de nosotros. ¿Cómo lo pedimos?', feel: 'think' },
        words: ['Can', 'we', 'have', 'that', 'red', 'book,', 'please'], end: '?', es: '¿Nos da ese libro rojo, por favor?',
        back: { en: 'Very good… But the book doesn\'t come. I think it can\'t hear us.', es: 'Muy bien… Pero el libro no viene. Creo que no nos oye.', feel: 'laugh' },
      },
      {
        kind: 'do', ask: { en: 'My legs are very old, but your legs are new. Jump up to that book, please!', es: 'Mis piernas son muy viejas, pero las tuyas son nuevas. ¡Salta hasta ese libro, por favor!', feel: 'talk' },
        options: [
          { act: 'lie', back: { en: 'Oh… Now that book is very, very far from you. Up, my friend. Jump!', es: 'Ay… Ahora ese libro te queda lejísimos. Arriba, arriba. ¡Salta!', feel: 'laugh' } },
          { act: 'jump', ok: true, back: { en: 'What a jump! You have… my lamp. Thank you. But that book is still up there.', es: '¡Qué salto! Ya tienes… mi lámpara. Gracias. Pero ese libro sigue allá arriba.', feel: 'surprise' } },
          { act: 'sleep', back: { en: 'You sleep very well. I do that, too, after lunch. But now, jump!', es: 'Qué bien duermes. Yo también hago eso, después de comer. Pero ahora, ¡salta!', feel: 'nod' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'That book is high, and this turtle is short. What can I stand on?', es: 'Ese libro está alto, y esta tortuga es bajita. ¿En qué me puedo parar?', feel: 'talk' },
        options: [
          { thing: { is: 'ball' }, back: { en: 'A ball? Oh, no, no… I am one hundred years old, and that goes round and round!', es: '¿Una pelota? Ay, no, no… Tengo cien años, ¡y esa da vueltas y vueltas!', feel: 'no' } },
          { thing: { is: 'cake' }, back: { en: 'Stand on a cake? My feet are happy, but I am short again. And sweet.', es: '¿Pararme en un pastel? Mis pies están felices, pero sigo bajita. Y dulce.', feel: 'laugh' } },
          { thing: { is: 'chair' }, ok: true, back: { en: 'Thank you. One foot… two feet… Now I am a tall turtle! It is windy up here.', es: 'Gracias. Un pie… dos pies… ¡Ya soy una tortuga alta! Aquí arriba hace viento.', feel: 'nod' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I have three books in my hands! They aren\'t red, but I like them. What do I say?', es: '¡Tengo tres libros en las manos! No son rojos, pero me gustan. ¿Qué digo?', feel: 'surprise' },
        options: [
          { en: 'These books are here!', es: '¡Estos libros están aquí!', ok: true, back: { en: 'Yes, these books are here with me. And that red book… is up there.', es: 'Sí, estos libros están aquí conmigo. Y ese libro rojo… está allá arriba.', feel: 'surprise' } },
          { en: 'Those books are there!', es: '¡Esos libros están allá!', back: { en: 'There? But they are here, with me! One is touching my nose.', es: '¿Allá? ¡Pero si están aquí, conmigo! Uno me está tocando la nariz.', feel: 'laugh' } },
          { en: 'This book is here!', es: '¡Este libro está aquí!', back: { en: 'Only one? Count again, my friend. My arms say three!', es: '¿Solo uno? Cuenta otra vez, por favor. ¡Mis brazos dicen que son tres!', feel: 'think' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'That red book is very high. Who can fly up there and bring it to me?', es: 'Ese libro rojo está altísimo. ¿Quién puede volar hasta allá y traérmelo?', feel: 'think' },
        options: [
          { thing: { is: 'snail' }, back: { en: 'A snail? It is slow, like me. We can have that book next winter!', es: '¿Un caracol? Es lento, como yo. ¡Tendremos ese libro el próximo invierno!', feel: 'laugh' } },
          { thing: { is: 'bird' }, ok: true, back: { en: 'Thank you, little bird! Now it is this book. It says, "How to Be Tall."', es: '¡Gracias, pajarito! Ahora ya es este libro. Dice: «Cómo crecer mucho».', feel: 'heart' } },
          { thing: { is: 'dog' }, back: { en: 'This dog is very good, but it can\'t fly. And it is eating my shoe.', es: 'Este perro es muy bueno, pero no puede volar. Y se está comiendo mi zapato.', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'These are my books, and this is my best friend: you, {you}. Come back… slowly.', es: 'Estos son mis libros, y esta es mi mejor amistad: la tuya, {you}. Vuelve… despacito.', feel: 'wave' },
  },
  {
    id: 'estela-3', npc: 'estela', level: 3, title: '¿Eso es una estrella?', needs: ['ingles2-nuevo/granja/be-again'],
    hello: { en: 'Ninety-nine, one hundred… Hello, {you}! I count the stars. But are they all stars?', es: 'Noventa y nueve, cien… ¡Hola, {you}! Cuento las estrellas. Pero ¿todas son estrellas?', feel: 'think' },
    turns: [
      {
        kind: 'say', ask: { en: 'That little yellow light is flying from flower to flower. Is it a star?', es: 'Esa lucecita amarilla va volando de flor en flor. ¿Es una estrella?', feel: 'surprise' },
        options: [
          { en: 'Yes, it is. It is a star.', es: 'Sí. Es una estrella.', back: { en: 'Is it? But stars don\'t like flowers! Look, it is making honey.', es: '¿De veras? ¡Pero a las estrellas no les gustan las flores! Mira, está haciendo miel.', feel: 'think' } },
          { en: 'No, it isn\'t. It is my lunch.', es: 'No. Es mi almuerzo.', back: { en: 'Is your lunch flying? Run, {you}! Oh, no. It is making honey!', es: '¿Tu almuerzo va volando? ¡Corre, {you}! Ah, no. ¡Está haciendo miel!', feel: 'laugh' } },
          { en: 'No, it isn\'t. It is a bee!', es: 'No. ¡Es una abeja!', ok: true, back: { en: 'A bee! Hello, bee! Are you a star when you are asleep? No? OK.', es: '¡Una abeja! ¡Hola, abeja! ¿Eres estrella cuando duermes? ¿No? Bueno.', feel: 'wave' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'And those? They are big, white, and soft. Ask me a question about them!', es: '¿Y esas? Son grandes, blancas y suavecitas. ¡Hazme una pregunta!', feel: 'think' },
        words: ['Are', 'they', 'clouds', 'or', 'sheep'], also: [['Are', 'they', 'sheep', 'or', 'clouds']], end: '?', es: '¿Son nubes u ovejas?',
        back: { en: 'They aren\'t clouds. They are my grandma and my grandpa! Hello!', es: 'No son nubes. ¡Son mi abuelita y mi abuelito! ¡Hola!', feel: 'laugh' },
      },
      {
        kind: 'give', ask: { en: 'This star isn\'t in the sky. It lives in the sea! Do you have it?', es: 'Esta estrella no está en el cielo. ¡Vive en el mar! ¿La tienes?', feel: 'talk' },
        options: [
          { thing: { is: 'starfish' }, ok: true, back: { en: 'Yes, it is! A star from the sea! Now I have one hundred and one!', es: '¡Sí, esa es! ¡Una estrella de mar! ¡Ya tengo ciento una!', feel: 'cheer' } },
          { thing: { is: 'star' }, back: { en: 'It is a star, but is it from the sea? No, it isn\'t. It can\'t swim!', es: 'Es una estrella, pero ¿es del mar? No. ¡No sabe nadar!', feel: 'no' } },
          { thing: { is: 'fish' }, back: { en: 'It is from the sea, but is it a star? No, it isn\'t. It is a fish!', es: 'Es del mar, pero ¿es una estrella? No. ¡Es un pez!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'And you, {you}? Are you a star? Show me! Open your arms and your legs!', es: '¿Y tú, {you}? ¿Eres una estrella? ¡Enséñame! ¡Abre los brazos y las piernas!', feel: 'surprise' },
        options: [
          { act: 'hug', back: { en: 'Your arms are closed. You are a very small star! Open them!', es: 'Tienes los brazos cerrados. ¡Qué estrella tan chiquita! ¡Ábrelos!', feel: 'laugh' } },
          { act: 'star', ok: true, back: { en: 'Yes, you are! You are number one hundred and two!', es: '¡Sí eres! ¡Eres la número ciento dos!', feel: 'spin' } },
          { act: 'sleep', back: { en: 'Are you asleep? Stars aren\'t asleep at night. They are at work!', es: '¿Te dormiste? Las estrellas no duermen de noche. ¡Están trabajando!', feel: 'no' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Look up! It is big, white, and round, and it isn\'t a star. What is it?', es: '¡Mira arriba! Es grande, blanca y redonda, y no es una estrella. ¿Qué es?', feel: 'think' },
        options: [
          { en: 'It is a big egg.', es: 'Es un huevo grandote.', back: { en: 'An egg? Then where is the hen? Is she behind the mountain?', es: '¿Un huevo? ¿Y dónde está la gallina? ¿Está detrás de la montaña?', feel: 'surprise' } },
          { en: 'It is the moon!', es: '¡Es la luna!', ok: true, back: { en: 'Yes, it is! Hello, moon! Are you cold? Are you happy? It isn\'t listening.', es: '¡Sí, es ella! ¡Hola, luna! ¿Tienes frío? ¿Estás feliz? No me hace caso.', feel: 'wave' } },
          { en: 'They are my socks.', es: 'Son mis calcetines.', back: { en: 'Are your socks in the sky? Ha ha! But look, there is only one.', es: '¿Tus calcetines están en el cielo? ¡Ja, ja! Pero mira, solo hay una.', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Are we tired? Yes, we are! Are we friends? Yes, we are! Good night, {you}!', es: '¿Tenemos sueño? ¡Sí! ¿Nos queremos mucho? ¡Sí! ¡Buenas noches, {you}!', feel: 'heart' },
  },
  {
    id: 'mora-3', npc: 'mora', level: 3, title: 'El misterio de la olla', needs: ['ingles2-nuevo/mejor-dia/past'],
    hello: { en: 'Come in, {you}! Yesterday I made my best potion, and then I saw something!', es: '¡Pasa, {you}! Ayer hice mi mejor poción, ¡y luego vi algo!', feel: 'surprise' },
    turns: [
      {
        kind: 'give', ask: { en: 'There was an animal in my pot! It was small and green, and it was singing. What was it?', es: '¡Había un animal en mi olla! Era pequeño y verde, y estaba cantando. ¿Qué era?', feel: 'talk' },
        options: [
          { thing: { is: 'cow' }, back: { en: 'A cow in my little pot? No! It was small, and it was green.', es: '¿Una vaca en mi ollita? ¡No! Era pequeño, y era verde.', feel: 'laugh' } },
          { thing: { is: 'pig' }, back: { en: 'A pig is pink! This animal was green. And it had very long legs.', es: '¡Un cerdito es rosa! Este animal era verde. Y tenía las patas muy largas.', feel: 'no' } },
          { thing: { is: 'frog' }, ok: true, back: { en: 'Yes, a frog! It said, "Good evening." My potion was its bathtub!', es: '¡Sí, una rana! Dijo: «Buenas noches». ¡Mi poción era su tina!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'But who brought it here? Where were you yesterday, {you}?', es: 'Pero ¿quién la trajo? ¿Dónde estabas ayer, {you}?', feel: 'think' },
        options: [
          { en: 'I was in the pot, too.', es: 'Yo también estaba en la olla.', back: { en: 'With the frog? But I only saw one towel! No, no. Where were you?', es: '¿Con la rana? ¡Pero si solo vi una toalla! No, no. ¿Dónde estabas?', feel: 'laugh' } },
          { en: 'I was at school all day.', es: 'Estuve todo el día en la escuela.', ok: true, back: { en: 'At school! Then it wasn\'t you. And I was here, so it was… Who was it?', es: '¡En la escuela! Entonces no fuiste tú. Y yo estaba aquí, así que fue… ¿Quién fue?', feel: 'nod' } },
          { en: 'Tomorrow I go to the beach.', es: 'Mañana voy a la playa.', back: { en: 'That is tomorrow! The frog was here yesterday. Where were you?', es: '¡Eso es mañana! La rana estuvo aquí ayer. ¿Dónde estabas?', feel: 'think' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'The owl was at my window last night, and she saw it! What does she say?', es: '¡La lechuza estaba anoche en mi ventana, y lo vio! ¿Qué dice?', feel: 'surprise' },
        words: ['I', 'saw', 'a', 'frog,', 'and', 'it', 'flew'], end: '!', es: '¡Vi una rana, y volaba!',
        back: { en: 'It flew? Frogs can\'t fly! Who made a potion for flying? Oh… I made it.', es: '¿Volaba? ¡Las ranas no vuelan! ¿Quién hizo una poción para volar? Ah… Yo la hice.', feel: 'shy' },
      },
      {
        kind: 'do', ask: { en: 'So the frog had my potion, and then it flew! Show me how!', es: 'Entonces la rana tomó mi poción, ¡y luego voló! ¡Enséñame cómo!', feel: 'talk' },
        options: [
          { act: 'fly', ok: true, back: { en: 'Like that, with its arms open! And my cookies flew, too!', es: '¡Así, con los brazos abiertos! ¡Y mis galletas también volaron!', feel: 'spin' } },
          { act: 'sleep', back: { en: 'It wasn\'t asleep! It was over my head! Did you have a potion, too?', es: '¡No estaba dormida! ¡Estaba arriba de mi cabeza! ¿Tú también tomaste poción?', feel: 'laugh' } },
          { act: 'jump', back: { en: 'Frogs jump every day. But yesterday was a magic day! Arms open!', es: 'Las ranas brincan todos los días. ¡Pero ayer fue un día mágico! ¡Abre los brazos!', feel: 'think' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Then it went home with something of mine! I had it on my head yesterday. Can you find it?', es: '¡Luego se fue a su casa con algo mío! Ayer lo traía en la cabeza. ¿Lo encuentras?', feel: 'sad' },
        options: [
          { thing: { is: 'boots' }, back: { en: 'I had those on my feet! I ran and ran, but the frog was very fast.', es: '¡Esas las traía en los pies! Corrí y corrí, pero la rana era muy rápida.', feel: 'laugh' } },
          { thing: { is: 'hat', color: 'purple' }, ok: true, back: { en: 'You found my hat! Oh, look what is in it… The frog! It is asleep.', es: '¡Encontraste mi sombrero! Ay, mira lo que hay adentro… ¡La rana! Está dormida.', feel: 'heart' } },
          { thing: { is: 'cupcake' }, back: { en: 'A cupcake on my head? Yesterday I had one, but I ate it!', es: '¿Un panquecito en la cabeza? Ayer tenía uno, ¡pero me lo comí!', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'I found my hat, I found a frog, and we had a great day! Goodbye, {you}!', es: 'Encontré mi sombrero, encontré una rana, ¡y qué buen día pasamos! ¡Adiós, {you}!', feel: 'wave' },
  },
  {
    id: 'tito-3', npc: 'tito', level: 3, title: 'Tengo de todo… menos eso', needs: ['ingles2-nuevo/mejor-dia/some-any'],
    hello: { en: 'Come in, {you}! I have some of everything! There isn\'t any store like this one!', es: '¡Pasa, {you}! ¡Tengo un poco de todo! ¡No hay ninguna tienda como esta!', feel: 'wave' },
    turns: [
      {
        kind: 'build', ask: { en: 'Are you hungry? Do you like bananas? Then ask me for some!', es: '¿Tienes hambre? ¿Te gustan los plátanos? ¡Pues pídeme unos!', feel: 'talk' },
        words: ['Do', 'you', 'have', 'any', 'bananas', 'today'], end: '?', es: '¿Hoy tiene plátanos?',
        back: { en: 'Bananas! No, I don\'t have any. But I have some shoes. They are yellow!', es: '¡Plátanos! No, no tengo. Pero tengo unos zapatos. ¡Son amarillos!', feel: 'laugh' },
      },
      {
        kind: 'say', ask: { en: 'Look, I have a lot of shoes! But they are for mice, so they are very small. What do you say?', es: '¡Mira, tengo muchos zapatos! Pero son para ratones, así que son chiquitos. ¿Qué dices?', feel: 'shy' },
        options: [
          { en: 'Do you have any big shoes?', es: '¿Tiene zapatos grandes?', ok: true, back: { en: 'Big shoes? No, there aren\'t any. But look! I found some bananas!', es: '¿Zapatos grandes? No, no hay. ¡Pero mira! ¡Encontré unos plátanos!', feel: 'surprise' } },
          { en: 'Do you have any small shoes?', es: '¿Tiene zapatos pequeños?', back: { en: 'Small shoes? I have a lot of small shoes! But you don\'t have mouse feet.', es: '¿Pequeños? ¡Tengo muchísimos! Pero tú no tienes pies de ratón.', feel: 'laugh' } },
          { en: 'I don\'t have any feet.', es: 'No tengo pies.', back: { en: 'You don\'t have any feet? Then who walked into my store? Look down!', es: '¿No tienes pies? ¿Entonces quién entró caminando a mi tienda? ¡Mira abajo!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Are you tired? There aren\'t any chairs, but there are some boxes. Sit down, please!', es: '¿Quieres descansar? No hay sillas, pero hay unas cajas. ¡Toma asiento, por favor!', feel: 'talk' },
        options: [
          { act: 'sleep', back: { en: 'There aren\'t any beds here, my friend! But you can sit on this box.', es: '¡Aquí no hay camas! Pero te puedes sentar en esta caja.', feel: 'laugh' } },
          { act: 'jump', back: { en: 'You aren\'t tired! But now there are some hats on the floor. Please, sit!', es: '¡Cuánta energía! Pero ahora hay sombreros en el piso. ¡Siéntate, por favor!', feel: 'surprise' } },
          { act: 'sit', ok: true, back: { en: 'Good! Oh, no… There were some eggs in that box. Now there aren\'t any!', es: '¡Bien! Ay, no… Había unos huevos en esa caja. ¡Ahora ya no hay!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'Let\'s make pancakes! The eggs are ready, but there isn\'t any milk. Can you bring me some?', es: '¡A hacer hot cakes! Los huevos ya están listos, pero no hay leche. ¿Me traes un poco?', feel: 'think' },
        options: [
          { thing: { is: 'eggs' }, back: { en: 'Don\'t sit on them, please! We have some eggs, but we don\'t have any milk.', es: '¡No te sientes en ellos, por favor! Huevos sí tenemos, pero no hay nada de leche.', feel: 'laugh' } },
          { thing: { is: 'milk' }, ok: true, back: { en: 'Some milk! Thank you! Now there are pancakes, but there aren\'t any plates.', es: '¡Leche! ¡Gracias! Ahora hay hot cakes, pero no hay platos.', feel: 'cheer' } },
          { thing: { is: 'cow' }, back: { en: 'That is a lot of cow! And she is eating my hats. I only need some milk!', es: '¡Eso es mucha vaca! Y se está comiendo mis sombreros. ¡Solo necesito un poco de leche!', feel: 'surprise' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'No plates, no chairs, no big shoes! Is there anything good in this store?', es: '¡Ni platos, ni sillas, ni zapatos grandes! ¿Hay algo bueno en esta tienda?', feel: 'sad' },
        options: [
          { en: 'Yes, there is a lot of soup.', es: 'Sí, hay mucha sopa.', back: { en: 'Soup? Where? I don\'t see any soup! And now I want some!', es: '¿Sopa? ¿Dónde? ¡No veo nada de sopa! ¡Y ya se me antojó!', feel: 'surprise' } },
          { en: 'Yes, there is a good friend!', es: '¡Sí, hay un buen amigo!', ok: true, back: { en: 'Me? Oh, {you}… There is some water in my eyes. I don\'t know why.', es: '¿Yo? Ay, {you}… Tengo un poco de agua en los ojos. No sé por qué.', feel: 'heart' } },
          { en: 'No, there aren\'t any dolphins.', es: 'No, no hay delfines.', back: { en: 'That is true! Dolphins never buy shoes. But is there anything good?', es: '¡Es verdad! Los delfines nunca compran zapatos. Pero ¿hay algo bueno?', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Come back tomorrow, {you}! Tomorrow there is some bread. Today there are some hugs!', es: '¡Vuelve mañana, {you}! Mañana hay pan. ¡Hoy hay abrazos!', feel: 'hug' },
  },
  {
    id: 'luna-3', npc: 'luna', level: 3, title: '¿Cuál no va?', needs: ['ingles2-nuevo/mejor-dia/odd-one'],
    hello: { en: 'Hello, {you}! My robot puts things together, and one is always different. Look!', es: '¡Hola, {you}! Mi robot junta las cosas, y siempre hay una diferente. ¡Mira!', feel: 'wave' },
    turns: [
      {
        kind: 'give', ask: { en: 'My robot put three animals in the bathtub! One can\'t live in water. Give it to me!', es: '¡Mi robot metió tres animales en la tina! Uno no puede vivir en el agua. ¡Dámelo!', feel: 'surprise' },
        options: [
          { thing: { is: 'fish' }, back: { en: 'This one is very happy in the water. It is singing! Put it back, please.', es: 'Este está muy feliz en el agua. ¡Está cantando! Regrésalo, por favor.', feel: 'laugh' } },
          { thing: { is: 'cat' }, ok: true, back: { en: 'The cat! Thank you! It was clean, but it was very, very angry.', es: '¡El gato! ¡Gracias! Ya estaba limpio, pero muy, muy enojado.', feel: 'cheer' } },
          { thing: { is: 'dolphin' }, back: { en: 'Fun fact! A dolphin isn\'t a fish, but it lives in the water. Put it back!', es: '¡Dato curioso! El delfín no es un pez, pero vive en el agua. ¡Regrésalo!', feel: 'nod' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'Now my robot has milk, juice, water, and soup. Which one does not belong?', es: 'Ahora mi robot tiene leche, jugo, agua y sopa. ¿Cuál no va?', feel: 'think' },
        options: [
          { en: 'The soup! You eat it with a spoon.', es: '¡La sopa! Se come con cuchara.', ok: true, back: { en: 'Very good! But my robot drinks its soup, and then it makes noises.', es: '¡Muy bien! Pero mi robot se bebe la sopa, y luego hace ruidos.', feel: 'laugh' } },
          { en: 'The juice! It can fly.', es: '¡El jugo! Puede volar.', back: { en: 'Does your juice fly? Then close the window, and think again!', es: '¿Tu jugo vuela? ¡Entonces cierra la ventana y piénsalo otra vez!', feel: 'surprise' } },
          { en: 'The water! It has no color.', es: '¡El agua! No tiene color.', ok: true, back: { en: 'Oh! That is true, too! There can be two good answers. I love it!', es: '¡Oh! ¡Eso también es cierto! Puede haber dos buenas respuestas. ¡Me encanta!', feel: 'spin' } },
        ],
      },
      {
        kind: 'do', ask: { en: 'Run, jump, climb, sleep. One does not belong. Don\'t tell me. Show me!', es: 'Correr, saltar, trepar, dormir. Una no va. No me digas. ¡Enséñame!', feel: 'talk' },
        options: [
          { act: 'jump', back: { en: 'You jump, you run, you climb… Your legs are moving a lot! And the other one?', es: 'Saltas, corres, trepas… ¡Cómo se mueven tus piernas! ¿Y la otra?', feel: 'think' } },
          { act: 'dance', back: { en: 'What a dance! But it isn\'t one of my four words. Look again.', es: '¡Qué baile! Pero no es una de mis cuatro palabras. Mira otra vez.', feel: 'dance' } },
          { act: 'sleep', ok: true, back: { en: 'Yes! Your legs don\'t move when you sleep. Fun fact: horses can sleep standing up!', es: '¡Sí! Tus piernas no se mueven cuando duermes. Dato curioso: ¡los caballos pueden dormir de pie!', feel: 'cheer' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'A cow, a pig, a hen, and my robot. Which one is different? Tell me why!', es: 'Una vaca, un cerdito, una gallina y mi robot. ¿Cuál es diferente? ¡Dime por qué!', feel: 'think' },
        words: ['Your', 'robot', 'is', 'not', 'an', 'animal'], end: '.', es: 'Tu robot no es un animal.',
        back: { en: 'That is right! But be very quiet, please. My robot thinks it is a puppy.', es: '¡Correcto! Pero en voz bajita, por favor. Mi robot cree que es un perrito.', feel: 'shy' },
      },
      {
        kind: 'give', ask: { en: 'The last one! An apple, a ball, a banana. Which one does not belong? And why?', es: '¡La última! Una manzana, una pelota, un plátano. ¿Cuál no va? ¿Y por qué?', feel: 'talk' },
        options: [
          { thing: { is: 'ball', color: 'red' }, ok: true, back: { en: 'The ball! We can\'t eat it. My robot ate one, and now it jumps!', es: '¡La pelota! No se come. Mi robot se comió una, ¡y ahora rebota!', feel: 'laugh' } },
          { thing: { is: 'apple', color: 'red' }, back: { en: 'It is round, like the ball. It is sweet, like the banana. It goes with both!', es: 'Es redonda, como la pelota. Es dulce, como el plátano. ¡Va con los dos!', feel: 'think' } },
          { thing: { is: 'banana' }, ok: true, back: { en: 'The banana! It isn\'t round, and it isn\'t red. You have very good eyes!', es: '¡El plátano! No es redondo ni es rojo. ¡Qué buen ojo tienes!', feel: 'cheer' } },
        ],
      },
    ],
    bye: { en: 'A doctor, a robot, and {you}. Which one does not belong? We all belong! Goodbye!', es: 'Una doctora, un robot y {you}. ¿Cuál no va? ¡Todos vamos juntos! ¡Adiós!', feel: 'heart' },
  },
  {
    id: 'brisa-3', npc: 'brisa', level: 3, title: 'El mapa del capitán', needs: ['ingles2-nuevo/mejor-dia/map'],
    hello: { en: 'The wind is good today, {you}! I have a balloon, a friend, and a very old map. Let\'s go!', es: '¡Viento a favor, {you}! Tengo un globo, buena compañía y un mapa muy viejo. ¡Vámonos!', feel: 'cheer' },
    turns: [
      {
        kind: 'do', ask: { en: 'First, wave goodbye to the people down there. We are going up!', es: 'Primero, dile adiós con la mano a la gente de abajo. ¡Vamos para arriba!', feel: 'wave' },
        options: [
          { act: 'jump', back: { en: 'Don\'t jump in the balloon! My hot chocolate is in my hat now. Wave to them!', es: '¡No brinques en el globo! Ya traigo el chocolate en el sombrero. ¡Salúdalos!', feel: 'surprise' } },
          { act: 'wave', ok: true, back: { en: 'They are waving, too! Oh, no. They are saying, "You forgot your lunch!"', es: '¡También nos saludan! Ah, no. Están diciendo: «¡Olvidaron su comida!».', feel: 'laugh' } },
          { act: 'lie', back: { en: 'You are very quiet down there! They can\'t see you. Get up and wave!', es: '¡Qué quietud allá abajo! No te ven. ¡Levántate y salúdalos!', feel: 'laugh' } },
        ],
      },
      {
        kind: 'give', ask: { en: 'No lunch? Look, the bakery is on the left! Which way do I go?', es: '¿Sin comida? ¡Mira, la panadería está a la izquierda! ¿Para dónde voy?', feel: 'think' },
        options: [
          { thing: { is: 'left' }, ok: true, back: { en: 'I turn left… Bread! It is still hot! You are good with maps.', es: 'Doy vuelta a la izquierda… ¡Pan! ¡Y todavía calientito! Qué bien lees los mapas.', feel: 'cheer' } },
          { thing: { is: 'right' }, back: { en: 'I turn right… and here is the toy store! We can\'t eat a doll.', es: 'Doy vuelta a la derecha… ¡y aquí está la juguetería! No nos podemos comer una muñeca.', feel: 'no' } },
          { thing: { is: 'straight' }, back: { en: 'I go straight… and straight… Goodbye, bread! It was on the left!', es: 'Sigo derecho… y derecho… ¡Adiós, pan! ¡Estaba a la izquierda!', feel: 'sad' } },
        ],
      },
      {
        kind: 'say', ask: { en: 'I see the school, then the library, then the hospital. Where is the library?', es: 'Veo la escuela, luego la biblioteca, luego el hospital. ¿Dónde está la biblioteca?', feel: 'talk' },
        options: [
          { en: 'It is behind the moon.', es: 'Está detrás de la luna.', back: { en: 'Behind the moon? That is very far, and we only have a little bread!', es: '¿Detrás de la luna? ¡Eso está muy lejos, y solo traemos un poquito de pan!', feel: 'surprise' } },
          { en: 'It is under the school.', es: 'Está debajo de la escuela.', back: { en: 'Under the school? Then Tula reads with a lamp! Look at the map again.', es: '¿Debajo de la escuela? ¡Entonces Tula lee con lámpara! Mira otra vez el mapa.', feel: 'laugh' } },
          { en: 'It is between the school and the hospital.', es: 'Está entre la escuela y el hospital.', ok: true, back: { en: 'Between them! There it is! Hello, Tula! Oh, she says, "Be quiet, please."', es: '¡Entre las dos! ¡Ahí está! ¡Hola, Tula! Ah, dice: «Silencio, por favor».', feel: 'wave' } },
        ],
      },
      {
        kind: 'build', ask: { en: 'Now you are the captain! My house is on the right, after the library. Tell me the way!', es: '¡Ahora tú llevas el mando! Mi casa está a la derecha, después de la biblioteca. ¡Dime por dónde!', feel: 'nod' },
        words: ['Go', 'straight,', 'and', 'then', 'turn', 'right'], end: '.', es: 'Siga derecho y luego dé vuelta a la derecha.',
        back: { en: 'Straight… then right… and down! Splash! This isn\'t my house. This is a lake!', es: 'Derecho… luego a la derecha… ¡y para abajo! ¡Splash! Esta no es mi casa. ¡Es un lago!', feel: 'surprise' },
      },
      {
        kind: 'give', ask: { en: 'We are in the water, and my house is across the lake! What do we need?', es: 'Estamos en el agua, ¡y mi casa está del otro lado del lago! ¿Qué necesitamos?', feel: 'think' },
        options: [
          { thing: { is: 'car' }, back: { en: 'I turn left, I turn right… and we go down! A car can\'t swim!', es: 'Vuelta a la izquierda, vuelta a la derecha… ¡y nos hundimos! ¡Un coche no nada!', feel: 'laugh' } },
          { thing: { is: 'boat' }, ok: true, back: { en: 'A boat! Go straight, stop, and… home! But look at my map. Oh…', es: '¡Un barco! Todo derecho, alto y… ¡en casa! Pero mira mi mapa. Ay…', feel: 'cheer' } },
          { thing: { is: 'bed' }, back: { en: 'A bed? Good night, fish! No, no. I want to sleep at home.', es: '¿Una cama? ¡Buenas noches, peces! No, no. Quiero dormir en mi casa.', feel: 'laugh' } },
        ],
      },
    ],
    bye: { en: 'Ha ha! My map was upside down all day! See you, {you}! Happy flying!', es: '¡Ja, ja! ¡Tuve el mapa de cabeza todo el día! ¡Nos vemos, {you}! ¡Viento a favor!', feel: 'laugh' },
  },
];
