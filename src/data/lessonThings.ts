/**
 * Everything the 3D pictures of the study packs can show, by a simple English name (docs/CONTENT_FORMAT.md).
 *
 *  - `{ "kind": "thing", "is": "drum" }` shows one of these alone.
 *  - `ContentPack.pictures` puts them in a place, with the children of the lessons (`LESSON_PEOPLE`), the
 *    island friends (by their id) or the player's own character ('you').
 *
 * Packs are data that travel without the app, so a name here is for ever: never rename or remove one.
 */
import type { AvatarSpec, EquippedOutfit, Hex, ItemId, PictureAct, PicturePlace } from '../core/types';

export interface LessonThing {
  /** The word as a child reads it, and its Spanish. */
  en: string;
  es: string;
  /** Its shape: an item of the game (furniture, a find, a treat, a piece of clothing) or a model by its id. */
  item?: ItemId;
  model?: string;
  colors?: Hex[];
  /** Something for the hand: what `holds` can name. */
  held?: true;
  /** In the hand it hangs from its top (a lantern), instead of standing on the fist. */
  hangs?: true;
  /** It gives light: at night there is a glow around it. */
  lamp?: true;
  /** It hangs on the wall behind (y = its middle). */
  wall?: true;
  /** Times the size of its model, so that it fits beside a character about 1 tall. */
  size?: number;
  /** What is asked of its model. */
  ask?: Readonly<Record<string, number | string>>;
  /** By itself, only this much of it from the top is framed (the balloon without its long string). */
  top?: number;
  /** The same from its feet up (the legs of somebody). */
  low?: number;
  /** A part of the body: somebody of the lessons, with a ring of light round it and an arrow (src/engine/lesson/body.ts). */
  body?: BodyPart;
}

/** The parts of the body that a picture can point at. */
export type BodyPart = 'head' | 'eyes' | 'eye' | 'ears' | 'ear' | 'nose' | 'mouth' | 'tummy' | 'arms' | 'arm' | 'hands' | 'hand' | 'legs' | 'leg' | 'feet' | 'foot' | 'tail';

const item = (id: ItemId, en: string, es: string, more: Partial<LessonThing> = {}): LessonThing => ({ en, es, item: id, ...more });
const part = (body: BodyPart, en: string, es: string): LessonThing => ({ en, es, body });
const made = (model: string, en: string, es: string, more: Partial<LessonThing> = {}): LessonThing => ({ en, es, model, ...more });

export const LESSON_THINGS: Readonly<Record<string, LessonThing>> = {
  // ── at home ──
  bed: item('fu_bed', 'bed', 'cama'), table: item('fu_table', 'table', 'mesa'), round_table: item('fu_table_round', 'round table', 'mesa redonda'),
  desk: item('fu_desk', 'desk', 'escritorio'), chair: item('fu_chair', 'chair', 'silla'), armchair: item('fu_armchair', 'armchair', 'sillón'), sofa: item('fu_sofa', 'sofa', 'sofá'),
  bookshelf: item('fu_bookshelf', 'bookshelf', 'librero'), books: item('fu_books', 'books', 'libros'), lamp: item('fu_lamp_table', 'lamp', 'lámpara'),
  floor_lamp: item('fu_lamp_floor', 'floor lamp', 'lámpara de pie'), clock: item('fu_clock', 'clock', 'reloj', { wall: true }), mirror: item('fu_mirror', 'mirror', 'espejo', { wall: true }),
  poster: item('fu_poster_rainbow', 'poster', 'póster', { wall: true }), picture_frame: item('fu_frame', 'picture', 'cuadro', { wall: true }), rug: item('fu_rug_round', 'rug', 'tapete'),
  cushion: item('fu_cushion', 'cushion', 'cojín'), wardrobe: item('fu_wardrobe', 'wardrobe', 'ropero'), dresser: item('fu_dresser', 'dresser', 'cómoda'),
  nightstand: item('fu_nightstand', 'nightstand', 'buró'), toy_box: item('fu_toy_chest', 'toy box', 'baúl de juguetes'), ball: item('fu_ball', 'ball', 'pelota'),
  blocks: item('fu_blocks', 'blocks', 'cubos'), teddy_bear: item('fu_teddy', 'teddy bear', 'osito de peluche'), toy_train: item('fu_train', 'train', 'trenecito'),
  globe: item('fu_globe', 'globe', 'globo terráqueo'), plant: item('fu_plant', 'plant', 'planta'), big_plant: item('fu_plant_big', 'big plant', 'planta grande'),
  cactus: item('fu_cactus', 'cactus', 'cactus'), vase: item('fu_vase', 'vase', 'florero'), piano: item('fu_piano', 'piano', 'piano'), radio: item('fu_radio', 'radio', 'radio'),
  easel: item('fu_easel', 'easel', 'caballete'), fish_tank: item('fu_aquarium', 'fish tank', 'pecera grande'), fishbowl: item('fu_fishbowl', 'fishbowl', 'pecera'),
  tent: item('fu_tent', 'tent', 'casita de cobijas'), telescope: item('fu_telescope', 'telescope', 'telescopio'), trophy: item('fu_trophy', 'trophy', 'trofeo'),
  rocking_horse: item('fu_rocking_horse', 'rocking horse', 'caballito'), music_box: item('fu_music_box', 'music box', 'cajita de música'), tea_set: item('fu_tea_set', 'tea set', 'juego de té'),
  hammock: item('fu_hammock', 'hammock', 'hamaca'), piggy_bank: item('fu_piggy', 'piggy bank', 'alcancía'), gifts: item('fu_gifts', 'gifts', 'regalos'), treasure_chest: item('fu_treasure_chest', 'treasure chest', 'cofre'),
  // ── outside ──
  tree: made('wo_tree', 'tree', 'árbol'), apple_tree: item('ga_tree', 'apple tree', 'manzano'), pine_tree: made('wo_pine', 'pine tree', 'pino'), christmas_tree: made('wo_xmas', 'Christmas tree', 'árbol de Navidad'), palm_tree: made('palm', 'palm tree', 'palmera', { size: 0.74 }),
  bush: made('wo_bush', 'bush', 'arbusto'), flowers: item('ga_tulips', 'flowers', 'flores'), sunflowers: item('ga_sunflowers', 'sunflowers', 'girasoles'), roses: item('ga_rosebush', 'roses', 'rosal'),
  bench: item('ga_bench', 'bench', 'banca'), slide: item('ga_slide', 'slide', 'resbaladilla'), swing: item('ga_swing', 'swing', 'columpio'), sandbox: item('ga_sandbox', 'sandbox', 'arenero'),
  trampoline: item('ga_trampoline', 'trampoline', 'brincolín'), fountain: item('ga_fountain', 'fountain', 'fuente'), pond: item('ga_pond', 'pond', 'estanque', { ask: { duck: 0 } }),
  picnic_table: item('ga_picnic', 'picnic table', 'mesa de picnic'), blanket: item('ga_blanket', 'blanket', 'mantel'), treehouse: item('ga_treehouse', 'treehouse', 'casita del árbol'),
  well: item('ga_well', 'well', 'pozo'), windmill: item('ga_windmill', 'windmill', 'molino'), wheelbarrow: item('ga_wheelbarrow', 'wheelbarrow', 'carretilla'), scarecrow: item('ga_scarecrow', 'scarecrow', 'espantapájaros'),
  vegetables: item('ga_veggies', 'vegetables', 'verduras'), campfire: item('ga_campfire', 'campfire', 'fogata'), street_lamp: item('ga_lamp', 'street lamp', 'farol'), beehive: item('ga_beehive', 'beehive', 'colmena'),
  dog_house: item('ga_pethouse', 'dog house', 'casa del perro'), rock: made('wo_rock', 'rock', 'piedra'), log: made('wo_log', 'log', 'tronco'), stump: made('wo_stump', 'tree stump', 'tocón'),
  mushrooms: made('mushrooms', 'mushrooms', 'hongos'), reeds: made('reeds', 'reeds', 'juncos'),
  // ── small things of the islands ──
  apple: item('f_apple', 'apple', 'manzana'), banana: item('f_banana', 'banana', 'plátano'), orange: item('f_orange', 'orange', 'naranja'), strawberry: item('f_strawberry', 'strawberry', 'fresa'),
  cherries: item('f_cherry', 'cherries', 'cerezas'), carrot: item('f_carrot', 'carrot', 'zanahoria'), pumpkin: item('f_pumpkin', 'pumpkin', 'calabaza'), coconut: item('f_coconut', 'coconut', 'coco'), mango: item('f_mango', 'mango', 'mango'),
  cookie: item('t_cookie', 'cookie', 'galleta'), cupcake: item('t_cupcake', 'cupcake', 'panquecito'), candy: item('t_candy', 'candy', 'dulce'), bread: item('t_concha', 'sweet bread', 'pan dulce'), honey: item('t_honey', 'honey', 'miel'),
  shell: item('f_shell_fan', 'shell', 'concha'), starfish: item('f_starfish', 'starfish', 'estrella de mar'), butterfly: item('f_butterfly', 'butterfly', 'mariposa'), bee: item('f_bee', 'bee', 'abeja'),
  ladybug: item('f_ladybug', 'ladybug', 'catarina'), snail: item('f_snail', 'snail', 'caracol'), dragonfly: item('f_dragonfly', 'dragonfly', 'libélula'), fish: item('f_fish_gold', 'fish', 'pez'),
  flower: item('f_daisy', 'flower', 'flor'), rose: item('f_rose', 'rose', 'rosa'), sunflower: item('f_sunflower', 'sunflower', 'girasol'), acorn: item('f_acorn', 'acorn', 'bellota'), pinecone: item('f_pinecone', 'pinecone', 'piña de pino'),
  feather: item('f_feather', 'feather', 'pluma'), key: item('f_key', 'key', 'llave'), coin: item('f_coin', 'coin', 'moneda'), bottle: item('f_bottle', 'bottle', 'botella'), gem: item('f_gem_pink', 'gem', 'gema'), boot: item('f_boot', 'boot', 'bota'),
  // ── for the hand ──
  balloon: item('o_balloon_birthday', 'balloon', 'globo', { held: true, top: 0.56 }), umbrella: item('o_umbrella_dots', 'umbrella', 'paraguas', { held: true }), ice_cream: item('o_icecream_strawberry', 'ice cream', 'helado', { held: true }),
  lollipop: item('o_lollipop_swirl', 'lollipop', 'paleta', { held: true }), kite: item('o_kite', 'kite', 'papalote', { held: true, top: 0.66 }), camera: item('o_camera_toy', 'camera', 'cámara', { held: true }),
  watering_can: item('o_can_droplet', 'watering can', 'regadera', { held: true }), lantern: made('wo_lantern', 'lantern', 'farolito', { held: true, hangs: true, lamp: true }), net: item('o_net_blue', 'net', 'red', { held: true }),
  pinwheel: item('o_pinwheel_rainbow', 'pinwheel', 'rehilete', { held: true }), maraca: item('o_maraca_feria', 'maraca', 'maraca', { held: true }), surfboard: item('o_surfboard', 'surfboard', 'tabla de surf', { held: true }),
  fan: item('o_fan', 'fan', 'abanico', { held: true }), hot_chocolate: item('o_cocoa_mug', 'hot chocolate', 'chocolate caliente', { held: true }), book: item('o_book_adventure', 'book', 'libro', { held: true }), wand: item('o_wand_star', 'magic wand', 'varita mágica', { held: true }),
  // ── clothes ──
  hat: item('o_straw_classic', 'hat', 'sombrero'), cap: item('o_cap_sunny', 'cap', 'gorra'), dress: item('o_dress_gingham', 'dress', 'vestido'), shirt: item('o_shirt_star', 'T-shirt', 'playera'), shoes: item('o_sneakers_coral', 'shoes', 'zapatos'),
  boots: item('o_boots_puddle', 'boots', 'botas'), socks: item('o_socks_stripes', 'socks', 'calcetines'), glasses: item('o_glasses_reading', 'glasses', 'lentes'), crown: item('o_crown_stars', 'crown', 'corona'), sweater: item('o_sweater_mint', 'sweater', 'suéter'), raincoat: item('o_raincoat_drops', 'raincoat', 'impermeable'),
  // ── animals (src/engine/models/lesson/animals.ts) ──
  cow: made('an_cow', 'cow', 'vaca'), pig: made('an_pig', 'pig', 'cerdito'), hen: made('an_hen', 'hen', 'gallina'), rooster: made('an_rooster', 'rooster', 'gallo'), chick: made('an_chick', 'chick', 'pollito'),
  duck: made('an_duck', 'duck', 'pato'), goose: made('an_goose', 'goose', 'ganso'), sheep: made('an_sheep', 'sheep', 'oveja'), goat: made('an_goat', 'goat', 'cabra'), horse: made('an_horse', 'horse', 'caballo'),
  cat: made('an_cat', 'cat', 'gato'), dog: made('an_dog', 'dog', 'perro'), rabbit: made('an_rabbit', 'rabbit', 'conejo'), mouse: made('an_mouse', 'mouse', 'ratón'), frog: made('an_frog', 'frog', 'rana'), turtle: made('an_turtle', 'turtle', 'tortuga'),
  bird: made('an_bird', 'bird', 'pájaro'), owl: made('an_owl', 'owl', 'búho'), squirrel: made('an_squirrel', 'squirrel', 'ardilla'), deer: made('an_deer', 'deer', 'venado'), fox: made('an_fox', 'fox', 'zorro'), bear: made('an_bear', 'bear', 'oso'),
  wolf: made('an_wolf', 'wolf', 'lobo'), skunk: made('an_skunk', 'skunk', 'zorrillo'), snake: made('an_snake', 'snake', 'serpiente'), spider: made('an_spider', 'spider', 'araña'), dolphin: made('an_dolphin', 'dolphin', 'delfín'),
  // ── toys, music and school (src/engine/models/lesson/things.ts) ──
  drum: made('wo_drum', 'drum', 'tambor'), doll: made('wo_doll', 'doll', 'muñeca'), donut: made('wo_donut', 'donut', 'dona', { held: true }), ticket: made('wo_ticket', 'ticket', 'boleto', { held: true }), nuts: made('wo_nuts', 'nuts', 'nueces'), nest: made('wo_nest', 'nest', 'nido'),
  knife: made('wo_knife', 'knife', 'cuchillo'), knot: made('wo_knot', 'knot', 'nudo'), drink: made('wo_drink', 'drink', 'bebida', { held: true }), pencil: made('wo_pencil', 'pencil', 'lápiz', { held: true }), phone: made('wo_phone', 'phone', 'teléfono', { held: true }),
  bag: made('wo_bag', 'bag', 'bolsa', { held: true }), ribbon: made('wo_ribbon', 'ribbon', 'listón'), video: made('wo_video', 'video', 'video'), heart: made('wo_heart', 'heart', 'corazón', { held: true }), microphone: made('wo_microphone', 'microphone', 'micrófono', { held: true }),
  guitar: made('wo_guitar', 'guitar', 'guitarra', { held: true }), trumpet: made('wo_trumpet', 'trumpet', 'trompeta', { held: true }), soccer_ball: made('wo_soccer_ball', 'soccer ball', 'balón de futbol', { held: true }), basketball: made('wo_basketball', 'basketball', 'balón de básquet', { held: true }),
  skateboard: made('wo_skateboard', 'skateboard', 'patineta'), medal: made('wo_medal', 'medal', 'medalla'), puzzle: made('wo_puzzle', 'puzzle', 'rompecabezas'), robot: made('wo_robot', 'robot', 'robot'), dice: made('wo_dice', 'dice', 'dados'),
  backpack: made('wo_backpack', 'backpack', 'mochila'), notebook: made('wo_notebook', 'notebook', 'cuaderno', { held: true }), eraser: made('wo_eraser', 'eraser', 'goma'), scissors: made('wo_scissors', 'scissors', 'tijeras'), crayons: made('wo_crayons', 'crayons', 'crayones'),
  paintbrush: made('wo_paintbrush', 'paintbrush', 'pincel', { held: true }), paints: made('wo_paints', 'paints', 'pinturas'), drawing: made('wo_drawing', 'drawing', 'dibujo', { held: true }), letter: made('wo_letter', 'letter', 'carta', { held: true }), computer: made('wo_computer', 'computer', 'computadora'),
  // ── food and the kitchen (src/engine/models/lesson/food.ts) ──
  cup: made('wo_cup', 'cup', 'taza'), glass: made('wo_glass', 'glass', 'vaso'), plate: made('wo_plate', 'plate', 'plato'), bowl: made('wo_bowl', 'bowl', 'tazón'), spoon: made('wo_spoon', 'spoon', 'cuchara', { held: true }), fork: made('wo_fork', 'fork', 'tenedor', { held: true }),
  milk: made('wo_milk', 'milk', 'leche'), juice: made('wo_juice', 'juice', 'jugo'), eggs: made('wo_eggs', 'eggs', 'huevos'), cheese: made('wo_cheese', 'cheese', 'queso'), sandwich: made('wo_sandwich', 'sandwich', 'sándwich', { held: true }), pizza: made('wo_pizza', 'pizza', 'pizza'),
  cake: made('wo_cake', 'cake', 'pastel'), soup: made('wo_soup', 'soup', 'sopa'), pancakes: made('wo_pancakes', 'pancakes', 'hot cakes'), popcorn: made('wo_popcorn', 'popcorn', 'palomitas'), basket: made('wo_basket', 'basket', 'canasta'), box: made('wo_box', 'box', 'caja'),
  tap: made('wo_tap', 'tap', 'llave del agua'), stove: made('wo_stove', 'stove', 'estufa'), fridge: made('wo_fridge', 'fridge', 'refrigerador'), sink: made('wo_sink', 'sink', 'fregadero'), toothbrush: made('wo_toothbrush', 'toothbrush', 'cepillo de dientes', { held: true }), soap: made('wo_soap', 'soap', 'jabón'),
  door: made('wo_door', 'door', 'puerta'), window: made('wo_window', 'window', 'ventana', { wall: true }), rainy_window: made('wo_window', 'window', 'ventana', { wall: true, ask: { rain: 1 } }), tv: made('wo_tv', 'TV', 'tele'),
  // ── vehicles, buildings and weather (src/engine/models/lesson/town.ts) ──
  car: made('wo_car', 'car', 'coche'), bus: made('wo_bus', 'bus', 'camión'), truck: made('wo_truck', 'truck', 'camión de carga'), van: made('wo_van', 'van', 'camioneta'), bike: made('wo_bike', 'bike', 'bici'), boat: made('wo_boat', 'boat', 'barco'), plane: made('wo_plane', 'plane', 'avión'), train: made('wo_train', 'train', 'tren'), tractor: made('wo_tractor', 'tractor', 'tractor'),
  house: made('wo_house', 'house', 'casa'), school: made('wo_school', 'school', 'escuela'), hospital: made('wo_hospital', 'hospital', 'hospital'), library: made('wo_library', 'library', 'biblioteca'), bakery: made('wo_bakery', 'bakery', 'panadería'), store: made('wo_store', 'store', 'tienda'), bank: made('wo_bank', 'bank', 'banco'),
  museum: made('wo_museum', 'museum', 'museo'), movie_theater: made('wo_movie_theater', 'movie theater', 'cine'), restaurant: made('wo_restaurant', 'restaurant', 'restaurante'), fire_station: made('wo_fire_station', 'fire station', 'estación de bomberos'), toy_store: made('wo_toy_store', 'toy store', 'juguetería'), barn: made('wo_barn', 'barn', 'granero'), farm: made('wo_farm', 'farm', 'granja'), castle: made('wo_castle', 'castle', 'castillo'),
  bridge: made('wo_bridge', 'bridge', 'puente'), cave: made('wo_cave', 'cave', 'cueva'), fence: made('wo_fence', 'fence', 'cerca'), mailbox: made('wo_mailbox', 'mailbox', 'buzón'), traffic_light: made('wo_traffic_light', 'traffic light', 'semáforo'), bus_stop: made('wo_bus_stop', 'bus stop', 'parada del camión'),
  sun: made('wo_sun', 'sun', 'sol'), moon: made('wo_moon', 'moon', 'luna'), cloud: made('wo_cloud', 'cloud', 'nube'), rain: made('wo_rain', 'rain', 'lluvia'), rainbow: made('wo_rainbow', 'rainbow', 'arcoíris'), snowman: made('wo_snowman', 'snowman', 'mono de nieve'), haystack: made('wo_haystack', 'hay', 'paja'), corn: made('wo_corn', 'corn', 'maíz'),
  // ── the basics: the body ──
  head: part('head', 'head', 'cabeza'), eyes: part('eyes', 'eyes', 'ojos'), eye: part('eye', 'eye', 'ojo'), ears: part('ears', 'ears', 'orejas'), ear: part('ear', 'ear', 'oreja'), nose: part('nose', 'nose', 'nariz'), mouth: part('mouth', 'mouth', 'boca'),
  tummy: part('tummy', 'tummy', 'panza'), arms: part('arms', 'arms', 'brazos'), arm: part('arm', 'arm', 'brazo'), hands: part('hands', 'hands', 'manos'), hand: part('hand', 'hand', 'mano'),
  legs: part('legs', 'legs', 'piernas'), leg: part('leg', 'leg', 'pierna'), feet: part('feet', 'feet', 'pies'), foot: part('foot', 'foot', 'pie'), tail: part('tail', 'tail', 'cola'),
  // ── the basics: more clothes, and the bathroom (src/engine/models/lesson/base_things.ts) ──
  pants: made('wo_pants', 'pants', 'pantalón'), skirt: made('wo_skirt', 'skirt', 'falda'), gloves: made('wo_gloves', 'gloves', 'guantes'), jacket: item('o_jacket', 'jacket', 'chamarra'), coat: item('o_coat_sky', 'coat', 'abrigo'), scarf: item('o_scarf_rainbow', 'scarf', 'bufanda'),
  pajamas: item('o_pajama_stripes', 'pajamas', 'pijama'), sandals: item('o_sandals_sand', 'sandals', 'sandalias'), sunglasses: item('o_shades_sea', 'sunglasses', 'lentes de sol'), watch: made('wo_watch', 'watch', 'reloj de pulsera'),
  bathtub: made('wo_bathtub', 'bathtub', 'tina'), toilet: made('wo_toilet', 'toilet', 'excusado'), towel: made('wo_towel', 'towel', 'toalla'), tooth: made('wo_tooth', 'tooth', 'diente'),
  // ── the basics: short words that are easy to draw ──
  bone: made('wo_bone', 'bone', 'hueso'), cube: made('wo_cube', 'cube', 'cubo'), pen: made('wo_pen', 'pen', 'pluma', { held: true }), pot: made('wo_pot', 'pot', 'olla'), map: made('wo_map', 'map', 'mapa', { held: true }), web: made('wo_web', 'web', 'telaraña'),
  ship: made('wo_ship', 'ship', 'barco grande'), helicopter: made('wo_helicopter', 'helicopter', 'helicóptero'), rocket: made('wo_rocket', 'rocket', 'cohete'),
  // ── the basics: more food (src/engine/models/lesson/base_food.ts) ──
  water: made('wo_water', 'water', 'agua'), loaf: made('wo_loaf', 'bread', 'pan'), chicken: made('wo_chicken', 'chicken', 'pollo'), rice: made('wo_rice', 'rice', 'arroz'), beans: made('wo_beans', 'beans', 'frijoles'), salad: made('wo_salad', 'salad', 'ensalada'),
  tomato: made('wo_tomato', 'tomato', 'jitomate'), potato: made('wo_potato', 'potato', 'papa'), lemon: made('wo_lemon', 'lemon', 'limón'), grapes: made('wo_grapes', 'grapes', 'uvas'), pear: made('wo_pear', 'pear', 'pera'), watermelon: made('wo_watermelon', 'watermelon', 'sandía'),
  chips: made('wo_chips', 'chips', 'papitas'), taco: made('wo_taco', 'taco', 'taco', { held: true }), butter: made('wo_butter', 'butter', 'mantequilla'),
  // ── the basics: the weather and the seasons (src/engine/models/lesson/weather.ts) ──
  snow: made('wo_snow', 'snow', 'nieve'), wind: made('wo_wind', 'wind', 'viento'), storm: made('wo_storm', 'storm', 'tormenta'), leaves: made('wo_leaves', 'leaves', 'hojas'),
  spring: made('wo_spring', 'spring', 'primavera'), summer: made('wo_summer', 'summer', 'verano'), fall: made('wo_fall', 'fall', 'otoño'), winter: made('wo_winter', 'winter', 'invierno'),
};

/** Somebody of the lessons: always the same look, so a child gets to know them. */
export interface LessonPerson {
  /** How a text calls them. */
  name: string;
  /** For the pronouns of the packs. */
  is: 'she' | 'he';
  avatar: AvatarSpec;
  outfit: EquippedOutfit;
  /** Times the size of a child. */
  size?: number;
}
const who = (name: string, is: 'she' | 'he', species: AvatarSpec['species'], fur: Hex, belly: Hex, accent: Hex, eyes: AvatarSpec['eyes'], outfit: EquippedOutfit, size?: number): LessonPerson =>
  ({ name, is, avatar: { species, fur, belly, accent, eyes }, outfit, ...(size ? { size } : {}) });

/** The children of Miss Robin's class and their families. */
export const LESSON_PEOPLE: Readonly<Record<string, LessonPerson>> = {
  ana: who('Ana', 'she', 'conejito', '#F6E4D6', '#FFFDF8', '#F7A9B8', 'sparkle', { body: 'o_dress_gingham', head: 'o_bow_peach' }),
  leo: who('Leo', 'he', 'perrito', '#DDAE7C', '#FFF3E2', '#A9744A', 'oval', { body: 'o_shirt_wave', head: 'o_cap_sunny' }),
  mia: who('Mía', 'she', 'gatito', '#F4B183', '#FFF4E6', '#E58A5A', 'sparkle', { body: 'o_overalls_sky', neck: 'o_bowtie_frosting' }),
  beto: who('Beto', 'he', 'osito', '#A87C5C', '#F1D9BE', '#7C5A44', 'dot', { body: 'o_sweater_mint', face: 'o_glasses_mint' }),
  lupe: who('Lupe', 'she', 'zorrito', '#F0925E', '#FFF6EA', '#7A4B3A', 'oval', { body: 'o_dress_sunflower', head: 'o_flowercrown_daisy' }),
  nico: who('Nico', 'he', 'panda', '#FBFAF7', '#FFFFFF', '#4A4458', 'dot', { body: 'o_vest_explorer' }),
  caro: who('Caro', 'she', 'ajolote', '#F9B9CC', '#FFF1F5', '#E86A9E', 'sparkle', { body: 'o_shirt_star', head: 'o_headphones_mint' }),
  memo: who('Memo', 'he', 'gatito', '#9FA9BE', '#F3F5FA', '#6F7A93', 'oval', { body: 'o_overalls_garden' }),
  grandma: who('Grandma', 'she', 'conejito', '#E9E3EC', '#FFFFFF', '#C9B4D9', 'dot', { body: 'o_apron_flour', face: 'o_glasses_reading' }, 1.12),
  grandpa: who('Grandpa', 'he', 'osito', '#CFC6BE', '#FBF6EF', '#9C8F86', 'dot', { body: 'o_vest_cozy', head: 'o_straw_classic' }, 1.18),
  mom: who('Mom', 'she', 'gatito', '#F0C9A6', '#FFF8EE', '#D99A6C', 'oval', { body: 'o_dress_tide' }, 1.22),
  dad: who('Dad', 'he', 'perrito', '#B98A62', '#FBEBD6', '#7E5B3E', 'oval', { body: 'o_shirt_team' }, 1.28),
  baby: who('the baby', 'he', 'osito', '#F3D9BF', '#FFFBF2', '#E9B98F', 'dot', { head: 'o_beanie_marshmallow' }, 0.62),
  prince: who('the prince', 'he', 'zorrito', '#F2B27A', '#FFF7EA', '#B9774A', 'oval', { head: 'o_crown_stars', back: 'o_cape_castle' }),
  princess: who('the princess', 'she', 'unicornio', '#FDFBFF', '#FFFFFF', '#F7A9CF', 'sparkle', { head: 'o_tiara_coral', body: 'o_gown_roses' }),
  farmer: who('the farmer', 'he', 'perrito', '#D8B08C', '#FFF2E0', '#A97E58', 'dot', { body: 'o_overalls_sky', head: 'o_straw_picnic' }, 1.2),
  chef: who('the chef', 'he', 'panda', '#FBFAF7', '#FFFFFF', '#4A4458', 'dot', { body: 'o_apron_painter', head: 'o_chef_bakery' }, 1.15),
};

/** Checked by the validator of the packs (the core cannot import this file: it gets the lists). */
export const LESSON_PLACES: readonly PicturePlace[] = ['park', 'forest', 'farm', 'beach', 'street', 'bedroom', 'living', 'kitchen', 'classroom', 'stage', 'map', 'plain', 'bathroom', 'snow'];
export const LESSON_ACTS: readonly PictureAct[] = [
  'stand', 'wave', 'cheer', 'point', 'walk', 'run', 'jump', 'sit', 'sleep', 'think', 'sad', 'angry', 'laugh', 'surprise', 'read', 'write', 'paint', 'sing', 'dance', 'guitar', 'drum',
  'eat', 'drink', 'kick', 'catch', 'swim', 'fish', 'water', 'kite', 'photo', 'phone', 'carry', 'climb', 'cook', 'raise', 'clap', 'listen', 'shh', 'brush', 'wash',
];
