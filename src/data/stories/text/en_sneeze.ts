import type { StoryBody } from '../types';
import { it, on } from '../stage';

/** Level 2: orders (Open…, Don't…), lists with commas and names with a capital. Every sneeze makes a longer list: three things, four, five… and then the machine's own. */
export const en_sneeze: StoryBody = {
  id: 'en_sneeze',
  // (it rains: no sunglasses today, and her nose is what this is about)
  cast: { olita2: { friend: 'olita', wear: {} } },
  pages: [
    {
      text: 'It is a long, [rainy|lluvioso] Monday. Olita is bored. "Don\'t be sad, Olita," says Castor. "Come in and look at my new machine!"',
      es: 'Es un lunes largo y lluvioso. Olita está aburrida. —No estés triste, Olita —dice Castor—. ¡Pasa a ver mi máquina nueva!',
      scene: { set: 'meadow', fx: 'rain', cast: [on('olita2', -0.62, 0.4, { does: 'sad', size: 1.15 }), on('castor', 0.2, 0.25, { does: 'wave' })], props: [it('workshop', 0.25, -0.6, { size: 0.9 }), it('cloud', -0.6, -0.75, { y: 1.75, size: 1.1, color: '#A9B6D3' }), it('cloud', 0.5, -0.9, { y: 2, size: 1, color: '#BAC5DE' })] },
    },
    {
      text: 'Castor reads the [rules|reglas]. "Turn the wheel. Open your hands. Say thank you. And don\'t sneeze near the [machine|máquina]!"',
      es: 'Castor lee las reglas. —Gira la rueda. Abre las manos. Da las gracias. ¡Y no estornudes cerca de la máquina!',
      scene: { set: 'rainy_room', cast: [on('castor', -0.6, 0.25, { size: 1.15, does: 'talk' })], props: [it('machine', 0.36, -0.35, { size: 1.35 }), it('note', -0.08, 0.6, { size: 1.15, with: { by: 'rules' } })] },
    },
    {
      text: 'Olita turns the wheel. Brrr… pop! She opens her hands. Out comes a [cookie|galleta]! "Thank you, [machine|máquina]!"',
      es: 'Olita gira la rueda. Brrr… ¡pop! Abre las manos. ¡Sale una galleta! —¡Gracias, máquina!',
      scene: { set: 'rainy_room', fx: 'sparkles', cast: [on('olita2', 0.68, 0.3, { does: 'cheer', size: 1.1 })], props: [it('machine', -0.32, -0.3, { size: 1.35, with: { on: true } }), it('cookie', 0.24, 0.35, { y: 0.35, size: 1 })] },
    },
    {
      text: 'But Olita\'s nose begins to [itch|picar]. "Ah… ah…" "Don\'t sneeze, Olita!" says Castor. "Hold your nose! Think of a [fish|pez]!"',
      es: 'Pero a Olita le empieza a picar la nariz. —Ah… ah… —¡No estornudes, Olita! —dice Castor—. ¡Tápate la nariz! ¡Piensa en un pez!',
      scene: { set: 'rainy_room', cast: [on('olita2', -0.3, 0.45, { size: 1.4, does: 'think' }), on('castor', 0.6, 0, { does: 'surprise', look: 'left' })], props: [it('cloud', -0.35, -0.5, { y: 1.55, size: 1.1 }), it('fish', -0.35, -0.2, { y: 1.72, size: 1.1 })] },
    },
    {
      text: '"AH-CHOO!" The machine shakes. Out come a donut, a [boot|bota], and a [duck|pato].',
      es: '—¡AAACHÚ! La máquina tiembla. Salen una dona, una bota y un pato.',
      scene: { set: 'rainy_room', cast: [on('olita2', -0.7, 0.35, { does: 'surprise', size: 1.05 })], props: [it('machine', -0.12, -0.35, { size: 1.3, with: { on: true, shake: true } }), it('donut', 0.4, 0.2, { y: 1.45, size: 0.8, turn: -15 }), it('boot', 0.74, 0.1, { y: 0.85, turn: 30 }), it('duck', 0.42, 0.55, { size: 1.15 })] },
    },
    {
      text: '"Don\'t move!" says Castor. AH-CHOO! Out come a pizza, a [cow|vaca], a [bathtub|tina], and Doctor Luna. "Where is my soap?" she asks.',
      es: '—¡No te muevas! —dice Castor. —¡AAACHÚ! Salen una pizza, una vaca, una tina y la Doctora Luna. —¿Dónde está mi jabón? —pregunta ella.',
      scene: { set: 'rainy_room', fx: 'bubbles', cast: [on('luna', 0.4, 0.25, { y: 0.3, does: 'talk', size: 1.05 })], props: [it('bathtub', 0.4, 0.32, { size: 1.3 }), it('cow', -0.62, 0.1, { turn: 25 }), it('pizza', -0.18, 0.75, { size: 0.9 }), it('machine', -0.1, -0.8, { size: 1.1, with: { on: true, shake: true } })] },
    },
    {
      text: '"Hold your nose!" says Castor. AH-CHOO! Out come a robot, a cake, a teddy, a [bed|cama], and Pino. Shhh! Don\'t wake Pino!',
      es: '—¡Tápate la nariz! —dice Castor. —¡AAACHÚ! Salen un robot, un pastel, un osito, una cama y Pino. ¡Shhh! ¡No despierten a Pino!',
      scene: { set: 'rainy_room', fx: 'zzz', cast: [on('pino', 0.2, -0.05, { y: 0.5, does: 'sleep' })], props: [it('bed', 0.2, 0, { size: 1.15 }), it('robot', -0.62, 0.15, { size: 1.1, turn: 20 }), it('cake', -0.32, 0.7), it('teddy', 0.74, 0.55, { size: 1.1, turn: -15 })] },
    },
    {
      text: 'Now the [machine|máquina] shakes. Its pipe goes up and up. "Ah… ah…" says the machine. Oh, no! "Don\'t sneeze, machine!"',
      es: 'Ahora tiembla la máquina. Su tubo sube y sube. —Ah… ah… —dice la máquina. ¡Ay, no! —¡No estornudes, máquina!',
      scene: { set: 'rainy_room', cast: [on('olita2', -0.7, 0.55, { does: 'surprise', look: 'right' }), on('castor', 0.72, 0.55, { does: 'surprise', look: 'left' })], props: [it('machine', 0, -0.35, { size: 1.7, with: { on: true, shake: true, sneeze: true } }), it('duck', -0.2, 0.85, { turn: 150 })] },
    },
    {
      text: '"AAAH-CHOOO!" Up go the cow, the [bed|cama], the [bathtub|tina], and Olita. Up go the clouds, too! And the rain stops.',
      es: '—¡AAAAACHÚUU! Salen volando la vaca, la cama, la tina y Olita. ¡También vuelan las nubes! Y deja de llover.',
      scene: { set: 'meadow', fx: 'sparkles', cast: [on('olita2', 0, 0.1, { y: 1.7, does: 'cheer', size: 0.95, tilt: -8 }), on('luna', -0.63, -0.2, { y: 1.66, size: 0.8, does: 'cheer', tilt: -14 }), on('pino', 0.63, -0.25, { y: 1.73, size: 0.8, does: 'sleep', tilt: 13 })], props: [it('workshop', 0.05, -0.75, { size: 0.6 }), it('bathtub', -0.6, -0.14, { y: 1.42, size: 0.95, tilt: -14 }), it('bed', 0.6, -0.2, { y: 1.35, size: 0.9, turn: -12, tilt: 13 }), it('cow', -0.62, 0.5, { y: 0.5, size: 0.95, turn: 25, tilt: 16 }), it('cloud', 0.27, -0.9, { y: 2, size: 0.9, color: '#A9B6D3' })] },
    },
    {
      text: 'It is sunny now, and nobody is bored. A [butterfly|mariposa] sits on the cow\'s nose. "Moo… moo…" "Don\'t sneeze, [cow|vaca]!" "MOO-CHOO!"',
      es: 'Ya salió el sol y nadie está aburrido. Una mariposa se para en la nariz de la vaca. —Mu… mu… —¡No estornudes, vaca! —¡MUUU-CHÚ!',
      scene: { set: 'meadow', cast: [on('olita2', -0.62, 0.45, { does: 'surprise', look: 'right' }), on('castor', 0.74, 0.5, { does: 'surprise', look: 'left' })], props: [it('cow', 0.1, -0.2, { size: 1.6 }), it('butterfly', 0.1, 0.98, { y: 1.12, size: 1.3, color: '#FFB03A' }), it('rainbow', -0.35, -0.9, { size: 1.8 }), it('sun', 0.62, -0.85, { y: 1.75 })] },
    },
  ],
  quiz: [
    { ask: 'What is Castor\'s last rule?', es: '¿Cuál es la última regla de Castor?', right: 'Don\'t sneeze near the machine', wrong: ['Don\'t eat near the machine', 'Don\'t sleep near the machine'], page: 2 },
    { ask: 'Who comes out with a bathtub?', es: '¿Quién sale con una tina?', right: 'Doctor Luna', wrong: ['Miss Robin', 'Nana Coco'], page: 6 },
    { ask: 'What stops when the machine sneezes?', es: '¿Qué se acaba cuando la máquina estornuda?', right: 'The rain', wrong: ['The wheel', 'The music'], page: 9 },
  ],
};
