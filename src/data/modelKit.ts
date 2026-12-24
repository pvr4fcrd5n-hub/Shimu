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
  { id: 'gem_crown', slot: 'head', es: 'corona de oro con las doce gemas', colors: ['oro', 'perlas'] },
  { id: 'hat_flower_crown', slot: 'head', es: 'corona de flores', colors: ['flores', 'flores 2', 'hojas'] },
  { id: 'hat_bow', slot: 'head', es: 'moño grande', colors: ['moño', 'nudo'] },
  { id: 'hat_chef', slot: 'head', es: 'gorro de chef', colors: ['gorro', 'banda'] },
  { id: 'hat_explorer', slot: 'head', es: 'sombrero de explorador', colors: ['sombrero', 'banda'] },
  { id: 'hat_wizard', slot: 'head', es: 'sombrero de mago con estrellas', colors: ['sombrero', 'banda', 'estrellas'] },
  { id: 'hat_detective', slot: 'head', es: 'gorra de detective con las orejeras amarradas arriba', colors: ['tela', 'cuadros', 'moño'] },
  { id: 'hat_mora', slot: 'head', es: 'sombrero puntiagudo de ala de hoja con moritas', colors: ['sombrero', 'ala', 'moras'] },
  { id: 'hat_headphones', slot: 'head', es: 'audífonos', colors: ['diadema', 'orejeras'] },
  { id: 'hat_sprout', slot: 'head', es: 'brotecito de dos hojas', colors: ['hojas', 'tallo'] },
  { id: 'hat_antennae', slot: 'head', es: 'diadema con antenitas de estrella', colors: ['diadema', 'estrellas'] },
  { id: 'hat_astro', slot: 'head', es: 'casco espacial', colors: ['casco', 'visor', 'antena'] },
  { id: 'hat_sombrero', slot: 'head', es: 'sombrero de fiesta de ala ancha', colors: ['sombrero', 'bordado', 'borlas'] },
  { id: 'hat_winter', slot: 'head', es: 'gorro de invierno con borla', colors: ['gorro', 'borde', 'borla'] },
  { id: 'hat_tiara', slot: 'head', es: 'tiara de conchas y perlas', colors: ['tiara', 'perlas'] },
  { id: 'hat_midnight', slot: 'head', es: 'sombrero de copa de medianoche: un relojito a las doce y una chispa de cohete', colors: ['sombrero', 'listón y estrellas', 'forro'] },
  { id: 'hat_mushroom', slot: 'head', es: 'gorro de honguito', colors: ['sombrerillo', 'lunares'] },
  { id: 'hat_duck', slot: 'head', es: 'patito de hule sentado en la cabeza', colors: ['patito', 'pico'] },
  // ── face ──
  { id: 'glasses_round', slot: 'face', es: 'lentes redondos', colors: ['armazón'] },
  { id: 'glasses_star', slot: 'face', es: 'lentes de estrella', colors: ['armazón'] },
  { id: 'glasses_heart', slot: 'face', es: 'lentes de corazón', colors: ['armazón'] },
  { id: 'shades', slot: 'face', es: 'lentes de sol', colors: ['armazón', 'micas'] },
  { id: 'goggles', slot: 'face', es: 'goggles de aviador o de buceo', colors: ['armazón', 'micas', 'correa'] },
  { id: 'mustache', slot: 'face', es: 'bigote', colors: ['bigote'] },
  { id: 'nose_red', slot: 'face', es: 'nariz roja de reno', colors: ['nariz'] },
  { id: 'glasses_secret', slot: 'face', es: 'lentes redondos con narizota y bigote', colors: ['armazón', 'nariz', 'bigote'] },
  { id: 'glasses_bee', slot: 'face', es: 'lentes con vidrios de panal, patitas a rayas y dos antenitas', colors: ['armazón', 'rayas', 'vidrio'] },
  // ── neck ──
  { id: 'scarf', slot: 'neck', es: 'bufanda', colors: ['bufanda', 'rayas'] },
  { id: 'paliacate', slot: 'neck', es: 'paliacate al cuello', colors: ['tela', 'puntitos'] },
  { id: 'bowtie', slot: 'neck', es: 'corbata de moño', colors: ['moño', 'nudo'] },
  { id: 'tie', slot: 'neck', es: 'corbata', colors: ['corbata', 'rayas'] },
  { id: 'necklace', slot: 'neck', es: 'collar de cuentas', colors: ['cuentas', 'dije'] },
  { id: 'medal', slot: 'neck', es: 'medalla con listón', colors: ['listón', 'medalla'] },
  { id: 'bell', slot: 'neck', es: 'collar con cascabel', colors: ['collar', 'cascabel'] },
  { id: 'lei', slot: 'neck', es: 'collar de flores', colors: ['flores', 'flores 2'] },
  { id: 'leaf_shawl', slot: 'neck', es: 'chal de hojas con broche de mora', colors: ['hojas', 'hojas claras', 'broche'] },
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
  { id: 'broom', slot: 'back', es: 'escoba voladora con moño', colors: ['palo', 'cerdas', 'moño'] },
  { id: 'backpack', slot: 'back', es: 'mochila', colors: ['mochila', 'bolsa', 'correas'] },
  { id: 'wings_fairy', slot: 'back', es: 'alas de hada', colors: ['alas', 'brillo'] },
  { id: 'wings_butterfly', slot: 'back', es: 'alas de mariposa', colors: ['alas', 'manchas'] },
  { id: 'geode_pendant', slot: 'neck', es: 'collar con media geoda', colors: ['cristales', 'cordón', 'broche'] },
  { id: 'shell_crystal', slot: 'back', es: 'caparazón con cristales', colors: ['caparazón', 'cristales grandes', 'cristales chicos'] },
  { id: 'cape_rainbow', slot: 'back', es: 'capa de niebla con los siete colores por dentro', colors: ['niebla', 'nubes', 'broche'] },
  { id: 'wings_story', slot: 'back', es: 'alas hechas con las páginas de un libro', colors: ['libro', 'páginas', 'orilla'] },
  { id: 'cape', slot: 'back', es: 'capa', colors: ['capa', 'forro', 'broche'] },
  { id: 'shell', slot: 'back', es: 'caparazón', colors: ['caparazón', 'placas'] },
  { id: 'jetpack', slot: 'back', es: 'mochila cohete', colors: ['cohete', 'detalles', 'fuego'] },
  { id: 'guitar', slot: 'back', es: 'guitarrita a la espalda', colors: ['guitarra', 'tapa'] },
  // ── hand ──
  { id: 'bubble_wand', slot: 'hand', es: 'varita para hacer burbujas', colors: ['varita', 'burbujas'] },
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
  // ── the big wardrobe (src/engine/critter/outfits/{costumes,gala,hero,stage,winter}.ts) ──
  { id: 'hood_dino', slot: 'head', es: 'capucha de dinosaurio con ojos y picos', colors: ['capucha', 'picos', 'dientes'] },
  { id: 'hood_shark', slot: 'head', es: 'capucha de tiburón', colors: ['tiburón', 'panza y dientes', 'aleta'] },
  { id: 'hair_ribbons', slot: 'head', es: 'corona de flores de papel con trenzas de listones', colors: ['flores', 'listón', 'listón 2'] },
  { id: 'hat_moon', slot: 'head', es: 'diadema con luna y gotas', colors: ['diadema', 'gotas'] },
  { id: 'hat_beret', slot: 'head', es: 'boina con estrella', colors: ['boina', 'estrella'] },
  { id: 'hat_cowboy', slot: 'head', es: 'sombrero vaquero', colors: ['sombrero', 'banda', 'estrella'] },
  { id: 'earmuffs', slot: 'head', es: 'orejeras de peluche', colors: ['diadema', 'peluche'] },
  { id: 'mask_hero', slot: 'face', es: 'antifaz', colors: ['antifaz', 'orilla'] },
  { id: 'rebozo', slot: 'neck', es: 'rebozo tejido con flecos', colors: ['rebozo', 'rayas', 'rayas 2'] },
  { id: 'onesie', slot: 'body', es: 'pijama de una pieza con panza', colors: ['pijama', 'panza', 'botones'] },
  { id: 'dress_folk', slot: 'body', es: 'vestido muy amplio con listones', colors: ['vestido', 'listón', 'listón 2', 'listón 3'] },
  { id: 'gown', slot: 'body', es: 'vestido de gala de pétalos con estrellas', colors: ['pétalos de abajo', 'pétalos de arriba', 'estrellas'] },
  { id: 'suit_hero', slot: 'body', es: 'traje con cinturón y estrella que brinca', colors: ['traje', 'detalles', 'estrella'] },
  { id: 'dress_bubble', slot: 'body', es: 'vestido globo de rayas', colors: ['franjas', 'franjas 2', 'cuello'] },
  { id: 'jacket', slot: 'body', es: 'chamarra abierta con estrellas', colors: ['chamarra', 'playera', 'estrellas'] },
  { id: 'vest_fringe', slot: 'body', es: 'chaleco con flecos y camisa de cuadros', colors: ['chaleco', 'camisa', 'costuras'] },
  { id: 'coat_fluffy', slot: 'body', es: 'abrigo con orillas de peluche', colors: ['abrigo', 'peluche', 'botones'] },
  { id: 'tail_dino', slot: 'back', es: 'cola rellena con picos', colors: ['cola', 'picos', 'panza'] },
  { id: 'cape_hero', slot: 'back', es: 'capa corta que siempre vuela', colors: ['capa', 'forro y estrella'] },
  { id: 'wings_bee', slot: 'back', es: 'alitas transparentes que zumban', colors: ['alas', 'orilla'] },
  { id: 'surfboard', slot: 'hand', es: 'tabla de surf con una ola', colors: ['tabla', 'ola', 'sol'] },
  { id: 'fan', slot: 'hand', es: 'abanico abierto', colors: ['abanico', 'varillas', 'encaje'] },
  { id: 'honey_pot', slot: 'hand', es: 'tarrito de miel con palito', colors: ['tarro', 'miel', 'corazón'] },
  { id: 'guitar_star', slot: 'hand', es: 'guitarra eléctrica de estrella', colors: ['guitarra', 'placa', 'mástil'] },
  { id: 'cocoa_mug', slot: 'hand', es: 'taza de chocolate con bombones', colors: ['taza', 'copos'] },
  { id: 'kite', slot: 'hand', es: 'papalote con cola de moños', colors: ['papalote', 'papalote 2', 'cola'] },
  { id: 'flower_bunch', slot: 'hand', es: 'ramo de flores', colors: ['flores', 'flores 2', 'papel'] },
  { id: 'camera_toy', slot: 'hand', es: 'cámara de juguete', colors: ['cámara', 'tapa', 'botón'] },
  // ── Abecé's prizes ──
  { id: 'wand_honey', slot: 'hand', es: 'palito de miel, de madera, con miel que escurre', colors: ['madera', 'miel'] },
  { id: 'tag_luggage', slot: 'neck', es: 'listón con etiqueta de equipaje y avioncito', colors: ['listón', 'etiqueta', 'avión'] },
  { id: 'hat_aviator', slot: 'head', es: 'gorro de aviador con orejeras y gafas', colors: ['cuero', 'borreguito', 'gafas'] },
  { id: 'pack_suitcase', slot: 'back', es: 'maletita con calcomanías para llevar en la espalda', colors: ['maleta', 'cuero', 'hebillas'] },
  { id: 'pack_honeypot', slot: 'back', es: 'mochila que es un tarro de miel con tapa', colors: ['tarro', 'miel', 'correas'] },
  { id: 'crown_comb', slot: 'head', es: 'corona de celditas de panal con gotas de miel', colors: ['panal', 'miel'] },
  { id: 'slippers_claw', slot: 'feet', es: 'pantuflas con garritas', colors: ['pantufla', 'garras'] },
  { id: 'flippers', slot: 'feet', es: 'aletas para nadar', colors: ['aletas', 'correa'] },
  { id: 'shoes_dance', slot: 'feet', es: 'zapatos de tacón bajo con moño', colors: ['zapato', 'moño'] },
  { id: 'shoes_glass', slot: 'feet', es: 'zapatillas de cristal', colors: ['cristal', 'piedra'] },
  { id: 'boots_hero', slot: 'feet', es: 'botas con doblez y alitas', colors: ['botas', 'doblez'] },
  { id: 'sneakers_high', slot: 'feet', es: 'botines con plataforma', colors: ['botín', 'plataforma', 'agujetas'] },
  { id: 'boots_cowboy', slot: 'feet', es: 'botas vaqueras de punta', colors: ['botas', 'costuras', 'suela'] },
  { id: 'ice_skates', slot: 'feet', es: 'patines de hielo', colors: ['bota', 'cuchilla', 'agujetas'] },
];

export interface ThingModel {
  id: string;
  es: string;
  en: string;
  /** Meaning of each colour slot (empty = fixed colours). */
  colors: string[];
}

/** Collectible finds. `tag` is the album section. */
/** Paseos: the things to ride (slot `ride`). Drawn by src/engine/models/rides.ts, not by the critter's clothes. */
export const RIDE_MODELS: readonly OutfitModel[] = [
  { id: 'ride_skate', slot: 'ride', es: 'patineta de caramelo', colors: ['tabla', 'crema', 'ejes'] },
  { id: 'ride_scooter', slot: 'ride', es: 'monopatín con listones', colors: ['tabla', 'poste', 'ruedas', 'listones'] },
  { id: 'ride_trike', slot: 'ride', es: 'triciclo con canasta', colors: ['cuadro', 'crema', 'canasta', 'asiento'] },
  { id: 'ride_donut', slot: 'ride', es: 'dona inflable', colors: ['masa', 'glaseado', 'chispas'] },
  { id: 'ride_leaf', slot: 'ride', es: 'hoja que vuela', colors: ['hoja', 'nervios', 'rocío'] },
  { id: 'ride_snail', slot: 'ride', es: 'caracol con silla de montar', colors: ['cuerpo', 'concha', 'silla'] },
  { id: 'ride_carpet', slot: 'ride', es: 'alfombra que vuela', colors: ['tela', 'orilla', 'centro'] },
  { id: 'ride_bee', slot: 'ride', es: 'abejorro peludo', colors: ['pelo', 'rayas', 'alas'] },
  { id: 'ride_cloud', slot: 'ride', es: 'nube dormida', colors: ['arriba', 'abajo', 'mejillas'] },
  { id: 'ride_suitcase', slot: 'ride', es: 'maleta con alas y hélice', colors: ['maleta', 'cuero', 'alas', 'etiqueta'] },
  { id: 'ride_moon', slot: 'ride', es: 'luna creciente', colors: ['luna', 'brillo', 'cojín'] },
];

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
  { id: 'cherry', tag: 'fruta', es: 'cerezas', en: 'cherries', colors: ['fruta'] },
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
  { id: 'snow_flower', tag: 'flor', es: 'flor de las nieves', en: 'snow flower', colors: ['pétalos'] },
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
  { id: 'star_fragment', tag: 'tesoro', es: 'pedacito de estrella', en: 'star fragment', colors: ['estrella'] },
  { id: 'ice_crystal_item', tag: 'tesoro', es: 'cristal de hielo', en: 'ice crystal', colors: ['cristal'] },
  // catches of the Pesca activity (never spawned on the ground)
  { id: 'fish_sardine', tag: 'pez', es: 'sardina', en: 'sardine', colors: ['lomo', 'costado'] },
  { id: 'fish_bream', tag: 'pez', es: 'mojarra', en: 'sea bream', colors: ['cuerpo', 'aletas'] },
  { id: 'fish_snapper', tag: 'pez', es: 'huachinango', en: 'red snapper', colors: ['lomo', 'costado'] },
  { id: 'fish_puffer', tag: 'pez', es: 'pez globo', en: 'pufferfish', colors: ['cuerpo', 'manchas'] },
  { id: 'fish_flying', tag: 'pez', es: 'pez volador', en: 'flying fish', colors: ['lomo', 'alas'] },
  { id: 'fish_sail', tag: 'pez', es: 'pez vela', en: 'sailfish', colors: ['lomo', 'vela'] },
  { id: 'fish_clown', tag: 'pez', es: 'pez payaso', en: 'clownfish', colors: ['cuerpo', 'franjas'] },
  { id: 'fish_angel', tag: 'pez', es: 'pez ángel', en: 'angelfish', colors: ['cuerpo', 'franjas'] },
  { id: 'fish_parrot', tag: 'pez', es: 'pez loro', en: 'parrotfish', colors: ['cuerpo', 'mejillas'] },
  { id: 'fish_tang', tag: 'pez', es: 'pez cirujano', en: 'blue tang', colors: ['cuerpo', 'cola'] },
  { id: 'seahorse', tag: 'pez', es: 'caballito de mar', en: 'seahorse', colors: ['cuerpo', 'aletas'] },
  { id: 'manta_ray', tag: 'pez', es: 'mantarraya', en: 'manta ray', colors: ['lomo', 'panza'] },
  { id: 'fish_gold', tag: 'pez', es: 'pez dorado', en: 'goldfish', colors: ['cuerpo', 'velo'] },
  { id: 'fish_trout', tag: 'pez', es: 'trucha', en: 'trout', colors: ['lomo', 'franja'] },
  { id: 'fish_catfish', tag: 'pez', es: 'bagre', en: 'catfish', colors: ['cuerpo', 'panza'] },
  { id: 'fish_koi', tag: 'pez', es: 'carpa koi', en: 'koi', colors: ['cuerpo', 'manchas', 'tinta'] },
  { id: 'tadpole', tag: 'pez', es: 'renacuajo', en: 'tadpole', colors: ['cuerpo', 'cola'] },
  { id: 'old_boot', tag: 'tesoro', es: 'bota vieja', en: 'old boot', colors: ['cuero', 'suela'] },
  // Laguna Cristal: finds, and the catches of its shore
  { id: 'water_lily', tag: 'flor', es: 'nenúfar', en: 'water lily', colors: ['pétalos'] },
  { id: 'crystal_flower', tag: 'flor', es: 'flor de cristal', en: 'crystal flower', colors: ['raíz de los pétalos', 'puntas'] },
  { id: 'crystal_dragonfly', tag: 'bicho', es: 'libélula de cristal', en: 'crystal dragonfly', colors: ['cuerpo', 'alas'] },
  { id: 'light_butterfly', tag: 'bicho', es: 'mariposa de luz', en: 'glowing butterfly', colors: ['alas', 'luz'] },
  { id: 'shiny_snail', tag: 'bicho', es: 'caracol brillante', en: 'shiny snail', colors: ['concha', 'cuerpo'] },
  { id: 'pitaya', tag: 'fruta', es: 'pitaya', en: 'dragon fruit', colors: ['cáscara'] },
  { id: 'tuna_fruit', tag: 'fruta', es: 'tuna', en: 'prickly pear', colors: ['fruta'] },
  { id: 'smooth_pebble', tag: 'tesoro', es: 'piedrita lisa', en: 'pebble', colors: ['piedra', 'piedra chica'] },
  { id: 'crystal_point', tag: 'tesoro', es: 'punta de cristal', en: 'crystal point', colors: ['raíz', 'punta'] },
  { id: 'mini_geode', tag: 'tesoro', es: 'geoda chiquita', en: 'little geode', colors: ['cristales', 'puntas'] },
  { id: 'moon_drop', tag: 'tesoro', es: 'gota de luna', en: 'moon drop', colors: ['gota'] },
  { id: 'fish_neon', tag: 'pez', es: 'pez neón', en: 'neon tetra', colors: ['raya', 'cola'] },
  { id: 'fish_glass', tag: 'pez', es: 'pez cristal', en: 'glass fish', colors: ['cuerpo', 'huesitos'] },
  { id: 'fish_discus', tag: 'pez', es: 'pez disco', en: 'discus fish', colors: ['cuerpo', 'ondas'] },
  { id: 'fish_betta', tag: 'pez', es: 'pez betta', en: 'betta fish', colors: ['cuerpo', 'velo'] },
  { id: 'fish_gar', tag: 'pez', es: 'pejelagarto', en: 'gar', colors: ['lomo', 'panza'] },
  { id: 'fish_diamond', tag: 'pez', es: 'carpa diamante', en: 'diamond carp', colors: ['cuerpo', 'reflejos'] },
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
  // Pociones de Mora: one bottle shape per page of the recipe book
  { id: 'potion_0', es: 'poción en frasco redondo', en: 'potion', colors: ['fondo', 'arriba', 'chispas'] },
  { id: 'potion_1', es: 'poción en frasco de gota', en: 'potion', colors: ['fondo', 'arriba', 'chispas'] },
  { id: 'potion_2', es: 'poción en frasco de corazón', en: 'potion', colors: ['fondo', 'arriba', 'chispas'] },
  { id: 'potion_3', es: 'poción en frasco de estrella', en: 'potion', colors: ['fondo', 'arriba', 'chispas'] },
];

/**
 * Furniture for the inside of the casita. One shape recoloured makes several items.
 * Sizes are in room cells (CONFIG.room.cell = 0.5 world units; a critter is about 1.1 units tall
 * and 0.55 wide). `w`×`d` is the footprint at rot 0 with the piece's FRONT facing +z (toward the
 * room); wall pieces are `w` cells wide along the wall. `h` is the rough height in world units,
 * `top` the height of a flat top where small things can stand.
 */
export interface FurnitureModel {
  id: string;
  /** floor = blocks its cells; rug = flat on the floor; wallhang = on a wall; surface = small, stands on the floor or on a `top`. */
  kind: 'floor' | 'rug' | 'wallhang' | 'surface';
  w: number;
  d: number;
  h: number;
  top?: number;
  glow?: boolean;
  seat?: boolean;
  es: string;
  /** English word shown when the piece is tapped (ambient English). */
  en: string;
  /** Meaning of each colour slot, in order. */
  colors: string[];
}

const F = (
  id: string, kind: FurnitureModel['kind'], w: number, d: number, h: number, es: string, en: string, colors: string[],
  extra: Partial<Pick<FurnitureModel, 'top' | 'glow' | 'seat'>> = {},
): FurnitureModel => ({ id, kind, w, d, h, es, en, colors, ...extra });

export const FURNITURE_MODELS: readonly FurnitureModel[] = [
  // ── beds (the pillow end is the back, at -z) ──
  F('fu_bed', 'floor', 2, 3, 0.7, 'cama sencilla con cabecera redondeada, almohada y cobija', 'bed', ['madera', 'cobija', 'almohada'], { seat: true }),
  F('fu_bed_cloud', 'floor', 2, 3, 0.85, 'cama con cabecera en forma de nube esponjosa', 'cloud bed', ['base', 'cobija', 'nube'], { seat: true }),
  F('fu_bed_canopy', 'floor', 2, 3, 1.5, 'cama con dosel: cuatro postes y cortinas recogidas', 'canopy bed', ['madera', 'tela', 'cobija'], { seat: true }),
  F('fu_bed_shell', 'floor', 3, 3, 0.95, 'cama dentro de una concha abierta, la tapa hace de cabecera', 'shell bed', ['concha', 'colchón', 'perla'], { seat: true }),
  F('fu_hammock', 'floor', 2, 3, 0.9, 'hamaca tejida entre dos postes de madera', 'hammock', ['postes', 'tela', 'flecos'], { seat: true }),
  // ── tables ──
  F('fu_table', 'floor', 2, 2, 0.5, 'mesita cuadrada de cuatro patas', 'table', ['madera', 'cubierta'], { top: 0.5 }),
  F('fu_table_round', 'floor', 2, 2, 0.5, 'mesa redonda con una pata central', 'round table', ['madera', 'cubierta'], { top: 0.5 }),
  F('fu_desk', 'floor', 3, 2, 0.58, 'escritorio con cajones a un lado', 'desk', ['madera', 'cajones', 'jaladores'], { top: 0.58 }),
  F('fu_tea_table', 'floor', 2, 2, 0.3, 'mesita baja de té con mantelito', 'tea table', ['madera', 'mantel'], { top: 0.3 }),
  F('fu_nightstand', 'floor', 1, 1, 0.45, 'buró con un cajón', 'nightstand', ['madera', 'cajón'], { top: 0.45 }),
  F('fu_log_table', 'floor', 2, 2, 0.42, 'mesa hecha de una rodaja de tronco', 'log table', ['corteza', 'madera'], { top: 0.42 }),
  // ── seats (the backrest is at -z) ──
  F('fu_chair', 'floor', 1, 1, 0.75, 'silla con respaldo y cojín', 'chair', ['madera', 'cojín'], { seat: true }),
  F('fu_pouf', 'floor', 1, 1, 0.32, 'puf redondo con botón', 'pouf', ['tela', 'botón'], { seat: true }),
  F('fu_armchair', 'floor', 2, 2, 0.8, 'sillón mullido con brazos redondos', 'armchair', ['tela', 'cojín', 'patas'], { seat: true }),
  F('fu_sofa', 'floor', 3, 2, 0.8, 'sofá de dos plazas con cojines', 'sofa', ['tela', 'cojines', 'patas'], { seat: true }),
  F('fu_beanbag', 'floor', 2, 2, 0.55, 'puf gigante tipo bolsa, hundido en medio', 'beanbag', ['tela'], { seat: true }),
  F('fu_rocker', 'floor', 1, 2, 0.85, 'mecedora de madera con cojín', 'rocking chair', ['madera', 'cojín'], { seat: true }),
  F('fu_mushroom_stool', 'floor', 1, 1, 0.38, 'banquito de hongo con lunares', 'mushroom stool', ['sombrerillo', 'lunares', 'tallo'], { seat: true }),
  F('fu_cushion', 'floor', 1, 1, 0.14, 'cojín de piso', 'cushion', ['tela', 'orilla'], { seat: true }),
  // ── storage ──
  F('fu_bookshelf', 'floor', 2, 1, 1.3, 'librero alto lleno de libros de colores', 'bookshelf', ['madera', 'libros', 'libros 2']),
  F('fu_dresser', 'floor', 2, 1, 0.6, 'cómoda de tres cajones', 'dresser', ['madera', 'cajones', 'jaladores'], { top: 0.6 }),
  F('fu_wardrobe', 'floor', 2, 1, 1.4, 'ropero de dos puertas con corazoncitos calados', 'wardrobe', ['madera', 'puertas', 'jaladores']),
  F('fu_toy_chest', 'floor', 2, 1, 0.45, 'baúl de juguetes con la tapa entreabierta', 'toy chest', ['baúl', 'tapa', 'herrajes']),
  F('fu_cube_shelf', 'floor', 2, 1, 0.7, 'estante de cuatro cubos con cajas de tela', 'cube shelf', ['madera', 'cajas'], { top: 0.7 }),
  F('fu_treasure_chest', 'floor', 2, 1, 0.5, 'cofre del tesoro abierto con monedas y perlas', 'treasure chest', ['madera', 'herrajes', 'tesoro']),
  // ── lamps and lights ──
  F('fu_lamp_floor', 'floor', 1, 1, 1.15, 'lámpara de pie con pantalla', 'floor lamp', ['pie', 'pantalla'], { glow: true }),
  F('fu_lamp_table', 'surface', 1, 1, 0.4, 'lámpara de mesa con pantalla', 'lamp', ['base', 'pantalla'], { glow: true }),
  F('fu_lamp_star', 'surface', 1, 1, 0.42, 'lámpara con una estrella que brilla', 'star lamp', ['base', 'estrella'], { glow: true }),
  F('fu_lamp_moon', 'surface', 1, 1, 0.45, 'media luna brillante sobre su base', 'moon lamp', ['base', 'luna'], { glow: true }),
  F('fu_lamp_mushroom', 'surface', 1, 1, 0.38, 'lámpara de honguito', 'mushroom lamp', ['sombrerillo', 'lunares', 'tallo'], { glow: true }),
  F('fu_lamp_geode', 'surface', 1, 1, 0.42, 'geoda abierta que alumbra desde adentro', 'geode lamp', ['base', 'cristales'], { glow: true }),
  F('fu_star_jar', 'surface', 1, 1, 0.3, 'frasco de vidrio con estrellitas brillantes', 'jar of stars', ['frasco', 'estrellas'], { glow: true }),
  F('fu_lantern_paper', 'surface', 1, 1, 0.36, 'farolito de papel de posada', 'paper lantern', ['papel', 'borde'], { glow: true }),
  // ── plants ──
  F('fu_plant', 'surface', 1, 1, 0.4, 'plantita en maceta', 'plant', ['maceta', 'hojas']),
  F('fu_plant_big', 'floor', 1, 1, 1.0, 'planta grande de hojas anchas en maceta', 'big plant', ['maceta', 'hojas']),
  F('fu_cactus', 'surface', 1, 1, 0.42, 'cactus contento con una flor', 'cactus', ['maceta', 'cactus', 'flor']),
  F('fu_vase', 'surface', 1, 1, 0.42, 'florero con flores', 'vase', ['florero', 'flores', 'flores 2']),
  F('fu_tree_pot', 'floor', 1, 1, 1.15, 'arbolito redondo en maceta', 'little tree', ['maceta', 'copa', 'tronco']),
  F('fu_plant_hang', 'wallhang', 1, 1, 0.6, 'planta colgante en la pared', 'hanging plant', ['maceta', 'hojas']),
  // ── rugs (flat, about 0.02 high) ──
  F('fu_rug_round', 'rug', 3, 3, 0.02, 'tapete redondo con orilla', 'round rug', ['tapete', 'orilla']),
  F('fu_rug_rect', 'rug', 4, 3, 0.02, 'tapete rectangular de rayas con flecos', 'striped rug', ['tapete', 'rayas']),
  F('fu_rug_star', 'rug', 3, 3, 0.02, 'tapete en forma de estrella', 'star rug', ['tapete', 'orilla']),
  F('fu_rug_heart', 'rug', 3, 3, 0.02, 'tapete en forma de corazón', 'heart rug', ['tapete', 'orilla']),
  F('fu_rug_cloud', 'rug', 4, 3, 0.02, 'tapete en forma de nube', 'cloud rug', ['tapete', 'orilla']),
  F('fu_rug_flower', 'rug', 3, 3, 0.02, 'tapete en forma de flor', 'flower rug', ['pétalos', 'centro']),
  F('fu_rug_wave', 'rug', 4, 2, 0.02, 'tapete de olas', 'wave rug', ['agua', 'espuma']),
  F('fu_rug_leaf', 'rug', 3, 2, 0.02, 'tapete en forma de hoja', 'leaf rug', ['hoja', 'nervadura']),
  F('fu_doormat', 'rug', 2, 1, 0.02, 'tapetito de entrada con un corazón', 'doormat', ['tapete', 'dibujo']),
  // ── on the wall ──
  F('fu_moon_clock', 'floor', 1, 1, 1.05, 'reloj de pie con cara de luna, doce lucecitas y manecillas que marcan la hora de verdad', 'moon clock', ['madera', 'luna', 'luces'], { glow: true }),
  F('fu_clock', 'wallhang', 1, 1, 0.45, 'reloj de pared redondo', 'clock', ['caja', 'carátula', 'manecillas']),
  F('fu_poster_star', 'wallhang', 2, 1, 0.7, 'póster de una estrella sonriente', 'poster', ['fondo', 'dibujo', 'marco']),
  F('fu_poster_boat', 'wallhang', 2, 1, 0.7, 'póster de un barquito en el mar', 'poster', ['fondo', 'dibujo', 'marco']),
  F('fu_poster_rainbow', 'wallhang', 2, 1, 0.7, 'póster de un arcoíris con nubes', 'poster', ['fondo', 'nubes', 'marco']),
  F('fu_frame', 'wallhang', 1, 1, 0.45, 'cuadro pequeño con un paisaje de cerros', 'picture', ['marco', 'cielo', 'cerro']),
  F('fu_shelf_wall', 'wallhang', 2, 1, 0.4, 'repisa con una plantita y dos libros', 'shelf', ['madera', 'adorno', 'adorno 2']),
  F('fu_flags', 'wallhang', 4, 1, 0.4, 'tira de banderines de papel picado', 'bunting', ['cuerda', 'banderín', 'banderín 2']),
  F('fu_lights', 'wallhang', 4, 1, 0.35, 'serie de luces de colores', 'string lights', ['cable', 'focos', 'focos 2'], { glow: true }),
  F('fu_mirror', 'wallhang', 1, 1, 0.75, 'espejo ovalado con marco', 'mirror', ['marco', 'espejo']),
  F('fu_wall_stars', 'wallhang', 2, 1, 0.7, 'estrellas que brillan en la pared', 'glow stars', ['estrellas', 'estrellas 2'], { glow: true }),
  F('fu_kite', 'wallhang', 2, 1, 0.8, 'papalote de rombo con su cola de moños', 'kite', ['papalote', 'cruz', 'cola']),
  F('fu_mobile', 'wallhang', 1, 1, 0.7, 'móvil de nubes y estrellas', 'mobile', ['nubes', 'estrellas']),
  F('fu_wreath', 'wallhang', 1, 1, 0.5, 'corona de fiesta con moño y esferas', 'wreath', ['corona', 'moño', 'esferas']),
  // ── toys and little things ──
  F('fu_teddy', 'surface', 1, 1, 0.4, 'osito de peluche sentado con moño', 'teddy bear', ['peluche', 'panza', 'moño']),
  F('fu_plush_star', 'surface', 1, 1, 0.36, 'peluche de estrella con carita y mejillas', 'star plush', ['estrella', 'mejillas']),
  F('fu_globe', 'surface', 1, 1, 0.42, 'globo terráqueo en su base', 'globe', ['mar', 'tierra', 'base']),
  F('fu_books', 'surface', 1, 1, 0.22, 'tres libros apilados', 'books', ['libro', 'libro 2', 'libro 3']),
  F('fu_tea_set', 'surface', 1, 1, 0.2, 'juego de té: tetera y dos tacitas', 'tea set', ['tetera', 'tazas']),
  F('fu_radio', 'surface', 1, 1, 0.26, 'radio con bocina redonda y antena', 'radio', ['caja', 'bocina', 'perillas']),
  F('fu_fishbowl', 'surface', 1, 1, 0.34, 'pecera redonda con un pececito', 'fishbowl', ['agua', 'pez', 'piedritas']),
  F('fu_blocks', 'surface', 1, 1, 0.3, 'cubos de colores apilados', 'blocks', ['cubo', 'cubo 2', 'cubo 3']),
  F('fu_ball', 'surface', 1, 1, 0.28, 'pelota con una franja', 'ball', ['pelota', 'franja']),
  F('fu_music_box', 'surface', 1, 1, 0.3, 'cajita de música con una figurita que gira', 'music box', ['caja', 'figura']),
  F('fu_piggy', 'surface', 1, 1, 0.28, 'alcancía en forma de concha con una perla', 'piggy bank', ['alcancía', 'perla']),
  F('fu_trophy', 'surface', 1, 1, 0.38, 'trofeo con una estrella', 'trophy', ['copa', 'estrella']),
  F('fu_snow_globe', 'surface', 1, 1, 0.32, 'esfera de nieve con un arbolito dentro', 'snow globe', ['base', 'escena']),
  F('fu_train', 'floor', 2, 1, 0.35, 'trenecito de madera con un vagón', 'toy train', ['tren', 'ruedas', 'chimenea']),
  F('fu_rocking_horse', 'floor', 2, 1, 0.7, 'caballito mecedor', 'rocking horse', ['caballito', 'crin', 'base'], { seat: true }),
  F('fu_easel', 'floor', 1, 1, 1.0, 'caballete con una pintura a medio hacer', 'easel', ['madera', 'lienzo', 'pintura']),
  F('fu_piano', 'floor', 2, 1, 0.7, 'pianito vertical con teclas', 'piano', ['piano', 'teclas']),
  F('fu_telescope', 'floor', 1, 1, 0.95, 'telescopio en su tripié apuntando arriba', 'telescope', ['tubo', 'tripié', 'lente']),
  F('fu_tent', 'floor', 3, 3, 1.25, 'casita de tela (fuerte de cobijas) con la entrada abierta', 'play tent', ['tela', 'tela 2', 'banderín'], { seat: true }),
  // ── showpieces of the high shop tiers: the only furniture with moving parts ──
  F('fu_aquarium', 'floor', 2, 1, 0.85, 'acuario sobre un mueble: peces que nadan, algas, un coral y burbujas', 'aquarium', ['mueble', 'agua', 'peces'], { glow: true }),
  F('fu_carousel', 'floor', 2, 2, 1.2, 'carrusel de juguete con toldo de rayas y cuatro ponis que giran', 'carousel', ['toldo', 'base', 'monturas'], { glow: true }),
  F('fu_cauldron', 'floor', 1, 1, 0.75, 'caldero panzón sobre tres patas con poción que hace burbujas', 'cauldron', ['caldero', 'poción', 'burbujas'], { glow: true }),
  F('fu_potions', 'floor', 2, 1, 1.3, 'repisa de madera con frascos de pociones que brillan', 'potion shelf', ['madera', 'pociones', 'pociones 2'], { glow: true }),
  F('fu_book_lamp', 'surface', 1, 1, 0.48, 'lámpara que es un libro abierto: salen una luna y estrellas que dan vueltas', 'story lamp', ['libro', 'luz'], { glow: true }),
  F('fu_moon_mirror', 'floor', 2, 1, 1.32, 'espejo ovalado de plata con siete lunas talladas; a ratos el cristal ondula como agua', 'moon mirror', ['plata', 'cristal'], { glow: true }),
  F('fu_reading_nest', 'floor', 2, 2, 1.16, 'nido grande tejido con cojín, un libro abierto en la orilla, un huevo para abrazar y una lámpara de campanita', 'reading nest', ['ramitas', 'cojín', 'lámpara'], { seat: true, glow: true }),
  F('fu_projector', 'floor', 1, 1, 0.86, 'proyector gordito en su banquito, con dos carretes que giran; echa estrellas y una luciérnaga de luz en el piso', 'projector', ['proyector', 'luz'], { glow: true }),
  // ── Tesoros del Capitán (Mapas del tesoro) ──
  F('fu_cap_coin', 'floor', 1, 1, 0.55, 'moneda de oro gigante con una patita, en su base', 'giant coin', ['oro', 'madera']),
  F('fu_cap_spyglass', 'floor', 1, 1, 0.8, 'catalejo de latón y cuero en un pie de madera', 'spyglass', ['latón', 'cuero', 'madera']),
  F('fu_cap_compass', 'surface', 1, 1, 0.52, 'brújula grande abierta; su aguja se mueve', 'compass', ['latón', 'carátula', 'aguja']),
  F('fu_cap_bottle', 'surface', 1, 1, 0.32, 'botella acostada con un barquito adentro que se mece', 'ship in a bottle', ['barco', 'vela', 'mar']),
  F('fu_cap_globe', 'floor', 1, 1, 0.82, 'mapamundi antiguo que gira en su mueble, con un globito que le da la vuelta', 'world globe', ['mar', 'tierra', 'madera']),
  F('fu_cap_music', 'surface', 1, 1, 0.36, 'cajita de música en una concha: una perla y dos pececitos que bailan', 'shell music box', ['concha', 'adentro', 'caja']),
  F('fu_cap_hourglass', 'surface', 1, 1, 0.46, 'reloj de arena con postes torcidos', 'hourglass', ['madera', 'arena']),
  F('fu_cap_crown', 'surface', 1, 1, 0.3, 'corona de coral con perlas sobre un cojín', 'coral crown', ['coral', 'cojín']),
  F('fu_cap_lantern', 'floor', 1, 1, 0.92, 'farol de barco en un poste curvo, con una medusa de luz', 'sea lantern', ['latón', 'luz', 'poste'], { glow: true }),
  F('fu_cap_chest', 'floor', 2, 1, 0.62, 'cofre abierto lleno de tesoro, con una luz suave que sale de adentro', 'captain\'s chest', ['oro', 'joyas'], { glow: true }),
  F('fu_mouse_chair', 'surface', 1, 1, 0.3, 'sillita hecha con un carrete de hilo, con cojín de botón y respaldo de alfiler', 'mouse chair', ['carrete', 'hilo', 'cojín']),
  F('fu_farol', 'surface', 1, 1, 0.45, 'farolito de mesa con un color dormido en su vidrio redondo', 'lantern', ['metal', 'vidrio'], { glow: true }),
  F('fu_farol_ultra', 'surface', 1, 1, 0.45, 'farolito de vidrio pálido que de noche enseña una flor secreta', 'lantern', ['metal', 'vidrio', 'dibujo'], { glow: true }),
  F('fu_camp_lamp', 'surface', 1, 1, 0.45, 'lámpara redonda con carita dormida y gorro de dormir', 'sleepy lamp', ['luz', 'gorro', 'base'], { glow: true }),
  F('fu_camp_faro', 'surface', 1, 1, 0.6, 'faro de juguete con una luz que da vueltas adentro de una nubecita', 'toy lighthouse', ['torre', 'franjas', 'niebla'], { glow: true }),
  // ── fiesta (Dec 16 – Jan 6) ──
  F('fu_fiesta_tree', 'floor', 2, 2, 1.35, 'arbolito de fiesta con esferas, luces y estrella', 'holiday tree', ['árbol', 'esferas', 'estrella'], { glow: true }),
  F('fu_gifts', 'floor', 1, 1, 0.45, 'tres regalos apilados con listón', 'presents', ['caja', 'listón', 'caja 2']),
  F('fu_nochebuena', 'surface', 1, 1, 0.4, 'flor de nochebuena en maceta', 'poinsettia', ['maceta', 'flor', 'hojas']),
  F('fu_rosca_doll', 'surface', 1, 1, 0.34, 'muñequito de porcelana con corona, parado en medio de una rosca chiquita', 'little doll', ['cobija', 'orilla', 'corona']),
  F('fu_pinata', 'floor', 1, 1, 1.2, 'piñata de estrella colgada de un soporte', 'piñata', ['piñata', 'picos', 'flecos']),
  // ── Cuarto de Castillo (src/engine/models/furniture/castle.ts) ──
  F('fu_bed_castle', 'floor', 2, 3, 1.5, 'cama de castillo: dos torres, dosel de media carpa con corona y piecera de almenas', 'castle bed', ['piedra', 'tela', 'cobija y techos'], { seat: true }),
  F('fu_throne', 'floor', 2, 2, 1.15, 'trono dorado lleno de cojines, con una corona arriba', 'throne', ['terciopelo', 'cojines', 'joyas'], { seat: true }),
  F('fu_mirror_magic', 'floor', 2, 1, 1.3, 'espejo de pie ovalado: en su vidrio suben estrellitas', 'magic mirror', ['marco', 'cielo', 'joyas']),
  F('fu_candelabra', 'floor', 1, 1, 1.1, 'candelabro alto de cinco velas con estrellas en lugar de flamas', 'candle holder', ['metal', 'velas', 'estrellas'], { glow: true }),
  F('fu_shield', 'wallhang', 2, 1, 0.75, 'escudo de la isla con faro, palmera y mar, banderines y listón', 'shield', ['campo', 'orilla', 'listón']),
  F('fu_dragon_plush', 'floor', 2, 2, 0.5, 'dragón de peluche dormido, enroscado en su cojín', 'dragon', ['dragón', 'panza', 'alas y cojín']),
  // ── Cuarto de Dinosaurios (src/engine/models/furniture/dino.ts) ──
  F('fu_bed_egg', 'floor', 3, 3, 0.95, 'cama dentro de un cascarón roto, sobre un nido de ramitas', 'egg bed', ['cascarón', 'manchas', 'cobija'], { seat: true }),
  F('fu_lamp_volcano', 'surface', 1, 1, 0.46, 'lámpara de volcán con lava que brilla y chispas que suben', 'volcano lamp', ['volcán', 'lava', 'nube'], { glow: true }),
  F('fu_chair_print', 'floor', 2, 2, 0.95, 'silla con respaldo de huella de dinosaurio y patas con garritas', 'dino chair', ['huella', 'cojín', 'garras'], { seat: true }),
  F('fu_fossil', 'wallhang', 2, 1, 0.75, 'fósil de un dinosaurio contento en su piedra', 'fossil', ['piedra', 'huesos']),
  F('fu_plant_giant', 'floor', 2, 2, 1.55, 'planta gigante con helechos enroscados en una maceta de cascarón', 'giant plant', ['maceta', 'hojas', 'flor']),
  F('fu_table_roots', 'floor', 2, 2, 0.5, 'mesa de tronco antiguo con raíces, musgo y un huevito en su hueco', 'tree stump table', ['corteza', 'madera', 'huevo'], { top: 0.5 }),
];

/**
 * What stands in "Mi jardín" and only there (docs/GAME_DESIGN.md §8c). Same rules as the furniture
 * above: `w`×`d` cells of 0.5, front facing +z, `h` the rough height. A tree's crown may reach a
 * little past its cells.
 */
export const GARDEN_MODELS: readonly FurnitureModel[] = [
  // ── trees and plants ──
  F('ga_tree', 'floor', 2, 2, 2.0, 'árbol frutal redondo', 'fruit tree', ['copa', 'tronco', 'fruta']),
  F('ga_blossom', 'floor', 2, 2, 2.1, 'árbol en flor que suelta pétalos', 'blossom tree', ['flores', 'tronco', 'pétalos']),
  F('ga_tulips', 'floor', 2, 1, 0.5, 'jardinera de tulipanes', 'flower bed', ['madera', 'tulipanes', 'tulipanes 2']),
  F('ga_sunflowers', 'floor', 2, 1, 1.2, 'tres girasoles altos y contentos', 'sunflowers', ['pétalos', 'centro', 'maceta']),
  F('ga_rosebush', 'floor', 1, 1, 0.75, 'rosal redondo', 'rose bush', ['hojas', 'rosas']),
  F('ga_topiary', 'floor', 1, 1, 1.0, 'arbusto recortado en forma de conejito', 'topiary', ['hojas', 'moño', 'maceta']),
  F('ga_veggies', 'floor', 2, 1, 0.4, 'huertito de zanahorias y lechugas', 'vegetable patch', ['madera', 'zanahorias', 'lechugas']),
  // ── water ──
  F('ga_pond', 'floor', 4, 3, 0.4, 'estanque con nenúfares y un patito que nada', 'pond', ['agua', 'piedras', 'flor']),
  F('ga_fountain', 'floor', 2, 2, 1.25, 'fuente de dos platos con agua que cae', 'fountain', ['piedra', 'agua', 'remate']),
  F('ga_birdbath', 'floor', 1, 1, 0.85, 'bebedero con un pajarito que brinca', 'bird bath', ['piedra', 'agua', 'pajarito']),
  // ── to play ──
  F('ga_swing', 'floor', 3, 2, 1.65, 'columpio con flores en los postes', 'swing', ['postes', 'asiento', 'flores'], { seat: true }),
  F('ga_slide', 'floor', 4, 2, 1.35, 'resbaladilla con su escalerita', 'slide', ['resbaladilla', 'escalera', 'barandal']),
  F('ga_sandbox', 'floor', 3, 3, 0.45, 'arenero con castillo, cubeta y pala', 'sandbox', ['madera', 'arena', 'cubeta']),
  F('ga_trampoline', 'floor', 3, 3, 0.45, 'brincolín redondo', 'trampoline', ['lona', 'orilla', 'patas'], { seat: true }),
  F('ga_treehouse', 'floor', 4, 4, 2.7, 'casita del árbol con escalera y foquitos', 'tree house', ['casita', 'techo', 'copa'], { glow: true }),
  // ── to rest ──
  F('ga_bench', 'floor', 2, 1, 0.75, 'banca de jardín con cojín', 'garden bench', ['madera', 'patas', 'cojín'], { seat: true }),
  F('ga_picnic', 'floor', 3, 2, 0.52, 'mesa de picnic con sus bancas y mantel', 'picnic table', ['madera', 'mantel', 'cuadros'], { top: 0.52 }),
  F('ga_kiosk', 'floor', 4, 4, 2.4, 'kiosco con techo de rayas y foquitos', 'gazebo', ['techo', 'postes', 'piso'], { glow: true }),
  F('ga_campfire', 'floor', 2, 2, 0.55, 'fogata con piedras y bombones', 'campfire', ['piedras', 'leña', 'fuego'], { glow: true }),
  // ── little buildings and helpers ──
  F('ga_arch', 'floor', 3, 1, 1.9, 'arco de madera con rosas', 'rose arch', ['madera', 'hojas', 'rosas']),
  F('ga_well', 'floor', 2, 2, 1.6, 'pozo de los deseos con su cubeta', 'wishing well', ['piedra', 'techo', 'cubeta']),
  F('ga_windmill', 'floor', 2, 2, 2.1, 'molinito de viento que gira', 'windmill', ['torre', 'aspas', 'techo']),
  F('ga_pethouse', 'floor', 2, 2, 1.05, 'casita para la mascota con su huella', 'pet house', ['paredes', 'techo', 'huella']),
  F('ga_lamp', 'floor', 1, 1, 1.4, 'farol de jardín', 'garden lamp', ['poste', 'luz'], { glow: true }),
  F('ga_beehive', 'floor', 1, 1, 0.95, 'colmena con abejitas que dan vueltas', 'beehive', ['panal', 'techo', 'patas']),
  F('ga_wheelbarrow', 'floor', 2, 1, 0.6, 'carretilla llena de flores', 'wheelbarrow', ['carretilla', 'flores', 'flores 2']),
  F('ga_scarecrow', 'floor', 1, 1, 1.35, 'espantapájaros sonriente', 'scarecrow', ['camisa', 'sombrero', 'pantalón']),
  // ── flat on the ground ──
  F('ga_path_stone', 'rug', 2, 1, 0.03, 'camino de piedras', 'stepping stones', ['piedras', 'piedras 2']),
  F('ga_path_brick', 'rug', 2, 1, 0.03, 'camino de ladrillos', 'brick path', ['ladrillos', 'ladrillos 2']),
  F('ga_petals', 'rug', 3, 3, 0.02, 'alfombra de pétalos', 'petals', ['pétalos', 'pétalos 2']),
  F('ga_blanket', 'rug', 4, 3, 0.02, 'mantel de picnic de cuadros', 'picnic blanket', ['mantel', 'cuadros']),
  // ── small things ──
  F('ga_gnome', 'surface', 1, 1, 0.5, 'duendecito de jardín', 'garden gnome', ['gorro', 'abrigo', 'barba']),
  F('ga_pinwheel', 'surface', 1, 1, 0.65, 'rehilete que gira', 'pinwheel', ['aspas', 'aspas 2', 'palito']),
  F('ga_snail', 'surface', 1, 1, 0.3, 'caracol de barro', 'snail', ['concha', 'cuerpo']),
  F('ga_mushrooms', 'surface', 1, 1, 0.42, 'honguitos que brillan de noche', 'mushrooms', ['gorro', 'puntos'], { glow: true }),
  F('ga_watering_can', 'surface', 1, 1, 0.36, 'regadera con flores', 'watering can', ['regadera', 'flores']),
];

/** Every shape a furniture item can use, indoors and outdoors. */
export const ALL_FURNITURE_MODELS: readonly FurnitureModel[] = [...FURNITURE_MODELS, ...GARDEN_MODELS];

/** Fences and grounds of the garden (ItemDef.style.pattern of kinds 'fence' and 'ground'). The first one of each is the plain default. */
export const FENCE_PATTERNS: readonly string[] = ['picket', 'hedge', 'stone', 'bamboo', 'pencils', 'trellis', 'lights'];
export const GROUND_PATTERNS: readonly string[] = ['lawn', 'meadow', 'clover', 'sand', 'pebbles', 'deck', 'flagstone', 'leaves', 'stardust'];

/** Wallpaper and floor patterns the room shader can draw (ItemDef.style.pattern). */
export const WALL_PATTERNS: readonly string[] = ['plain', 'stripes', 'dots', 'stars', 'clouds', 'waves', 'leaves', 'hearts', 'checks', 'rainbow', 'blocks', 'jungle'];
export const FLOOR_PATTERNS: readonly string[] = ['planks', 'tiles', 'checks', 'carpet', 'petate', 'hex', 'clouds', 'sand', 'royal', 'tracks'];

export const ALL_ITEM_MODEL_IDS: readonly string[] = [
  ...OUTFIT_MODELS.map(m => m.id),
  ...RIDE_MODELS.map(m => m.id),
  ...FIND_MODELS.map(m => m.id),
  ...MISC_MODELS.map(m => m.id),
  ...ALL_FURNITURE_MODELS.map(m => m.id),
];

/** Plant growth models are derived: the engine shows sprout → the produce's own model. */
export const PRODUCE_FOR_GARDEN: readonly string[] = ['strawberry', 'carrot', 'pumpkin', 'daisy', 'tulip', 'sunflower', 'dahlia'];
