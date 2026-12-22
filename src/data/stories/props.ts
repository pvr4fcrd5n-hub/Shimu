/**
 * The things a story's scene can have, by name. Each one is a model of the game (`model`, built by
 * src/engine/models) at the size that looks right next to a character, or a paper piece made for the
 * book (`paper`, src/engine/library/paper.ts), with its word in Spanish and in English: a tap on it
 * says the word.
 */
export interface PropDef {
  model?: string;
  paper?: string;
  s: number;
  es: string;
  en: string;
  params?: Record<string, string | number | boolean>;
  /** Which model parameter `PropAt.color` sets (default 'c0'). */
  tint?: string;
}

const m = (model: string, s: number, es: string, en: string, params?: PropDef['params'], tint?: string): PropDef =>
  ({ model, s, es, en, ...(params ? { params } : {}), ...(tint ? { tint } : {}) });
const p = (paper: string, es: string, en: string, s = 1): PropDef => ({ paper, s, es, en });

const DEFS = {
  // ── plants and ground ──
  tree: m('tree_round', 0.62, 'árbol', 'tree'),
  tree_puff: m('tree_puff', 0.55, 'árbol', 'tree'),
  pine: m('tree_pine', 0.75, 'pino', 'pine tree'),
  apple_tree: m('tree_fruit', 0.68, 'manzano', 'apple tree', { fruit: 'apple' }),
  palm: m('palm', 0.68, 'palmera', 'palm tree'),
  giant_tree: m('tree_giant', 0.38, 'árbol gigante', 'giant tree'),
  bush: m('bush', 0.8, 'arbusto', 'bush'),
  flowers: m('flower_patch', 1.4, 'flores', 'flowers'),
  tulips: m('tulips', 1.05, 'tulipanes', 'tulips'),
  sunflowers: m('ga_sunflowers', 0.95, 'girasoles', 'sunflowers'),
  mushroom: m('mushroom_big', 0.5, 'hongo', 'mushroom'),
  mushrooms: m('mushrooms', 1.05, 'hongos', 'mushrooms'),
  rock: m('rock', 0.9, 'piedra', 'stone'),
  big_rock: m('rock_big', 0.7, 'roca', 'rock'),
  grass: m('grass_tuft', 1.4, 'pasto', 'grass'),
  log: m('log', 1, 'tronco', 'log'),
  stump: m('stump', 1.05, 'tronco cortado', 'tree stump'),
  sprout: p('sprout', 'plantita', 'little plant'),
  seed: p('seed', 'semilla', 'seed'),
  pumpkin: m('pumpkin', 2.2, 'calabaza', 'pumpkin'),
  garden_plot: m('garden_plot', 0.85, 'huerto', 'garden'),
  // ── snow, sea ──
  snow_pine: m('pine_snowy', 0.66, 'pino nevado', 'snowy pine tree'),
  snowman: m('snowman', 0.78, 'muñeco de nieve', 'snowman'),
  ice: m('ice_crystal', 0.9, 'cristal de hielo', 'ice crystal'),
  sled: m('sled', 0.95, 'trineo', 'sled'),
  shell: m('shell_spiral', 2.2, 'caracol', 'seashell'),
  fan_shell: m('shell_fan', 2.4, 'concha', 'shell'),
  starfish: m('starfish_deco', 1.1, 'estrella de mar', 'starfish'),
  coral: m('coral_branch', 1.1, 'coral', 'coral'),
  coral_fan: m('coral_fan', 1.05, 'coral', 'coral'),
  sea_rock: m('sea_rock', 0.8, 'roca', 'rock'),
  sandcastle: m('sandcastle', 1.15, 'castillo de arena', 'sandcastle'),
  seaweed: p('seaweed', 'alga', 'seaweed'),
  umbrella: m('parasol', 0.75, 'sombrilla', 'umbrella'),
  boat: m('rowboat', 0.95, 'bote', 'boat'),
  paper_boat: p('paper_boat', 'barquito', 'little boat'),
  waves: p('waves', 'olas', 'waves'),
  bottle: m('bottle', 2.4, 'botella', 'bottle'),
  pearl: m('pearl', 2.4, 'perla', 'pearl'),
  // ── places ──
  house: m('casita', 0.52, 'casa', 'house', undefined, 'roof'),
  lighthouse: m('lighthouse', 0.25, 'faro', 'lighthouse'),
  library: m('library_books', 0.52, 'biblioteca', 'library'),
  workshop: m('workshop_castor', 0.52, 'taller', 'workshop'),
  school: m('nest_school', 0.45, 'escuela', 'school'),
  cafe: m('cafe_teapot', 0.45, 'café', 'café'),
  mushroom_house: m('mushroom_house', 0.62, 'casa hongo', 'mushroom house'),
  windmill: m('ga_windmill', 1.1, 'molino', 'windmill'),
  tent: m('fu_tent', 1, 'tienda de campaña', 'tent'),
  well: m('ga_well', 0.9, 'pozo', 'well'),
  bridge: m('log_bridge', 0.95, 'puente', 'bridge'),
  fountain: m('ga_fountain', 1, 'fuente', 'fountain'),
  swing: m('ga_swing', 0.85, 'columpio', 'swing'),
  slide: m('ga_slide', 0.85, 'resbaladilla', 'slide'),
  fence: m('fence_low', 0.9, 'cerca', 'fence'),
  sign: m('signpost', 0.8, 'letrero', 'sign'),
  mailbox: m('mailbox', 0.85, 'buzón', 'mailbox'),
  lamp_post: m('lamp_post', 0.66, 'farol', 'street lamp'),
  bench: m('bench', 0.85, 'banca', 'bench'),
  ladder: p('ladder', 'escalera', 'ladder'),
  // (whoever built it stands inside: same x and z as the castle, y 0.42 when it is whole)
  castle_row: p('castle_row', 'ladrillos', 'bricks'),
  castle_walls: p('castle_walls', 'pared', 'wall'),
  castle: p('castle', 'castillo', 'castle'),
  castle_door: p('castle_door', 'castillo', 'castle'),
  brick: p('brick', 'ladrillo', 'brick'),
  campfire: m('ga_campfire', 1, 'fogata', 'campfire'),
  // ── inside ──
  bed: m('fu_bed', 1.15, 'cama', 'bed'),
  table: m('fu_table', 1.1, 'mesa', 'table'),
  chair: m('fu_chair', 1.1, 'silla', 'chair'),
  armchair: m('fu_armchair', 1.1, 'sillón', 'armchair'),
  floor_lamp: m('fu_lamp_floor', 1.1, 'lámpara', 'lamp'),
  bookshelf: m('fu_bookshelf', 1.15, 'librero', 'bookshelf'),
  books: m('fu_books', 1.5, 'libros', 'books'),
  rug: m('fu_rug_round', 1.3, 'tapete', 'rug'),
  piano: m('fu_piano', 1.2, 'piano', 'piano'),
  globe: m('fu_globe', 1.3, 'globo terráqueo', 'globe'),
  telescope: m('fu_telescope', 1.15, 'telescopio', 'telescope'),
  teddy: m('fu_teddy', 1.1, 'osito de peluche', 'teddy bear'),
  music_box: m('fu_music_box', 1.4, 'cajita de música', 'music box'),
  trophy: m('fu_trophy', 1.3, 'trofeo', 'trophy'),
  blocks: m('fu_blocks', 1.7, 'bloques', 'blocks'),
  toy_train: m('fu_train', 1.1, 'tren de juguete', 'toy train'),
  easel: m('fu_easel', 1.1, 'caballete', 'easel'),
  chest: m('fu_treasure_chest', 1, 'cofre', 'treasure chest'),
  star_jar: m('fu_star_jar', 1.5, 'frasco de estrellas', 'jar of stars'),
  lantern: m('fu_lantern_paper', 1.3, 'linterna', 'lantern'),
  plant: m('fu_plant_big', 1.2, 'planta', 'plant'),
  cauldron: m('cauldron_big', 0.55, 'caldero', 'cauldron'),
  // ── things ──
  letter: p('letter', 'carta', 'letter'),
  star_box: p('star_box', 'caja de estrellas', 'box of stars'),
  mirror: p('mirror', 'espejo', 'mirror'),
  map: p('map', 'mapa', 'map'),
  compass: p('compass', 'brújula', 'compass'),
  gift: m('box_medium', 1, 'regalo', 'gift'),
  key: m('key', 3, 'llave', 'key'),
  coin: m('coin', 2.8, 'moneda', 'coin'),
  crystal: m('crystal', 2.4, 'cristal', 'crystal'),
  feather: m('feather', 2.4, 'pluma', 'feather'),
  potion: m('potion_0', 2.6, 'poción', 'potion'),
  boot: m('old_boot', 2.6, 'bota', 'boot'),
  ball: m('beach_ball', 0.75, 'pelota', 'ball'),
  basket: m('ga_picnic', 0.85, 'día de campo', 'picnic'),
  blanket: m('ga_blanket', 0.85, 'cobija', 'blanket'),
  watering_can: m('ga_watering_can', 1.4, 'regadera', 'watering can'),
  wheelbarrow: m('ga_wheelbarrow', 0.9, 'carretilla', 'wheelbarrow'),
  crates: m('crate_stack', 0.9, 'cajas', 'boxes'),
  flags: m('bunting', 0.62, 'banderines', 'little flags'),
  star: m('star', 2.6, 'estrella', 'star'),
  heart: m('heart', 2.4, 'corazón', 'heart'),
  // ── food ──
  apple: m('apple', 2.4, 'manzana', 'apple'),
  banana: m('banana', 2.4, 'plátano', 'banana'),
  strawberry: m('strawberry', 2.4, 'fresa', 'strawberry'),
  carrot: m('carrot', 2.2, 'zanahoria', 'carrot'),
  cookie: m('cookie', 2.6, 'galleta', 'cookie'),
  cupcake: m('cupcake', 2.4, 'pastelito', 'cupcake'),
  sweet_bread: m('pan_dulce', 2.6, 'pan dulce', 'sweet bread'),
  hot_chocolate: m('hot_chocolate', 2.4, 'chocolate caliente', 'hot chocolate'),
  honey: m('honey_jar', 2.4, 'miel', 'honey'),
  tea: m('tea', 2.2, 'té', 'tea'),
  acorn: m('acorn', 2.6, 'bellota', 'acorn'),
  // ── small animals ──
  butterfly: m('butterfly', 2, 'mariposa', 'butterfly'),
  bee: m('bee', 2.2, 'abeja', 'bee'),
  ladybug: m('ladybug', 2.2, 'catarina', 'ladybug'),
  snail: m('snail', 2.2, 'caracol', 'snail'),
  dragonfly: m('dragonfly', 2, 'libélula', 'dragonfly'),
  firefly: m('firefly', 2.2, 'luciérnaga', 'firefly'),
  crab: m('crab_deco', 1.1, 'cangrejo', 'crab'),
  fish: m('fish_gold', 1.7, 'pez', 'fish'),
  clownfish: m('fish_clown', 1.7, 'pez payaso', 'clownfish'),
  seahorse: m('seahorse', 1.8, 'caballito de mar', 'seahorse'),
  manta: m('manta_ray', 1.7, 'mantarraya', 'manta ray'),
  // ── sky (paper) ──
  moon: p('moon', 'luna', 'moon'),
  sun: p('sun', 'sol', 'sun'),
  cloud: p('cloud', 'nube', 'cloud'),
  rainbow: p('rainbow', 'arcoíris', 'rainbow'),
  big_star: p('big_star', 'estrella', 'star'),
} satisfies Record<string, PropDef>;

export type PropId = keyof typeof DEFS;
export const PROPS: Readonly<Record<PropId, PropDef>> = DEFS;
export const PROP_IDS = Object.keys(DEFS) as PropId[];
