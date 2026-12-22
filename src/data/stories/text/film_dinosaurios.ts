import { it, on, place } from '../stage';
import type { StoryBody } from '../types';

const valley = place('cretaceous'), dusty = place('cretaceous', [], { time: 'sunset' }), cold = place('cretaceous', [], { time: 'night' });
const sky = place('cosmos', [], { time: 'night' }), dig = place('dig'), patio = place('patio');
const earth = (x: number, y: number, size: number) => it('film_earth', x, -0.5, { y, size, with: { lon: -89, night: 0 } });

export default {
  id: 'film_dinosaurios',
  theatre: true,
  pages: [
    {
      text: 'Hace muchísimo tiempo no había casas, ni calles, ni gente. ¡Había [dinosaurios|dinosaurs]!',
      scene: valley([on('lumi', 0.6, 0.55, { y: 0.55, does: 'wave', size: 0.75 })], [it('long_neck', -0.02, -0.5, { size: 1.05, with: { up: 1 } }), it('tree_fern', -0.72, -0.2, { size: 0.8 }), it('tree_fern', 0.42, 0.1, { size: 0.7, with: { low: true } })]),
      shot: { zoom: 1 },
    },
    {
      text: 'Algunos eran tan largos como tres [camiones|buses] en fila. ¡Y otros, del tamaño de una gallina!',
      scene: valley([], [
        it('long_neck', -0.03, -0.75, { size: 0.92, y: 0.3, with: { up: 0 } }), it('little_bus', 0, -0.35, { size: 0.92, with: { row: true } }),
        it('hen', -0.26, 0.62, { size: 0.62 }), it('feather_dino', 0.2, 0.62, { size: 0.6, with: { flip: true, pose: 'stand' } }),
      ]),
      shot: { y: 0.3, zoom: 1 },
    },
    {
      text: 'En México vivió uno con una cresta como una coma gigante. Quizá la usaba para hacer [sonidos|sounds].',
      scene: valley([on('lumi', 0.62, 0.55, { y: 0.1, look: 'left', does: 'surprise', size: 0.75 })], [it('crest_dino', -0.2, -0.1, { size: 1.22, with: { call: true } }), it('tree_fern', -0.72, -0.4, { size: 0.8 })]),
      shot: { x: 0, y: 0.45, zoom: 1.15 },
    },
    {
      text: 'Y algunos tenían [plumas|feathers], como los pájaros. ¡Guarda bien ese secreto!',
      scene: valley([on('lumi', 0.56, 0.45, { y: 0.35, look: 'left', does: 'nod', size: 0.8 })], [it('feather_dino', -0.14, 0.25, { size: 1.35, with: { pose: 'show' } }), it('tree_fern', -0.72, -0.4, { size: 0.8 })]),
      shot: { y: 0.3, zoom: 1.2 },
    },
    {
      text: 'Un día llegó del espacio una roca enorme: un [asteroide|asteroid] más grande que la montaña más alta.',
      scene: sky([], [earth(0.5, 0.35, 0.72), it('asteroid', -0.3, -0.1, { y: 1.0, size: 0.95 })]),
      shot: { zoom: 1 },
    },
    {
      text: 'Cayó donde hoy está Yucatán, en [México|Mexico]. Fue hace 66 millones de años.',
      scene: sky([], [earth(0, 0.26, 1.45), it('impact_glow', 0, -0.48, { y: 0.26, size: 1.45 })]),
      shot: { zoom: 1.05, y: 0.4 },
    },
    {
      text: 'El golpe levantó tanto [polvo|dust] que el cielo se oscureció. Casi no pasaba la luz del Sol.',
      scene: dusty([], [it('long_neck', -0.1, -0.7, { size: 0.9, with: { up: 0.9, sky: true } }), it('dust_veil', 0, -0.3, { with: { thick: 1 } }), it('tree_fern', 0.72, 0.1, { size: 0.8, with: { droop: 0.2 } }), it('tree_fern', -0.5, 0.3, { size: 0.75, with: { low: true, droop: 0.2 } })], 'dust'),
      shot: { y: 0.55, zoom: 1.1 },
    },
    {
      text: 'Sin luz, las [plantas|plants] dejaron de crecer. Hacía mucho frío, y había muy poco que comer.',
      scene: cold([], [it('long_neck', 0.34, -0.5, { size: 0.95, with: { up: 0.95, sky: true, flip: true } }), it('crest_dino', -0.42, -0.1, { size: 0.85, with: { sky: true } }), it('tree_fern', 0.74, 0.3, { size: 0.72, with: { droop: 1 } }), it('tree_fern', 0.3, 0.6, { size: 0.7, with: { low: true, droop: 0.6 } })], 'snow'),
      shot: { y: 0.4, zoom: 1.05 },
    },
    {
      text: 'Muchísimos animales desaparecieron, y con ellos los dinosaurios más grandes. Nos dejaron sus [huellas|footprints].',
      scene: cold([on('lumi', -0.45, -0.35, { y: 0.75, look: 'right', does: 'think', size: 0.8 })], [it('footprints', 0.05, 0.1, { size: 1.05 }), it('tree_fern', 0.72, 0.15, { size: 0.72, with: { droop: 1 } })], 'lights'),
      shot: { y: 0.2, zoom: 1.15 },
    },
    {
      text: 'Pero otros resistieron: tortugas, ranas y animalitos peludos que se escondían bajo la [tierra|ground].',
      scene: cold([], [it('burrow', 0, -0.05, { size: 1.12 }), it('turtle_paper', -0.42, 0.0, { y: 1.08, size: 0.6 }), it('frog_paper', 0.1, 0.0, { y: 1.1, size: 0.6 })], 'zzz'),
      shot: { y: 0.24, zoom: 1.3 },
    },
    {
      text: 'Poco a poco volvió la luz. Nacieron nuevas [flores|flowers], y la Tierra se llenó de vida otra vez.',
      scene: valley([on('lumi', 0.5, -0.1, { y: 0.8, look: 'left', does: 'cheer', size: 0.8 })], [it('new_flowers', -0.02, 0.3, { size: 1.05, with: { grow: 1 } }), it('feather_dino', -0.12, -0.3, { size: 1.25 }), it('turtle_paper', 0.16, 0.78, { size: 0.66 }), it('frog_paper', -0.4, 0.8, { size: 0.64 })], 'petals'),
      shot: { y: 0.3, zoom: 1.1 },
    },
    {
      text: '¿Y cómo lo sabemos? Por los [fósiles|fossils]: huesos y huellas que con el tiempo se hicieron piedra.',
      scene: dig([on('castor', -0.64, 0.62, { look: 'right', does: 'give', size: 0.85 }), on('luna', 0.64, 0.62, { look: 'left', does: 'surprise', size: 0.82 })], [it('fossil_slab', 0, -0.2, { size: 1.25, y: 0.12, with: { shown: 1 } })]),
      shot: { y: 0.3, zoom: 1.1 },
    },
    {
      text: '¿Y el hoyo? Sigue ahí, escondido bajo la tierra y el mar. Una fila de cenotes marca su [orilla|edge].',
      scene: dig([on('lumi', 0.6, 0.5, { y: 0.18, look: 'left', does: 'talk', size: 0.72 })], [it('crater_map', -0.04, -0.3, { size: 1.15, with: { ring: 1 } })]),
      shot: { x: -0.1, y: 0.45, zoom: 1.2 },
    },
    {
      text: 'Y ahora, la gran sorpresa: unos dinosaurios con plumas sí se salvaron… ¡Son los [pájaros|birds]!',
      scene: valley([on('lumi', 0.6, 0.55, { y: 0.1, look: 'left', does: 'cheer', size: 0.75 })], [it('feather_dino', -0.1, 0.2, { size: 1.35, with: { bird: 1 } }), it('paper_bird', -0.6, -0.1, { y: 1.35, size: 0.85, color: '#F2705E', with: { fly: 1, n: 1 } }), it('paper_bird', 0.38, -0.3, { y: 1.55, size: 0.75, color: '#F2B33D', with: { fly: 1, n: 2, flip: true } }), it('paper_bird', -0.58, 0.55, { size: 0.8, color: '#6FA3E8', with: { n: 3 } })], 'sparkles'),
      shot: { y: 0.45, zoom: 1.1 },
    },
    {
      text: 'Así que, si un colibrí llega a tu ventana, salúdalo: —¡Hola, [dinosaurio|dinosaur]!',
      scene: patio([on('you', -0.42, 0.45, { look: 'right', does: 'wave', size: 1.05 }), on('mimi', 0.5, 0.3, { y: 0.1, look: 'left', does: 'surprise', mood: 'surprise', size: 1.05 })], [it('dino_portrait', 0.1, -0.9, { y: 0.95, size: 0.95 })], 'hearts'),
      shot: { y: 0.4, zoom: 1.1 },
    },
  ],
  quiz: [
    { ask: '¿Qué cayó del espacio?', right: 'Un asteroide', wrong: ['Un cohete', 'Una nube'], page: 5 },
    { ask: '¿Por qué se oscureció el cielo?', right: 'Por el polvo que levantó el golpe', wrong: ['Porque se apagó el Sol', 'Porque la Luna lo tapó'], page: 7 },
    { ask: '¿Qué dinosaurios se salvaron?', right: 'Unos con plumas: los pájaros', wrong: ['Los de cuello largo', 'Los más grandes'], page: 14 },
  ],
} satisfies StoryBody;
