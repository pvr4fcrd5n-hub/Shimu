/**
 * Finds: things collected on the islands (Álbum sections by tag). Colour variants of one model make
 * rarer versions. `find.english` is the simple school-level English word shown the first time.
 * Sell price per rarity (docs/GAME_DESIGN.md §10): 3 / 6 / 12 / 25.
 *
 * Island flavour:
 *  - shimu: everyday shells on the beach, garden bugs, orchard fruit, meadow flowers.
 *  - coral: tide-pool shells, pearls, starfish, tropical fruit, sea treasures (fossil, bottle).
 *  - bosque: butterflies, fireflies, mushrooms, pinecones, crystals, an old key.
 *  - cumbre: snow flowers, bellflowers, plums and blueberries, fireflies, a snow butterfly, ice and
 *    stones (quartz, moonstone) and the legendary star fragment. No shells and no fish on the mountain.
 *  - numeros (Laguna Cristal): water lilies, things of crystal that are alive, pitaya and tuna from the puff trees,
 *    stones that hide something, and the moon drop.
 *
 *  - Pesca: the catches of the fishing spots (src/data/fishing.ts). They never lie on the ground and
 *    no tree drops them: the only way to get one is to fish it. Sea fish at the Isla Shimu pier, reef
 *    fish at the Cayo Coral pier, pond life in Bosque Susurro, clear and bright fish in Laguna Cristal. Every one carries a true little fact.
 *
 * Item ids are saved in profiles: never rename or reuse one.
 */
import type { Hex, ItemDef, ItemId, IslandId, Rarity } from '../../core/types';
import { FIND_MODELS, type FindTag } from '../modelKit';
import { P, X } from '../palette';

export const FIND_SELL: Record<Rarity, number> = { 1: 3, 2: 6, 3: 12, 4: 25 };

const TAG_OF = new Map(FIND_MODELS.map(m => [m.id, m.tag]));

/** Colours of finds (and other non-outfit items) whose model has colour slots. */
export const FIND_COLORS: Record<ItemId, Hex[]> = {};

function find(
  id: string, name: string, model: string, rarity: Rarity, islands: IslandId[], english: string,
  colors?: Hex[], desc?: string,
): ItemDef {
  const tag = TAG_OF.get(model) as FindTag | undefined;
  if (!tag) throw new Error(`find ${id}: unknown model ${model}`);
  if (colors) FIND_COLORS[id] = colors;
  const def: ItemDef = {
    id,
    kind: 'find',
    name,
    rarity,
    sell: FIND_SELL[rarity],
    sources: ['find'],
    find: { tag, model, islands, english },
  };
  if (desc) def.desc = desc;
  return def;
}

/** A catch of the Pesca activity. `size` is how big its shadow is in the water (1 small … 3 big). */
function fish(
  id: string, name: string, model: string, rarity: Rarity, size: 1 | 2 | 3, islands: IslandId[], english: string,
  desc: string, colors?: Hex[],
): ItemDef {
  const def = find(id, name, model, rarity, islands, english, colors, desc);
  def.find!.size = size;
  return def;
}

const S: IslandId = 'shimu';
const C: IslandId = 'coral';
const B: IslandId = 'bosque';
const U: IslandId = 'cumbre';
const L: IslandId = 'numeros';

export const FINDS: ItemDef[] = [
  // ── conchas ──
  find('f_shell_spiral', 'Caracol de mar', 'shell_spiral', 1, [S, C], 'seashell', [P.cream, P.peach]),
  find('f_shell_spiral_pink', 'Caracol rosado', 'shell_spiral', 2, [C], 'pink seashell', [P.rose, P.cream]),
  find('f_shell_fan', 'Concha abanico', 'shell_fan', 1, [S, C], 'shell', [P.peach, P.cream]),
  find('f_shell_fan_lilac', 'Concha lila', 'shell_fan', 2, [S, C], 'purple shell', [P.lilac, P.cream]),
  find('f_shell_cone', 'Caracola', 'shell_cone', 2, [C], 'conch', [P.vanilla, P.rose]),
  find('f_shell_cone_gold', 'Caracola dorada', 'shell_cone', 4, [C], 'golden conch', [X.gold, P.peach],
    'Dicen que si la escuchas, oyes cantar a la caracola gigante.'),
  find('f_starfish', 'Estrella de mar', 'starfish', 1, [S, C], 'starfish', [P.coral, P.peach]),
  find('f_starfish_blue', 'Estrella de mar azul', 'starfish', 2, [C], 'blue starfish', [P.sky, P.cloud]),
  find('f_sand_dollar', 'Galleta de mar', 'sand_dollar', 2, [S, C], 'sand dollar', [P.vanilla]),
  find('f_oyster_pearl', 'Ostra con perla', 'oyster_pearl', 3, [C], 'pearl', [P.lilac, P.cream]),
  find('f_oyster_pink', 'Ostra con perla rosa', 'oyster_pearl', 4, [C], 'pink pearl', [P.violet, P.rose],
    'Una perla rosita, muy muy rara.'),

  // ── bichos ──
  find('f_butterfly', 'Mariposa amarilla', 'butterfly', 1, [S, B], 'butterfly', [P.lemon, P.honey]),
  find('f_butterfly_blue', 'Mariposa azul', 'butterfly', 2, [S, B], 'blue butterfly', [P.sky, P.violet]),
  find('f_butterfly_pink', 'Mariposa rosa', 'butterfly', 2, [S], 'pink butterfly', [P.rose, P.berry]),
  find('f_butterfly_monarch', 'Mariposa monarca', 'butterfly', 3, [B], 'monarch butterfly', [X.tangerine, P.ink],
    'Viaja muy lejos cada invierno para descansar en los bosques de México.'),
  find('f_butterfly_rainbow', 'Mariposa arcoíris', 'butterfly', 4, [B], 'rainbow butterfly', [P.aqua, P.rose]),
  find('f_ladybug', 'Catarina', 'ladybug', 1, [S, B], 'ladybug', [X.cherry]),
  find('f_ladybug_gold', 'Catarina dorada', 'ladybug', 3, [B], 'golden ladybug', [X.gold]),
  find('f_bee', 'Abejita', 'bee', 1, [S], 'bee'),
  find('f_snail', 'Caracol de jardín', 'snail', 1, [S, B], 'snail', [P.honey, P.sand]),
  find('f_snail_violet', 'Caracol de jardín lila', 'snail', 2, [B], 'purple snail', [P.violet, P.lilac]),
  find('f_dragonfly', 'Libélula', 'dragonfly', 2, [S, B], 'dragonfly', [P.teal, P.sky]),
  find('f_dragonfly_rose', 'Libélula rosa', 'dragonfly', 3, [B], 'pink dragonfly', [P.berry, P.rose]),
  find('f_firefly', 'Luciérnaga', 'firefly', 2, [B, U], 'firefly', undefined,
    'Su colita brilla en la noche.'),
  find('f_beetle', 'Escarabajo verde', 'beetle', 2, [S, B], 'beetle', [P.moss]),
  find('f_beetle_jewel', 'Escarabajo joya', 'beetle', 3, [B], 'shiny beetle', [P.violet]),
  find('f_butterfly_snow', 'Mariposa de nieve', 'butterfly', 2, [U], 'snow butterfly', ['#F7F2FF', '#C9B4F4'],
    'Sus alas son blancas como la nieve, con puntitos lilas.'),

  // ── fruta ── (orchard trees, wild spawns and garden produce)
  find('f_apple', 'Manzana', 'apple', 1, [S], 'apple', [X.cherry]),
  find('f_apple_green', 'Manzana verde', 'apple', 2, [B], 'green apple', [P.leaf]),
  find('f_orange', 'Naranja', 'orange', 1, [S], 'orange'),
  find('f_mango', 'Mango', 'mango', 1, [S, C], 'mango'),
  find('f_coconut', 'Coco', 'coconut', 1, [C], 'coconut'),
  find('f_banana', 'Plátano', 'banana', 1, [C], 'banana'),
  find('f_cherry', 'Cerezas', 'cherry', 2, [B], 'cherries'),
  find('f_strawberry', 'Fresa', 'strawberry', 2, [S], 'strawberry'),
  find('f_carrot', 'Zanahoria', 'carrot', 2, [S], 'carrot'),
  find('f_pumpkin', 'Calabaza', 'pumpkin', 3, [S, B], 'pumpkin'),
  find('f_plum', 'Ciruela', 'apple', 1, [U], 'plum', ['#9A62C4']),
  find('f_blueberry', 'Arándanos', 'cherry', 2, [U], 'blueberries', ['#6F7FD8'],
    'Crecen en arbustos chiquitos, aunque haga frío.'),

  // ── flor ──
  find('f_daisy', 'Margarita', 'daisy', 2, [S, B], 'daisy', [P.cream]),
  find('f_daisy_lemon', 'Margarita amarilla', 'daisy', 1, [S], 'yellow daisy', [P.lemon]),
  find('f_tulip', 'Tulipán', 'tulip', 2, [S], 'tulip', [P.rose]),
  find('f_tulip_violet', 'Tulipán morado', 'tulip', 3, [B], 'purple tulip', [P.violet]),
  find('f_sunflower', 'Girasol', 'sunflower', 3, [S], 'sunflower'),
  find('f_rose', 'Rosa', 'rose', 2, [S, B], 'rose', [P.berry]),
  find('f_rose_peach', 'Rosa durazno', 'rose', 3, [B], 'peach rose', [P.peach]),
  find('f_bluebell', 'Campanita', 'bluebell', 1, [B], 'bluebell', [P.lilac]),
  find('f_bluebell_sky', 'Campanita azul', 'bluebell', 2, [B], 'blue bluebell', [P.sky]),
  find('f_dahlia', 'Dalia', 'dahlia', 3, [S], 'dahlia', [P.berry],
    'La dalia es la flor nacional de México.'),
  find('f_dahlia_lilac', 'Dalia lila', 'dahlia', 4, [B], 'purple dahlia', [P.lilac]),
  find('f_snowflower', 'Flor de nieve', 'snow_flower', 1, [U], 'snow flower', ['#F7F2FF'],
    'Florece entre la nieve, muy cerca del cielo.'),
  find('f_bellflower_lilac', 'Campanita lila', 'bluebell', 2, [U], 'bellflower', ['#DDB8F2']),

  // ── tesoro ──
  find('f_gem_pink', 'Gema rosa', 'gem', 3, [S, C, B], 'pink gem', [P.rose]),
  find('f_gem_blue', 'Gema azul', 'gem', 3, [C, B], 'blue gem', [P.sky]),
  find('f_gem_star', 'Gema estelar', 'gem', 4, [B], 'star gem', [P.lemon]),
  find('f_coin', 'Moneda antigua', 'coin', 2, [S, C], 'old coin'),
  find('f_bottle', 'Botella con mensaje', 'bottle', 3, [S, C], 'bottle',
    undefined, 'Adentro hay un dibujo de una isla. ¿Quién lo mandaría?'),
  find('f_feather', 'Pluma', 'feather', 1, [S], 'feather', [P.cream]),
  find('f_feather_blue', 'Pluma azul', 'feather', 2, [C], 'blue feather', [P.sky]),
  find('f_feather_rose', 'Pluma rosa', 'feather', 2, [B], 'pink feather', [P.rose]),
  find('f_acorn', 'Bellota', 'acorn', 1, [S, B], 'acorn'),
  find('f_pinecone', 'Piña de pino', 'pinecone', 1, [B], 'pinecone'),
  find('f_crystal', 'Cristal', 'crystal', 3, [B], 'crystal', [P.aqua]),
  find('f_crystal_violet', 'Cristal morado', 'crystal', 3, [B], 'purple crystal', [P.violet]),
  find('f_key', 'Llave vieja', 'key', 3, [B], 'key', undefined,
    '¿Qué puerta abrirá? Nadie lo sabe.'),
  find('f_fossil', 'Fósil', 'fossil', 3, [C], 'fossil', undefined,
    'Una conchita de hace muchísimos años, hecha piedra.'),
  find('f_ice_crystal', 'Cristal de hielo', 'ice_crystal_item', 1, [U], 'ice crystal', ['#BCD2FF'],
    'Tiene seis puntas, como un copo de nieve.'),
  find('f_quartz_lilac', 'Cuarzo lila', 'crystal', 3, [U], 'quartz', ['#D2B6F7']),
  find('f_moonstone', 'Piedra de luna', 'gem', 3, [U], 'moonstone', ['#F2EEFA'],
    'Brilla suavecito, como la Luna en una noche clara.'),
  find('f_star_fragment', 'Pedacito de estrella', 'star_fragment', 4, [U], 'star fragment', ['#FFD36B'],
    'Un pedacito dorado que brilla solito. ¡Qué suerte encontrarlo!'),
  find('f_mushroom', 'Honguito', 'mushroom', 1, [B], 'mushroom', [X.cherry]),
  find('f_mushroom_blue', 'Honguito azul', 'mushroom', 2, [B], 'blue mushroom', [P.sky]),
  find('f_mushroom_glow', 'Honguito brillante', 'mushroom', 3, [B], 'glowing mushroom', [P.lemon]),

  // ── pesca: the sea at the Isla Shimu pier ──
  fish('f_fish_sardine', 'Sardina', 'fish_sardine', 1, 1, [S], 'sardine',
    'Nada con miles de amigas en grupos enormes llamados cardúmenes.'),
  fish('f_fish_bream', 'Mojarra', 'fish_bream', 1, 2, [S], 'sea bream',
    'Su cuerpo plateado brilla con el sol como un espejito.'),
  fish('f_fish_snapper', 'Huachinango', 'fish_snapper', 2, 2, [S], 'red snapper',
    'Es rojo de la cabeza a la cola y vive en el Golfo de México.'),
  fish('f_fish_puffer', 'Pez globo', 'fish_puffer', 2, 2, [S], 'pufferfish',
    'Cuando se asusta, traga agua y se infla como un globo.'),
  fish('f_fish_flying', 'Pez volador', 'fish_flying', 3, 2, [S], 'flying fish',
    'Salta fuera del agua y planea con sus aletas, como si volara.'),
  fish('f_fish_sail', 'Pez vela', 'fish_sail', 4, 3, [S], 'sailfish',
    'Es uno de los peces más rápidos de todo el mar.'),

  // ── pesca: the reef at the Cayo Coral pier ──
  fish('f_fish_clown', 'Pez payaso', 'fish_clown', 1, 1, [C], 'clownfish',
    'Vive entre los brazos de una anémona, que lo cuida de los peces grandes.'),
  fish('f_fish_angel', 'Pez ángel', 'fish_angel', 1, 2, [C], 'angelfish',
    'Es delgadito como una hoja, para pasar entre los corales.'),
  fish('f_fish_parrot', 'Pez loro', 'fish_parrot', 2, 2, [C], 'parrotfish',
    'Muerde el coral con su pico y lo convierte en arena blanca.'),
  fish('f_fish_tang', 'Pez cirujano azul', 'fish_tang', 2, 2, [C], 'blue tang',
    'Junto a la cola tiene una espinita filosa para defenderse.'),
  fish('f_fish_seahorse', 'Caballito de mar', 'seahorse', 3, 1, [C], 'seahorse',
    'El papá carga a los bebés en una bolsita de su panza.'),
  fish('f_fish_manta', 'Mantarraya gigante', 'manta_ray', 4, 3, [C], 'manta ray',
    'No tiene huesos: su esqueleto es de cartílago, como la punta de tu nariz.'),

  // ── pesca: the pond of Bosque Susurro ──
  fish('f_fish_tadpole', 'Renacuajo', 'tadpole', 1, 1, [B], 'tadpole',
    'Es una rana bebé. Primero le salen las patas de atrás.'),
  fish('f_fish_gold', 'Pez dorado', 'fish_gold', 1, 1, [B], 'goldfish',
    'Si lo cuidan bien, puede vivir muchos años.'),
  fish('f_fish_trout', 'Trucha arcoíris', 'fish_trout', 2, 2, [B], 'trout',
    'Le gusta el agua fría y limpia de los ríos.'),
  fish('f_fish_catfish', 'Bagre bigotón', 'fish_catfish', 2, 2, [B], 'catfish',
    'Con sus bigotes encuentra comida en el fondo, aunque esté oscuro.'),
  fish('f_fish_koi', 'Carpa koi', 'fish_koi', 3, 3, [B], 'koi',
    'Las koi viven muchísimo. Algunas pasan de los cincuenta años.'),
  fish('f_fish_koi_gold', 'Koi dorada', 'fish_koi', 4, 3, [B], 'golden koi',
    'Dicen que ver una koi dorada trae buena suerte.', ['#FFC83D', '#FFF0B0', '#FF8A3D']),

  // ── pesca: not everything on the hook is a fish ──
  fish('f_boot', 'Bota vieja', 'old_boot', 1, 2, [S, C, B, L], 'boot',
    'Alguien la perdió hace mucho. ¡Ahora es casita de cangrejos!'),

  // ── Laguna Cristal: what lies on the shore and what falls from the puff trees ──
  find('f_water_lily', 'Nenúfar', 'water_lily', 1, [L], 'water lily', ['#FF9CC8'],
    'Se abre con el sol y se cierra para dormir, como tus ojos.'),
  find('f_crystal_flower', 'Flor de cristal', 'crystal_flower', 2, [L], 'crystal flower', ['#E0438A', '#FFB0D4'],
    'Solo crece en la laguna. Si soplas despacito, hace «tin».'),
  find('f_crystal_dragonfly', 'Libélula de cristal', 'crystal_dragonfly', 2, [L], 'crystal dragonfly', ['#1FB3B8', '#5CC8FF'],
    'Sus alas parecen ventanitas. Ve hacia todos lados a la vez.'),
  find('f_light_butterfly', 'Mariposa de luz', 'light_butterfly', 3, [L], 'glowing butterfly', ['#8F7BE8', '#9FF3EC'],
    'Sale cuando empieza a oscurecer y prende sus dos lunitas.'),
  find('f_shiny_snail', 'Caracol brillante', 'shiny_snail', 1, [L], 'shiny snail', ['#A88BEA', '#FFE3C4'],
    'Lleva su casa en la espalda, ¡y su casa es una geoda!'),
  find('f_pitaya', 'Pitaya', 'pitaya', 1, [L], 'dragon fruit', ['#F2559A'],
    'Es la fruta de un cactus. Su flor se abre una sola noche.'),
  find('f_tuna', 'Tuna', 'tuna_fruit', 2, [L], 'prickly pear', ['#E8486E'],
    'Es la fruta del nopal, el que sale en la bandera de México.'),
  find('f_smooth_pebble', 'Piedrita lisa', 'smooth_pebble', 1, [L], 'pebble', ['#B98BE8', '#FFA98A'],
    'El agua la pulió poquito a poquito, durante muchos años.'),
  find('f_crystal_point', 'Punta de cristal', 'crystal_point', 2, [L], 'crystal point', ['#3B8FF0', '#FF8FC4'],
    'Los cristales de cuarzo tienen siempre seis lados. ¡Cuéntalos!'),
  find('f_mini_geode', 'Mini geoda', 'mini_geode', 3, [L], 'little geode', ['#8A62DC', '#F0D8FF'],
    'Por fuera, una piedra cualquiera. Por dentro, un cielo entero.'),
  find('f_moon_drop', 'Gota de luna', 'moon_drop', 4, [L], 'moon drop', ['#86B4FF'],
    'Un pedacito de luz de luna que cayó en la laguna y no se apagó.'),

  // ── pesca: the shore of Laguna Cristal ──
  fish('f_fish_neon', 'Pez neón', 'fish_neon', 1, 1, [L], 'neon tetra',
    'Su raya azul brilla como un letrero de luz. Siempre nada en grupo.', ['#38C6FF', '#FF5470']),
  fish('f_fish_glass', 'Pez cristal', 'fish_glass', 1, 1, [L], 'glass fish',
    'Es tan transparente que se le ven los huesitos. ¡Existe de verdad!', ['#CFE9FF', '#6E9BE8']),
  fish('f_fish_discus', 'Pez disco', 'fish_discus', 2, 2, [L], 'discus fish',
    'Es redondo como un plato. Mamá y papá cuidan juntos a sus crías.', ['#FF9A4D', '#2FC4CF']),
  fish('f_fish_betta', 'Pez betta', 'fish_betta', 2, 2, [L], 'betta fish',
    'El papá hace un nido de burbujas para cuidar los huevitos.', ['#7B4FE0', '#FF6FB0']),
  fish('f_fish_gar', 'Pejelagarto', 'fish_gar', 3, 3, [L], 'gar',
    'Vive en los ríos de Tabasco. Su familia conoció a los dinosaurios.', ['#7FA65A', '#F3E3A6']),
  fish('f_fish_diamond', 'Carpa diamante', 'fish_diamond', 4, 3, [L], 'diamond carp',
    'Dicen que duerme en lo hondo y que cada escama es un deseo cumplido.', ['#BFE3FF', '#FFB8DC']),
];

/** Small treasures a shaken tree may drop (5% of shakes). */
export const TREE_TREASURES: ItemId[] = ['f_feather', 'f_acorn', 'f_coin', 'f_gem_pink'];
