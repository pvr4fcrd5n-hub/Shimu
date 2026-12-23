import type { StoryBody } from '../types';

/** Level 2, unit: the past (went, had, lost, found, saw, ate, flew, made, was, were, said); some, any. */
export const en_hat: StoryBody = {
  id: 'en_hat',
  pages: [
    {
      text: 'It was night. "Was it a good day?" asked Lumi. "No," said Pino. "It was a bad day. I lost my [hat|sombrero], my sandwich, and my balloon."',
      es: 'Era de noche. —¿Fue un buen día? —preguntó Lumi. —No —dijo Pino—. Fue un día malo. Perdí mi sombrero, mi sándwich y mi globo.',
      scene: { set: 'bedroom', time: 'night', cast: [{ who: 'pino', x: 0.02, z: 0.25, does: 'sad', size: 1.25 }, { who: 'lumi', x: 0.62, z: 0.2, y: 0.6, look: 'left', does: 'talk', size: 0.8 }], props: [{ is: 'bed', x: -0.55, z: -0.5, size: 1.1 }] },
    },
    {
      text: 'That morning, Pino went out. He had a new hat. He had a [sandwich|sándwich]. And he had a big [balloon|globo]! He was very happy.',
      es: 'Esa mañana, Pino salió a pasear. Tenía un sombrero nuevo. Tenía un sándwich. ¡Y tenía un globo grandote! Estaba muy feliz.',
      scene: { set: 'meadow', time: 'day', fx: 'petals', cast: [{ who: 'pino', x: 0, z: 0.1, does: 'dance', size: 1.25 }], props: [{ is: 'straw_hat', x: 0, z: 0.1, y: 1.1, size: 0.9 }, { is: 'sandwich', x: -0.56, z: 0.4, size: 1.1 }, { is: 'big_balloon', x: 0.64, z: 0, y: 0.7, size: 0.9 }] },
    },
    {
      text: 'Whoosh! The hat flew into a [tree|árbol]. A little [bird|pájaro] saw it. "Bye-bye, hat!" said Pino. "Tweet!" said the hat.',
      es: '¡Fush! El sombrero voló hasta un árbol. Un pajarito lo vio. —¡Adiós, sombrero! —dijo Pino. —¡Pío! —dijo el sombrero.',
      scene: { set: 'meadow', time: 'day', fx: 'leaves', cast: [{ who: 'pino', x: -0.5, z: 0.3, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'tree', x: 0.45, z: -0.5, size: 1.1 }, { is: 'straw_hat', x: 0.34, z: 0.2, y: 1.25, size: 1 }, { is: 'bird', x: 0.34, z: 0.2, y: 1.5, turn: -25, size: 1.5 }] },
    },
    {
      text: 'Pino ran. Splash! The sandwich went into the [water|agua]. Two [ducks|patos] saw it. "Bye-bye, sandwich!" said Pino. "Quack!" said the sandwich.',
      es: 'Pino corrió. ¡Splash! El sándwich cayó al agua. Dos patos lo vieron. —¡Adiós, sándwich! —dijo Pino. —¡Cuac! —dijo el sándwich.',
      scene: { set: 'riverland', time: 'day', cast: [{ who: 'pino', x: 0.55, z: 0.1, look: 'left', does: 'surprise', size: 1.15 }], props: [{ is: 'splash', x: -0.22, z: 0.3, size: 0.9 }, { is: 'sandwich', x: -0.22, z: 0.35, y: 0.35, size: 1.1 }, { is: 'duck', x: -0.86, z: -0.35, turn: 35, size: 1.3 }, { is: 'duck', x: -0.78, z: 0.7, turn: 40, size: 1.3 }] },
    },
    {
      text: 'Then the balloon flew up, up, up! "Bye-bye, [balloon|globo]!" said Pino. "Wheee!" said the balloon. It had a very small [voice|voz].',
      es: 'Luego el globo voló alto, alto, ¡altísimo! —¡Adiós, globo! —dijo Pino. —¡Yujuuu! —dijo el globo. Tenía una voz muy chiquita.',
      scene: { set: 'beach', time: 'sunset', cast: [{ who: 'pino', x: -0.5, z: 0.3, look: 'right', does: 'cheer', size: 1.15 }], props: [{ is: 'big_balloon', x: 0.35, z: -0.1, y: 1.3, size: 1 }, { is: 'mouse', x: 0.35, z: -0.1, y: 0.8, size: 1.7 }] },
    },
    {
      text: 'So Pino went home. He didn\'t have any lunch. He didn\'t have any fun. Then… knock, knock, knock! Who was at the [door|puerta]?',
      es: 'Así que Pino regresó a casa. No comió nada. No se divirtió nada. Entonces… ¡toc, toc, toc! ¿Quién estaba en la puerta?',
      scene: { set: 'bedroom', time: 'night', cast: [{ who: 'pino', x: 0.1, z: 0.3, look: 'left', does: 'surprise', size: 1.25 }, { who: 'lumi', x: 0.62, z: 0, y: 0.8, look: 'left', does: 'surprise', size: 0.8 }], props: [{ is: 'door', x: -0.86, z: -0.9, size: 1.35 }] },
    },
    {
      text: 'It was a bird! "I found your hat," she said. "My babies didn\'t have any beds. Now they have a [nest|nido]!" "Tweet, tweet, tweet!" said the babies.',
      es: '¡Era un pájaro! —Encontré tu sombrero —dijo—. Mis bebés no tenían camas. ¡Ahora tienen un nido! —¡Pío, pío, pío! —dijeron los bebés.',
      scene: { set: 'forest', time: 'night', fx: 'fireflies', cast: [{ who: 'pino', x: -0.52, z: 0, look: 'right', does: 'surprise', size: 1.15 }], props: [{ is: 'straw_hat', x: 0.34, z: 0.4, with: { nest: true }, size: 1.35 }, { is: 'bird', x: 0.74, z: -0.1, y: 0.75, turn: -35, size: 1.7 }] },
    },
    {
      text: 'Two [ducks|patos] were in the kitchen! "We found your sandwich," they said. "We ate it. It was very good! So we made some [pancakes|hot cakes]!"',
      es: '¡Había dos patos en la cocina! —Encontramos tu sándwich —dijeron—. Nos lo comimos. ¡Estaba buenísimo! ¡Por eso hicimos unos hot cakes!',
      scene: { set: 'cocina', time: 'night', fx: 'hearts', cast: [{ who: 'pino', x: -0.6, z: 0, look: 'right', does: 'cheer', size: 1.15 }], props: [{ is: 'pancakes', x: 0.08, z: 0.6, size: 1.5 }, { is: 'duck', x: 0.3, z: -0.2, turn: -30, size: 1.5 }, { is: 'duck', x: 0.8, z: 0.1, turn: -30, size: 1.5 }] },
    },
    {
      text: 'And who was in the sky? A [mouse|ratón]! "I found your balloon," he said. "I flew up, up, up! I saw the [moon|luna]! Wheee!"',
      es: '¿Y quién estaba en el cielo? ¡Un ratón! —Encontré tu globo —dijo—. ¡Volé alto, alto, altísimo! ¡Vi la luna! ¡Yujuuu!',
      scene: { set: 'clouds', time: 'night', fx: 'stars', props: [{ is: 'big_balloon', x: -0.1, z: 0, y: 0.95, size: 1.2 }, { is: 'mouse', x: -0.1, z: 0.05, y: 0.46, size: 1.8 }, { is: 'moon', x: 0.66, z: -0.8, y: 1.4, size: 1.2 }] },
    },
    {
      text: 'They all ate some [pancakes|hot cakes]. And Pino had his [hat|sombrero] again! "It was the best bad day," he said. "Good night." "Tweet!" said the hat.',
      es: 'Todos comieron hot cakes. ¡Y Pino tenía otra vez su sombrero! —Fue el mejor día malo —dijo—. Buenas noches. —¡Pío! —dijo el sombrero.',
      scene: { set: 'bedroom', time: 'night', fx: 'hearts', cast: [{ who: 'pino', x: 0, z: 0.05, does: 'sit', mood: 'happy', size: 1.4 }, { who: 'lumi', x: 0.66, z: -0.3, y: 1, does: 'cheer', size: 0.75 }], props: [{ is: 'straw_hat', x: 0, z: 0.05, y: 1.06, with: { nest: true, worn: true }, size: 0.95 }, { is: 'duck', x: -0.62, z: -0.05, size: 1.4, turn: 20 }, { is: 'duck', x: -0.72, z: 0.65, size: 1.4, turn: 25 }, { is: 'mouse', x: 0.6, z: 0.5, size: 1.7, turn: -20 }, { is: 'pancakes', x: -0.2, z: 0.75, size: 1.1 }] },
    },
  ],
  quiz: [
    { ask: 'Where did the hat go?', es: '¿A dónde fue a dar el sombrero?', right: 'Into a tree', wrong: ['Into the sea', 'Under the bed'], page: 3 },
    { ask: 'What did the ducks make for Pino?', es: '¿Qué le hicieron los patos a Pino?', right: 'Some pancakes', wrong: ['Some soup', 'A new hat'], page: 8 },
    { ask: 'Who flew with the balloon?', es: '¿Quién voló con el globo?', right: 'A mouse', wrong: ['A duck', 'A bird'], page: 9 },
  ],
};
