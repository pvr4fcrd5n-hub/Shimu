/**
 * Carrera de Planetitas: the planets' names, each friend's favourite carts, the English words the
 * bubbles ask for, and what Castor says. The rules are in src/core/race.ts.
 */
import type { RaceCartId, RacePlanetId, RaceWord, RaceWords } from '../core/race';
import type { NpcId } from '../core/types';

export const RACE_HOST: NpcId = 'castor';

export const RACE_PLANETS: Record<RacePlanetId, { name: string; /** Its two colours, for the dots and the ribbon. */ tint: [string, string] }> = {
  pradera: { name: 'Pradera Trébol', tint: ['#B6ECC4', '#7FD494'] },
  playa: { name: 'Playa Caracola', tint: ['#FFE9B8', '#6FD3D8'] },
  dulce: { name: 'Planeta Dulce', tint: ['#FFC9DE', '#FF9CC0'] },
  nieve: { name: 'Planeta Nevado', tint: ['#F1F7FF', '#A8DDF5'] },
  luna: { name: 'Luna Dormilona', tint: ['#DCD0FA', '#9B84DC'] },
};

export const RACE_CARTS: Record<RaceCartId, { name: string; line: string }> = {
  cajon: { name: 'Cajón', line: 'El primero que armó Castor.' },
  taza: { name: 'Tacita', line: 'Con corazones y su asa.' },
  tenis: { name: 'Tenis', line: 'Con agujetas y estrellas.' },
  sandia: { name: 'Sandía', line: 'Fresca y con semillitas.' },
  nube: { name: 'Nube', line: 'Trae su propio arcoíris.' },
  cohete: { name: 'Cohete', line: '¡Con ventanitas y aletas!' },
};

/** What each friend likes to drive; the second one when somebody else already has the first. */
export const RACE_FAVOURITES: Record<NpcId, [RaceCartId, RaceCartId]> = {
  castor: ['cajon', 'cohete'], tula: ['taza', 'sandia'], robin: ['nube', 'tenis'], luna: ['cohete', 'nube'],
  coco: ['taza', 'nube'], tito: ['tenis', 'cohete'], brisa: ['nube', 'cohete'], mimi: ['tenis', 'taza'],
  olita: ['sandia', 'tenis'], pino: ['sandia', 'cajon'], estela: ['cohete', 'taza'], mora: ['taza', 'sandia'], cuarzo: ['cajon', 'nube'],
};
/** Who races when few friends are known yet (all of them live on Isla Shimu). */
export const RACE_NEIGHBOURS: readonly NpcId[] = ['coco', 'robin', 'tito', 'mimi', 'tula'];

/** "es=en" pairs; the wrong answers come from the same group, so nothing in a group may mean the same. */
const words = (groups: Record<string, string>): RaceWord[] => Object.entries(groups).flatMap(([group, list]) =>
  list.split(', ').map(pair => { const [es, en] = pair.split('='); return { group, es: es!, en: en! }; }));

export const RACE_WORDS: RaceWords = {
  peque: words({
    animal: 'perro=dog, gato=cat, pájaro=bird, pez=fish, conejo=rabbit, rana=frog, pato=duck, caballo=horse, vaca=cow, oso=bear, tortuga=turtle, abeja=bee',
    color: 'rojo=red, azul=blue, verde=green, amarillo=yellow, rosa=pink, morado=purple, blanco=white, negro=black, café=brown',
    number: 'uno=one, dos=two, tres=three, cuatro=four, cinco=five, seis=six, siete=seven, ocho=eight, nueve=nine, diez=ten',
    food: 'manzana=apple, pan=bread, leche=milk, agua=water, huevo=egg, queso=cheese, galleta=cookie, plátano=banana, uva=grape, sopa=soup',
    school: 'libro=book, lápiz=pencil, mochila=backpack, silla=chair, mesa=table, regla=ruler, tijeras=scissors, papel=paper',
    home: 'casa=house, puerta=door, ventana=window, cama=bed, cocina=kitchen, baño=bathroom, lámpara=lamp',
    body: 'mano=hand, pie=foot, ojo=eye, nariz=nose, boca=mouth, oreja=ear, cabeza=head, brazo=arm',
    family: 'mamá=mother, papá=father, hermano=brother, hermana=sister, bebé=baby, abuela=grandmother, amigo=friend',
    sky: 'sol=sun, luna=moon, estrella=star, nube=cloud, lluvia=rain, nieve=snow, árbol=tree, flor=flower',
    clothes: 'zapato=shoe, gorra=cap, camisa=shirt, vestido=dress, calcetín=sock, pantalón=pants',
    feeling: 'feliz=happy, triste=sad, cansado=tired, enojado=angry, grande=big, pequeño=small',
    action: 'correr=run, saltar=jump, nadar=swim, leer=read, comer=eat, dormir=sleep, jugar=play, cantar=sing, bailar=dance',
  }),
  grande: words({
    action: 'pensar=think, enseñar=teach, traer=bring, comprar=buy, vender=sell, escribir=write, olvidar=forget, recordar=remember, crecer=grow, volar=fly, escoger=choose, romper=break',
    past: 'fui=I went, comí=I ate, vi=I saw, hice=I did, tuve=I had, corrí=I ran, dije=I said, compré=I bought',
    describe: 'rápido=fast, lento=slow, pesado=heavy, ligero=light, limpio=clean, sucio=dirty, temprano=early, tarde=late, barato=cheap, caro=expensive, seguro=safe, vacío=empty',
    time: 'ayer=yesterday, mañana=tomorrow, hoy=today, siempre=always, nunca=never, a veces=sometimes, semana=week, mes=month',
    place: 'iglesia=church, puente=bridge, ciudad=city, pueblo=town, bosque=forest, isla=island, mercado=market, escuela=school',
    nature: 'río=river, montaña=mountain, playa=beach, desierto=desert, tormenta=storm, viento=wind, tierra=earth, fuego=fire',
    small: 'debajo=under, detrás=behind, entre=between, arriba=above, cerca=near, lejos=far, con=with, sin=without',
    ask: '¿quién?=who?, ¿dónde?=where?, ¿cuándo?=when?, ¿por qué?=why?, ¿cómo?=how?, ¿cuál?=which?',
  }),
};

/** Castor, at the start table and after a race. One bubble each; never telling the player's gender. */
export const RACE_SAY = {
  first: '¡Construí carritos! Toca un lado para cambiar de carril, o arrastra el dedo.',
  hello: ['¡Manos al volante! Este planetita está recién barrido.', 'Apreté todas las tuercas. ¡Bueno, casi todas!', 'Medí la pista dos veces: ¡da la vuelta completita!'],
  opened: '¡Se abrió otro planeta! Yo ya llevo mi casco.',
  won: '¡Primer lugar! Mi cola está aplaudiendo. ¡Plaf, plaf!',
  lost: '¡Qué carrera! Llegamos rodando y sin perder ni un tornillo.',
  full: '¡Siete de siete! ¡Esa cabeza está muy bien construida!',
} as const;

/** All of it, for the list of lines to record (tools/voces/lines.ts). */
export const RACE_LINES: readonly string[] = [RACE_SAY.first, ...RACE_SAY.hello, RACE_SAY.opened, RACE_SAY.won, RACE_SAY.lost, RACE_SAY.full];
