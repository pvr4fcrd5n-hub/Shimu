/**
 * Model kit (lead-owned): the list of 3D shapes that exist for items. Catalog items may only use
 * these `model` ids (a test enforces it); the engine registers one factory per id.
 * Variety comes from colours: an item passes `colors: Hex[]` (the slots listed in `colors`),
 * so one shape makes many items. Pick colours from the palette in docs/ART_BIBLE.md.
 */
import type { OutfitSlot } from '../core/types';

export type FindTag = 'concha' | 'bicho' | 'pez' | 'fruta' | 'flor' | 'tesoro';

export interface OutfitModel {
  id: string;
  slot: OutfitSlot;
  /** What the shape is, in Spanish (a hint for naming items, not a player-facing name). */
  es: string;
  /** Meaning of each colour slot, in order. */
  colors: string[];
}

export const OUTFIT_MODELS: readonly OutfitModel[] = [
  // ── head ──
  { id: 'hat_cap', slot: 'head', es: 'gorra con visera', colors: ['gorra', 'visera', 'botón'] },
  { id: 'hat_straw', slot: 'head', es: 'sombrero de paja con listón', colors: ['paja', 'listón'] },
  { id: 'hat_beanie', slot: 'head', es: 'gorrito tejido con pompón', colors: ['gorro', 'doblez', 'pompón'] },
  { id: 'hat_party', slot: 'head', es: 'gorrito de fiesta (cono) con pompón', colors: ['cono', 'franjas', 'pompón'] },
  { id: 'hat_crown', slot: 'head', es: 'corona con joyas', colors: ['corona', 'joyas'] },
  { id: 'hat_flower_crown', slot: 'head', es: 'corona de flores', colors: ['flores', 'flores 2', 'hojas'] },
  { id: 'hat_bow', slot: 'head', es: 'moño grande', colors: ['moño', 'nudo'] },
  { id: 'hat_chef', slot: 'head', es: 'gorro de chef', colors: ['gorro', 'banda'] },
  { id: 'hat_explorer', slot: 'head', es: 'sombrero de explorador', colors: ['sombrero', 'banda'] },
  { id: 'hat_wizard', slot: 'head', es: 'sombrero de mago con estrellas', colors: ['sombrero', 'banda', 'estrellas'] },
  { id: 'hat_headphones', slot: 'head', es: 'audífonos', colors: ['diadema', 'orejeras'] },
  { id: 'hat_sprout', slot: 'head', es: 'brotecito de dos hojas', colors: ['hojas', 'tallo'] },
  { id: 'hat_antennae', slot: 'head', es: 'diadema con antenitas de estrella', colors: ['diadema', 'estrellas'] },
  { id: 'hat_astro', slot: 'head', es: 'casco espacial', colors: ['casco', 'visor', 'antena'] },
  { id: 'hat_sombrero', slot: 'head', es: 'sombrero de fiesta de ala ancha', colors: ['sombrero', 'bordado', 'borlas'] },
  { id: 'hat_winter', slot: 'head', es: 'gorro de invierno con borla', colors: ['gorro', 'borde', 'borla'] },
  { id: 'hat_tiara', slot: 'head', es: 'tiara de conchas y perlas', colors: ['tiara', 'perlas'] },
  { id: 'hat_mushroom', slot: 'head', es: 'gorro de honguito', colors: ['sombrerillo', 'lunares'] },
  // ── face ──
  { id: 'glasses_round', slot: 'face', es: 'lentes redondos', colors: ['armazón'] },
  { id: 'glasses_star', slot: 'face', es: 'lentes de estrella', colors: ['armazón'] },
  { id: 'glasses_heart', slot: 'face', es: 'lentes de corazón', colors: ['armazón'] },
  { id: 'shades', slot: 'face', es: 'lentes de sol', colors: ['armazón', 'micas'] },
  { id: 'goggles', slot: 'face', es: 'goggles de aviador o de buceo', colors: ['armazón', 'micas', 'correa'] },
  { id: 'mustache', slot: 'face', es: 'bigote', colors: ['bigote'] },
  { id: 'nose_red', slot: 'face', es: 'nariz roja de reno', colors: ['nariz'] },
  // ── neck ──
  { id: 'scarf', slot: 'neck', es: 'bufanda', colors: ['bufanda', 'rayas'] },
  { id: 'paliacate', slot: 'neck', es: 'paliacate al cuello', colors: ['tela', 'puntitos'] },
  { id: 'bowtie', slot: 'neck', es: 'corbata de moño', colors: ['moño', 'nudo'] },
  { id: 'tie', slot: 'neck', es: 'corbata', colors: ['corbata', 'rayas'] },
  { id: 'necklace', slot: 'neck', es: 'collar de cuentas', colors: ['cuentas', 'dije'] },
  { id: 'medal', slot: 'neck', es: 'medalla con listón', colors: ['listón', 'medalla'] },
  { id: 'bell', slot: 'neck', es: 'collar con cascabel', colors: ['collar', 'cascabel'] },
  { id: 'lei', slot: 'neck', es: 'collar de flores', colors: ['flores', 'flores 2'] },
  // ── body ──
  { id: 'shirt', slot: 'body', es: 'playera', colors: ['playera', 'orilla', 'emblema'] },
  { id: 'sweater', slot: 'body', es: 'suéter de rayas', colors: ['suéter', 'rayas'] },
  { id: 'dress', slot: 'body', es: 'vestido con vuelo', colors: ['vestido', 'orilla', 'listón'] },
  { id: 'overalls', slot: 'body', es: 'overol', colors: ['overol', 'playera', 'botones'] },
  { id: 'apron', slot: 'body', es: 'delantal', colors: ['delantal', 'bolsa'] },
  { id: 'raincoat', slot: 'body', es: 'impermeable', colors: ['impermeable', 'botones'] },
  { id: 'poncho', slot: 'body', es: 'jorongo de franjas', colors: ['base', 'franjas', 'flecos'] },
  { id: 'tutu', slot: 'body', es: 'tutú', colors: ['falda', 'corpiño'] },
  { id: 'spacesuit', slot: 'body', es: 'traje espacial', colors: ['traje', 'detalles', 'luz'] },
  { id: 'vest', slot: 'body', es: 'chaleco de explorador', colors: ['chaleco', 'bolsas'] },
  // ── back ──
  { id: 'backpack', slot: 'back', es: 'mochila', colors: ['mochila', 'bolsa', 'correas'] },
  { id: 'wings_fairy', slot: 'back', es: 'alas de hada', colors: ['alas', 'brillo'] },
  { id: 'wings_butterfly', slot: 'back', es: 'alas de mariposa', colors: ['alas', 'manchas'] },
  { id: 'cape', slot: 'back', es: 'capa', colors: ['capa', 'forro', 'broche'] },
  { id: 'shell', slot: 'back', es: 'caparazón', colors: ['caparazón', 'placas'] },
  { id: 'jetpack', slot: 'back', es: 'mochila cohete', colors: ['cohete', 'detalles', 'fuego'] },
  { id: 'guitar', slot: 'back', es: 'guitarrita a la espalda', colors: ['guitarra', 'tapa'] },
  // ── hand ──
  { id: 'balloon', slot: 'hand', es: 'globo', colors: ['globo'] },
  { id: 'wand_star', slot: 'hand', es: 'varita de estrella', colors: ['estrella', 'mango'] },
  { id: 'flower', slot: 'hand', es: 'flor grande', colors: ['pétalos', 'centro'] },
  { id: 'umbrella', slot: 'hand', es: 'paraguas', colors: ['paraguas', 'gajos'] },
  { id: 'net', slot: 'hand', es: 'red para mariposas', colors: ['aro', 'red'] },
  { id: 'watering_can', slot: 'hand', es: 'regadera', colors: ['regadera', 'detalle'] },
  { id: 'lollipop', slot: 'hand', es: 'paleta de caramelo', colors: ['caramelo', 'espiral'] },
  { id: 'pinwheel', slot: 'hand', es: 'rehilete', colors: ['aspas', 'aspas 2'] },
  { id: 'lantern', slot: 'hand', es: 'farolito', colors: ['farol', 'luz'] },
  { id: 'maraca', slot: 'hand', es: 'maraca', colors: ['maraca', 'franjas'] },
  { id: 'book', slot: 'hand', es: 'libro', colors: ['pasta', 'detalle'] },
  { id: 'ice_cream', slot: 'hand', es: 'helado de cono', colors: ['bola', 'bola 2'] },
  // ── feet ──
  { id: 'sneakers', slot: 'feet', es: 'tenis', colors: ['tenis', 'suela'] },
  { id: 'boots', slot: 'feet', es: 'botas', colors: ['botas', 'orilla'] },
  { id: 'sandals', slot: 'feet', es: 'huaraches', colors: ['correas'] },
  { id: 'socks', slot: 'feet', es: 'calcetas de rayas', colors: ['calceta', 'rayas'] },
  { id: 'slippers', slot: 'feet', es: 'pantuflas esponjosas', colors: ['pantufla', 'pompón'] },
];

export interface ThingModel {
  id: string;
  es: string;
  en: string;
  /** Meaning of each colour slot (empty = fixed colours). */
  colors: string[];
}

/** Collectible finds. `tag` is the album section. */
export const FIND_MODELS: readonly (ThingModel & { tag: FindTag })[] = [
  { id: 'shell_spiral', tag: 'concha', es: 'caracol de mar', en: 'sea snail shell', colors: ['concha', 'franja'] },
  { id: 'shell_fan', tag: 'concha', es: 'concha de abanico', en: 'scallop shell', colors: ['concha', 'franja'] },
  { id: 'shell_cone', tag: 'concha', es: 'caracola', en: 'conch', colors: ['concha', 'interior'] },
  { id: 'starfish', tag: 'concha', es: 'estrella de mar', en: 'starfish', colors: ['estrella', 'puntitos'] },
  { id: 'sand_dollar', tag: 'concha', es: 'galleta de mar', en: 'sand dollar', colors: ['galleta'] },
  { id: 'oyster_pearl', tag: 'concha', es: 'ostra con perla', en: 'pearl oyster', colors: ['ostra', 'perla'] },
  { id: 'butterfly', tag: 'bicho', es: 'mariposa', en: 'butterfly', colors: ['alas', 'manchas'] },
  { id: 'ladybug', tag: 'bicho', es: 'catarina', en: 'ladybug', colors: ['caparazón'] },
  { id: 'bee', tag: 'bicho', es: 'abejita', en: 'bee', colors: [] },
  { id: 'snail', tag: 'bicho', es: 'caracol', en: 'snail', colors: ['concha', 'cuerpo'] },
  { id: 'dragonfly', tag: 'bicho', es: 'libélula', en: 'dragonfly', colors: ['cuerpo', 'alas'] },
  { id: 'firefly', tag: 'bicho', es: 'luciérnaga', en: 'firefly', colors: [] },
  { id: 'beetle', tag: 'bicho', es: 'escarabajo', en: 'beetle', colors: ['caparazón'] },
  { id: 'apple', tag: 'fruta', es: 'manzana', en: 'apple', colors: ['fruta'] },
  { id: 'orange', tag: 'fruta', es: 'naranja', en: 'orange', colors: [] },
  { id: 'mango', tag: 'fruta', es: 'mango', en: 'mango', colors: [] },
  { id: 'coconut', tag: 'fruta', es: 'coco', en: 'coconut', colors: [] },
  { id: 'cherry', tag: 'fruta', es: 'cerezas', en: 'cherries', colors: [] },
  { id: 'strawberry', tag: 'fruta', es: 'fresa', en: 'strawberry', colors: [] },
  { id: 'banana', tag: 'fruta', es: 'plátano', en: 'banana', colors: [] },
  { id: 'carrot', tag: 'fruta', es: 'zanahoria', en: 'carrot', colors: [] },
  { id: 'pumpkin', tag: 'fruta', es: 'calabaza', en: 'pumpkin', colors: [] },
  { id: 'daisy', tag: 'flor', es: 'margarita', en: 'daisy', colors: ['pétalos'] },
  { id: 'tulip', tag: 'flor', es: 'tulipán', en: 'tulip', colors: ['pétalos'] },
  { id: 'sunflower', tag: 'flor', es: 'girasol', en: 'sunflower', colors: [] },
  { id: 'rose', tag: 'flor', es: 'rosa', en: 'rose', colors: ['pétalos'] },
  { id: 'bluebell', tag: 'flor', es: 'campanita', en: 'bluebell', colors: ['pétalos'] },
  { id: 'dahlia', tag: 'flor', es: 'dalia', en: 'dahlia', colors: ['pétalos'] },
  { id: 'gem', tag: 'tesoro', es: 'gema', en: 'gem', colors: ['gema'] },
  { id: 'coin', tag: 'tesoro', es: 'moneda antigua', en: 'old coin', colors: [] },
  { id: 'bottle', tag: 'tesoro', es: 'botella con mensaje', en: 'message in a bottle', colors: [] },
  { id: 'feather', tag: 'tesoro', es: 'pluma', en: 'feather', colors: ['pluma'] },
  { id: 'acorn', tag: 'tesoro', es: 'bellota', en: 'acorn', colors: [] },
  { id: 'pinecone', tag: 'tesoro', es: 'piña de pino', en: 'pinecone', colors: [] },
  { id: 'crystal', tag: 'tesoro', es: 'cristal', en: 'crystal', colors: ['cristal'] },
  { id: 'key', tag: 'tesoro', es: 'llave vieja', en: 'old key', colors: [] },
  { id: 'fossil', tag: 'tesoro', es: 'fósil', en: 'fossil', colors: [] },
  { id: 'mushroom', tag: 'tesoro', es: 'honguito', en: 'mushroom', colors: ['sombrerillo'] },
];

/** Treats (gifts for friends), seeds, fiesta things, boxes. */
export const MISC_MODELS: readonly ThingModel[] = [
  { id: 'cupcake', es: 'pastelito', en: 'cupcake', colors: ['betún', 'capacillo'] },
  { id: 'cookie', es: 'galleta', en: 'cookie', colors: [] },
  { id: 'pan_dulce', es: 'concha de pan dulce', en: 'sweet bread', colors: ['cubierta'] },
  { id: 'tamal', es: 'tamal', en: 'tamale', colors: [] },
  { id: 'hot_chocolate', es: 'chocolate caliente', en: 'hot chocolate', colors: ['taza'] },
  { id: 'bouquet', es: 'ramo de flores', en: 'bouquet', colors: ['flores', 'papel'] },
  { id: 'honey_jar', es: 'frasco de miel', en: 'honey jar', colors: [] },
  { id: 'tea', es: 'tacita de té', en: 'cup of tea', colors: ['taza'] },
  { id: 'candy', es: 'dulce', en: 'candy', colors: ['dulce', 'envoltura'] },
  { id: 'ponche', es: 'ponche', en: 'fruit punch', colors: [] },
  { id: 'rosca_slice', es: 'rebanada de rosca', en: 'slice of rosca', colors: [] },
  { id: 'seed_bag', es: 'bolsita de semillas', en: 'seed bag', colors: ['bolsa', 'dibujo'] },
  { id: 'box_small', es: 'cajita de regalo', en: 'small gift box', colors: ['caja', 'listón'] },
  { id: 'box_medium', es: 'caja de regalo', en: 'gift box', colors: ['caja', 'listón'] },
  { id: 'box_big', es: 'cajota de regalo', en: 'big gift box', colors: ['caja', 'listón'] },
  { id: 'pearl', es: 'perla', en: 'pearl', colors: [] },
  { id: 'star', es: 'estrella', en: 'star', colors: [] },
  { id: 'heart', es: 'corazón', en: 'heart', colors: [] },
  { id: 'sticker', es: 'calcomanía', en: 'sticker', colors: ['fondo', 'dibujo'] },
];

export const ALL_ITEM_MODEL_IDS: readonly string[] = [
  ...OUTFIT_MODELS.map(m => m.id),
  ...FIND_MODELS.map(m => m.id),
  ...MISC_MODELS.map(m => m.id),
];

/** Plant growth models are derived: the engine shows sprout → the produce's own model. */
export const PRODUCE_FOR_GARDEN: readonly string[] = ['strawberry', 'carrot', 'pumpkin', 'daisy', 'tulip', 'sunflower', 'dahlia'];
