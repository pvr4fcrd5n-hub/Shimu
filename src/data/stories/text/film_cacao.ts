import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

/** Cine Luciérnaga: from the fruit on the trunk to the cup, with those who drank it first. */
const grove = place('cacaotal');
const maya = place('ancient');
const mexica = place('ancient', [], { time: 'sunset' });
const kitchen = place('cocina');
const evening = place('cocina', [], { time: 'night' });

export const film_cacao: StoryBody = {
  id: 'film_cacao',
  theatre: true,
  pages: [
    {
      text: 'Mira bien este [árbol|tree]. ¡Sus frutos crecen pegados al tronco! Es el árbol del cacao.',
      scene: grove([on('coco', -0.6, 0.35, { look: 'right', does: 'wave' })], [it('cacao_tree', 0.12, -0.2, { with: { show: true } })]),
      shot: { x: 0.05, y: 0.45, zoom: 1.2 },
    },
    {
      text: '¿Abrimos uno? Adentro hay muchas semillas, cubiertas de una pulpa [blanca|white] y dulce.',
      scene: grove([on('coco', -0.6, 0.35, { look: 'right', does: 'surprise' })], [it('cacao_tree', 0.5, -0.45, { size: 0.9 }), it('cacao_pod', 0.08, 0.35, { size: 1.15 })]),
      shot: { x: 0, y: 0.25, zoom: 1.45 },
    },
    {
      text: 'Las [semillas|seeds] solas son muy amargas. Pero en México las preparan desde hace más de tres mil años.',
      scene: grove([on('coco', -0.6, 0.35, { mood: 'surprise' })], [it('cacao_tree', 0.5, -0.45, { size: 0.9 }), it('cacao_pod', 0.12, 0.45)]),
      shot: { x: -0.2, y: 0.25, zoom: 1.3 },
    },
    {
      text: 'Los olmecas, los mayas y los mexicas lo bebían. Los mayas le sacaban espuma pasándolo de un [vaso|cup] a otro.',
      scene: maya([on('coco', -0.6, 0.3, { look: 'right', does: 'surprise' })], [it('cacao_pour', 0.1, 0.2, { size: 1.15 })]),
    },
    {
      text: 'No sabía como el de hoy: podía llevar agua, maíz, [chile|chili], vainilla y flores.',
      scene: maya([on('coco', -0.6, 0.3, { look: 'right', does: 'eat' })], [it('cacao_spices', 0.14, 0.3, { size: 1.2 })]),
      shot: { x: 0, y: 0.25, zoom: 1.4 },
    },
    {
      text: 'El cacao valía tanto que, en el mercado de los mexicas, sus semillas servían de [monedas|coins].',
      scene: mexica([on('tito', 0.66, 0.0, { look: 'left', does: 'surprise' }), on('coco', -0.66, 0.0, { look: 'right', does: 'talk' })], [it('cacao_market', 0, 0.35)]),
    },
    {
      text: 'Con unas cuantas podías llevarte a casa un aguacate o un [tomate|tomato]. ¡Buen trato!',
      scene: mexica([on('tito', 0.66, 0.0, { look: 'left', does: 'nod' }), on('coco', -0.66, 0.0, { look: 'right', does: 'cheer' })], [it('cacao_market', 0, 0.35, { size: 1.15 })]),
      shot: { x: 0, y: 0.2, zoom: 1.45 },
    },
    {
      text: '¿Y cómo se vuelve chocolate? Primero, las semillas reposan varios días, tapadas con [hojas|leaves]. Así cambian de color y de sabor.',
      scene: grove([on('coco', -0.56, 0.35, { look: 'right', does: 'push' })], [it('cacao_tree', 0.5, -0.45, { size: 0.9 }), it('cacao_box', 0.12, 0.3, { size: 1.2 })]),
      shot: { x: 0.05, y: 0.25, zoom: 1.45 },
    },
    {
      text: 'Luego se secan al [sol|sun] sobre un petate, y hay que moverlas para que ninguna se quede húmeda.',
      scene: grove([on('coco', -0.6, 0.35, { look: 'right' })], [it('cacao_tree', 0.5, -0.45, { size: 0.9 }), it('sun', -0.35, -0.6, { y: 1.75, size: 0.9 }), it('cacao_petate', 0.12, 0.25, { size: 1.15 })]),
    },
    {
      text: 'Después se tuestan en el comal, sobre el [fuego|fire]. ¡Mmm, qué rico huele!',
      scene: kitchen([on('coco', -0.55, 0.2, { look: 'right', does: 'nod' })], [it('comal', 0.15, 0.3, { size: 1.1 })]),
      shot: { x: 0.05, y: 0.25, zoom: 1.35 },
    },
    {
      text: 'En el metate, una [piedra|stone] las muele y las muele. ¡Mira! Se vuelven una pasta brillante.',
      scene: kitchen([on('coco', -0.6, 0.0, { look: 'right', does: 'push' })], [it('metate', 0.12, 0.3, { size: 1.15 })]),
      shot: { x: 0.05, y: 0.25, zoom: 1.4 },
    },
    {
      text: 'A la pasta se le agregan azúcar y canela, y se forman tablillas de [chocolate|chocolate].',
      scene: kitchen([on('coco', -0.55, 0.1, { look: 'right', does: 'cheer' })], [it('chocolate_tablets', 0.15, 0.35, { size: 1.15 })]),
      shot: { x: 0.05, y: 0.22, zoom: 1.4 },
    },
    {
      text: 'La tablilla se deshace en leche caliente. ¡A girar el molinillo! Entre más gira, más [espuma|foam].',
      scene: evening([on('coco', -0.5, 0.1, { look: 'right', does: 'dance' })], [it('molinillo', 0.12, 0.35, { size: 1.15 })]),
      shot: { x: 0, y: 0.32, zoom: 1.35 },
    },
    {
      text: 'En cada [taza|cup] de chocolate caben más de tres mil años de historia. ¡Salud!',
      scene: evening([on('coco', -0.52, 0.1, { does: 'cheer' }), on('you', 0.5, 0.15, { does: 'cheer' })], [it('clay_mug', -0.2, 0.6), it('clay_mug', 0.24, 0.62, { color: '#3F8FB4' }), it('molinillo', 0, -0.05, { size: 0.95 })], 'sparkles'),
    },
  ],
  quiz: [
    { ask: '¿Dónde crecen los frutos del cacao?', right: 'Pegados al tronco', wrong: ['Debajo de la tierra', 'Flotando en el agua'], page: 1 },
    { ask: '¿Para qué servían las semillas en el mercado mexica?', right: 'Como monedas', wrong: ['Como juguetes', 'Como adornos'], page: 6 },
    { ask: '¿Dónde se muele el cacao?', right: 'En el metate', wrong: ['En el petate', 'En el molinillo'], page: 11 },
  ],
};
