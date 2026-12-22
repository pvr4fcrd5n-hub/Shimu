import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: a monarch from its egg to the forests of Michoacán, and who comes back. */
const summer = place('prairie');
const autumn = place('prairie', [], { time: 'sunset', fx: 'leaves' });
const sky = place('clouds');
const forest = place('oyamel');
const night = place('oyamel', [], { time: 'night' });
const evening = place('oyamel', [], { time: 'sunset' });
const plant = (stage: number, x = -0.15) => it('milkweed', x, -0.1, { with: { stage } });
const close = { x: 0.05, y: 0.45, zoom: 1.6 };

export const film_monarca: StoryBody = {
  id: 'film_monarca',
  theatre: true,
  pages: [
    {
      text: 'Muy lejos, al norte de México, hay un [huevo|egg] en una hoja. Es tan chiquito como la punta de un lápiz.',
      scene: summer([], [plant(0)]),
      shot: close,
    },
    {
      text: '¡Crac! Sale una [oruga|caterpillar] diminuta. ¡Y tiene muchísima hambre!',
      scene: summer([], [plant(1)]),
      shot: { ...close, zoom: 1.75 },
    },
    {
      text: 'Solo come hojas de esta [planta|plant], el algodoncillo. Come y come… ¡y mira cómo crece!',
      scene: summer([], [plant(2)]),
      shot: close,
    },
    {
      text: 'Un día se cuelga de cabeza y se vuelve crisálida: una cápsula [verde|green] con puntitos de oro.',
      scene: summer([], [plant(3)]),
      shot: { ...close, zoom: 1.75 },
    },
    {
      text: 'Adentro todo cambia. Y una mañana sale, muy despacio, una [mariposa|butterfly] monarca.',
      scene: summer([], [plant(4)]),
      shot: close,
    },
    {
      text: 'Llega el otoño y empieza el [frío|cold]. Las monarcas parten hacia el sur, a un lugar que nunca han visto.',
      scene: autumn([], [plant(5, -0.5), it('monarch', 0.1, 0.2, { y: 0.85, size: 1.2, turn: 16 }), it('monarch_flock', 0.42, -0.2, { y: 0.9 })]),
    },
    {
      text: 'Mira el [mapa|map]: cruzan Canadá y Estados Unidos hasta llegar a México. ¡Algunas vuelan más de cuatro mil kilómetros!',
      scene: sky([on('lumi', -0.62, 0.35, { size: 0.75, does: 'surprise', look: 'right' })], [it('monarch_map', 0.08, -0.2)]),
      shot: { x: 0.05, y: 0.45, zoom: 1.15 },
    },
    {
      text: '¿Cómo saben hacia dónde ir? Se guían por el [sol|sun], como si llevaran una brújula.',
      scene: sky([on('lumi', -0.62, 0.35, { size: 0.75, does: 'think', look: 'right' })], [it('monarch_map', 0.08, -0.2, { with: { sun: true } })]),
      shot: { x: 0.02, y: 0.4, zoom: 1.22 },
    },
    {
      text: 'Por fin llegan a los [bosques|forests] de oyamel, en las montañas de Michoacán y del Estado de México.',
      scene: forest([], [it('oyamel_tree', 0, -0.3, { with: { bare: true } }), it('monarch_flock', -0.35, 0.2, { y: 0.5 }), it('monarch_flock', 0.4, 0, { y: 0.95, size: 0.85 }), it('monarch', 0.12, 0.5, { y: 0.8, turn: -14 })]),
    },
    {
      text: 'Es casi Día de Muertos. Muchas [familias|families] cuentan que en sus alas vienen de visita quienes ya no están.',
      scene: evening([on('coco', -0.52, 0.25, { look: 'right' })], [it('ofrenda', 0.2, -0.1), it('monarch_flock', 0.1, 0.05, { y: 0.95, size: 0.9 }), it('monarch', -0.16, 0.45, { y: 0.95, size: 0.7, turn: 20, with: { rest: true } })]),
      shot: { x: 0, y: 0.4, zoom: 1.2 },
    },
    {
      text: 'Las noches son heladas, así que se juntan muchísimo. ¡Hay miles en un solo [árbol|tree]!',
      scene: night([on('lumi', -0.55, 0.45, { size: 0.65, does: 'surprise', look: 'right' })], [it('oyamel_tree', 0.05, -0.1, { size: 1.1 })]),
      shot: { x: 0, y: 0.45, zoom: 1.36 },
    },
    {
      text: 'Cuando el sol las calienta, abren las alas… ¡y todo el bosque se pinta de [naranja|orange]!',
      scene: forest([], [it('oyamel_tree', 0.05, -0.1, { size: 1.1, with: { open: true } }), it('monarch_flock', -0.5, 0.3, { y: 0.7 }), it('monarch_flock', 0.5, 0.35, { y: 0.35 })]),
      shot: { x: 0, y: 0.5, zoom: 1.15 },
    },
    {
      text: 'En primavera salen otra vez hacia el [norte|north] y ponen sus huevos en el camino.',
      scene: sky([on('lumi', -0.62, 0.35, { size: 0.75, look: 'right' })], [it('monarch_map', 0.08, -0.2, { with: { north: true } })]),
      shot: { x: 0, y: 0.35, zoom: 1.22 },
    },
    {
      text: 'Las que completan el viaje de regreso ya no son ellas: son sus hijos, sus [nietos|grandchildren] y hasta sus bisnietos.',
      scene: sky([on('lumi', -0.62, 0.35, { size: 0.75, does: 'cheer', look: 'right' })], [it('monarch_map', 0.08, -0.2, { with: { north: true, kin: true } }), it('monarch', 0.72, 0.4, { y: 0.75, size: 0.8, turn: -16 })]),
      shot: { x: 0.02, y: 0.45, zoom: 1.12 },
    },
    {
      text: 'Y en otoño, una [mariposa|butterfly] nueva hará el gran viaje sin que nadie se lo enseñe. ¡Buen viaje, monarca!',
      scene: autumn([on('you', -0.3, 0.3, { does: 'wave' })], [plant(5, -0.72), it('monarch', 0.25, 0.25, { y: 1.15, size: 1.2, turn: 14 }), it('monarch_flock', 0.5, -0.2, { y: 1.05, size: 0.9 })]),
    },
  ],
  quiz: [
    { ask: '¿Qué come la oruga de la monarca?', right: 'Hojas de algodoncillo', wrong: ['Hojas de oyamel', 'Néctar de flores'], page: 3 },
    { ask: '¿Por qué se juntan miles en un solo árbol?', right: 'Porque las noches son heladas', wrong: ['Porque tienen hambre', 'Porque se pierden'], page: 11 },
    { ask: '¿Quiénes completan el viaje de regreso al norte?', right: 'Sus hijos, nietos y bisnietos', wrong: ['Las mismas mariposas', 'Las orugas, caminando'], page: 14 },
  ],
};
