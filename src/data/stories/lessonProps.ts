/**
 * The models made for the lessons (src/engine/models/lesson/), as things of a page: the animals, toys, food,
 * vehicles and houses a second grader knows by name; and the paper made for the books in English. Any story can use them.
 */
import { m, p, type PropDef } from './propDef';

export const LESSON_DEFS = {
  // ── animals ──
  cow: m('an_cow', 1.1, 'vaca', 'cow'), pig: m('an_pig', 1.15, 'cerdito', 'pig'), farm_hen: m('an_hen', 1.25, 'gallina', 'hen'), rooster: m('an_rooster', 1.25, 'gallo', 'rooster'),
  chick: m('an_chick', 1.5, 'pollito', 'chick'), duck: m('an_duck', 1.3, 'pato', 'duck'), goose: m('an_goose', 1.15, 'ganso', 'goose'), sheep: m('an_sheep', 1.1, 'oveja', 'sheep'),
  goat: m('an_goat', 1.1, 'cabra', 'goat'), horse: m('an_horse', 1.05, 'caballo', 'horse'), cat: m('an_cat', 1.15, 'gato', 'cat'), dog: m('an_dog', 1.15, 'perro', 'dog'),
  rabbit: m('an_rabbit', 1.25, 'conejo', 'rabbit'), mouse: m('an_mouse', 1.5, 'ratón', 'mouse'), frog: m('an_frog', 1.4, 'rana', 'frog'), turtle: m('an_turtle', 1.3, 'tortuga', 'turtle'),
  bird: m('an_bird', 1.5, 'pájaro', 'bird'), owl: m('an_owl', 1.3, 'búho', 'owl'), squirrel: m('an_squirrel', 1.3, 'ardilla', 'squirrel'), deer: m('an_deer', 1.05, 'venado', 'deer'),
  spider: m('an_spider', 1.4, 'araña', 'spider'), dolphin: m('an_dolphin', 1.1, 'delfín', 'dolphin'),
  // ── music, toys, school ──
  drum: m('wo_drum', 1.35, 'tambor', 'drum'), trumpet: m('wo_trumpet', 1.7, 'trompeta', 'trumpet'), microphone: m('wo_microphone', 1.8, 'micrófono', 'microphone'),
  doll: m('wo_doll', 1.4, 'muñeca', 'doll'), robot: m('wo_robot', 1.2, 'robot', 'robot'), puzzle: m('wo_puzzle', 1.5, 'rompecabezas', 'puzzle'), skateboard: m('wo_skateboard', 1.3, 'patineta', 'skateboard'),
  ticket: m('wo_ticket', 2, 'boleto', 'ticket'), medal: m('wo_medal', 1.8, 'medalla', 'medal'), backpack: m('wo_backpack', 1.3, 'mochila', 'backpack'), bag: m('wo_bag', 1.4, 'bolsa', 'bag'),
  box: m('wo_box', 1.25, 'caja', 'box'), pencil: m('wo_pencil', 1.8, 'lápiz', 'pencil'), drawing: m('wo_drawing', 1.8, 'dibujo', 'drawing'),
  paints: m('wo_paints', 1.6, 'pinturas', 'paints'), ribbon: m('wo_ribbon', 1.6, 'moño', 'ribbon'), soap: m('wo_soap', 1.8, 'jabón', 'soap'),
  // ── food and the kitchen ──
  donut: m('wo_donut', 2, 'dona', 'donut'), nuts: m('wo_nuts', 1.6, 'nueces', 'nuts'), drink: m('wo_drink', 2, 'bebida', 'drink'), milk: m('wo_milk', 1.6, 'leche', 'milk'), juice: m('wo_juice', 1.6, 'jugo', 'juice'),
  eggs: m('wo_eggs', 1.6, 'huevos', 'eggs'), nest: m('wo_nest', 1.7, 'nido', 'nest'), egg_nest: m('wo_nest', 1.7, 'nido con huevos', 'nest with eggs'), cheese: m('wo_cheese', 1.7, 'queso', 'cheese'), sandwich: m('wo_sandwich', 1.9, 'sándwich', 'sandwich'), pizza: m('wo_pizza', 1.5, 'pizza', 'pizza'),
  cake: m('wo_cake', 1.35, 'pastel', 'cake'), soup: m('wo_soup', 1.7, 'sopa', 'soup'), pancakes: m('wo_pancakes', 1.6, 'hot cakes', 'pancakes'), popcorn: m('wo_popcorn', 1.6, 'palomitas', 'popcorn'),
  cup: m('wo_cup', 1.8, 'taza', 'cup'), fruit_basket: m('wo_basket', 1.5, 'canasta', 'basket'), sink: m('wo_sink', 1.05, 'lavabo', 'sink'), door: m('wo_door', 1, 'puerta', 'door'),
  // ── on the road and in town ──
  van: m('wo_van', 1.05, 'camioneta', 'van'), car: m('wo_car', 1.05, 'coche', 'car'), bus: m('wo_bus', 1, 'camión', 'bus'), truck: m('wo_truck', 1, 'camión de carga', 'truck'), bike: m('wo_bike', 1.1, 'bicicleta', 'bike'),
  sailboat: m('wo_boat', 1.1, 'barco', 'boat'), plane: m('wo_plane', 1.05, 'avión', 'plane'), tractor: m('wo_tractor', 1.05, 'tractor', 'tractor'), barn: m('wo_barn', 1, 'granero', 'barn'),
  haystack: m('wo_haystack', 1.1, 'paja', 'hay'), corn: m('wo_corn', 1.1, 'maíz', 'corn'), store: m('wo_store', 1, 'tienda', 'store'), bakery: m('wo_bakery', 1, 'panadería', 'bakery'), bus_stop: m('wo_bus_stop', 1, 'parada del camión', 'bus stop'),
  // ── paper made for the books in English (src/engine/library/english.ts says what each `with` takes) ──
  stage: p('stage', 'escenario', 'stage'), tins: p('tins', 'latas', 'tin cans'), machine: p('machine', 'máquina', 'machine'), egg: p('egg', 'huevo', 'egg'), straw_hat: p('straw_hat', 'sombrero', 'hat'),
  splash: p('splash', 'chapuzón', 'splash'), surf: p('surf', 'tabla de surf', 'surfboard'), big_balloon: p('big_balloon', 'globo', 'balloon'), note: p('note', 'mensaje', 'message'), bathtub: p('bathtub', 'tina', 'bathtub'),
  clock: p('clock', 'reloj', 'clock'), score: p('score', 'puntos', 'points'), shades: p('shades', 'lentes de sol', 'sunglasses'), big_wave: p('big_wave', 'ola', 'wave'), van_patches: p('van_patches', 'camioneta', 'van', 1.05),
} satisfies Record<string, PropDef>;
