/**
 * Secretos: the fifteen hidden surprises, the twelve rubber ducks in costume and everything they say
 * (docs/GAME_DESIGN.md "Secretos"). Rules in src/core/secrets.ts, what happens on the islands in
 * src/engine/world/secrets.ts. The game never announces any of this: until the first one is found,
 * nothing on the screen says that there are secrets.
 *
 * Ids are saved in profiles (`stats['sec:<id>']`, `stats['duck:<id>']`): never rename or reuse one.
 */
import type { DuckDef, SecretCatalog, SecretDef, WishDef } from './schema';

export const SECRETS: SecretDef[] = [
  { id: 'lumi', title: 'Estornudo de estrellas', riddle: 'Hazle cosquillas a Lumi. Muchas.', line: '«A… a… ¡ACHÍS!» Llovieron estrellas.' },
  { id: 'fuente', title: 'La fuente que baila', riddle: 'Baila junto a mí y yo bailo contigo.', line: 'El agua también se sabe los pasos.', island: 'shimu' },
  { id: 'deseo', title: 'Un deseo de una perla', riddle: 'Una perla al agua. ¿Qué puede salir mal?', line: 'Nunca sabes qué va a salir de la fuente.', island: 'shimu' },
  { id: 'luna', title: 'La Luna se baña', riddle: 'De noche, la Luna flota junto al muelle. Tócala tres veces.', line: '«Shhh. No le digas al Sol.»', island: 'shimu' },
  { id: 'raton', title: 'La puertita', riddle: 'Hay una puerta para quien sabe hacerse chiquito.', line: 'Té con Migaja, servido en un dedal.', island: 'shimu', gift: 'fu_mouse_chair' },
  { id: 'titulo', title: 'La canción del título', riddle: 'Antes de entrar, toca las cinco letras en orden.', line: 'S-H-I-M-U: do, re, mi, fa, sol.' },
  { id: 'pulpo', title: 'Los zapatos de Don Pulpo', riddle: 'Alguien junta botas viejas debajo del muelle. ¿Para qué querrá ocho?', line: 'Ocho botas, ocho patas y mucho ritmo.', island: 'shimu' },
  { id: 'huella', title: 'La huella gigante', riddle: 'Sé enorme y pisa la playa.', line: '¡CUIDADO CON LOS PIES!', island: 'shimu' },
  { id: 'arcoiris', title: 'El arcoíris de a dos', riddle: 'Bebe colores y baila en la punta del muelle.', line: 'Dos arcoíris y un pez en resbaladilla.', island: 'shimu' },
  { id: 'concha', title: 'La concha chismosa', riddle: 'Pon la oreja. El mar cuenta secretos.', line: '«Pssst… dicen que…»', island: 'coral' },
  { id: 'ocupado', title: '¡Está ocupado!', riddle: 'En el bosque hay una casita muy educada. Toca, toca y toca.', line: '«¿Otra vez tú?» Y te dio una flor.', island: 'bosque' },
  { id: 'hadas', title: 'El baile de las hadas', riddle: 'Hay un anillo de hongos en el pasto. Baila en medio y ya verás.', line: 'Bailaron todas a tu paso.', island: 'bosque' },
  { id: 'borregos', title: 'Uno, dos, tres borreguitos', riddle: 'Siéntate en la pradera y no hagas nada. Cuenta.', line: 'El número diez se quedó dormido.', island: 'bosque' },
  { id: 'muneco', title: 'El muñeco que saluda', riddle: 'En la cumbre, alguien espera un saludo desde la primera nevada.', line: 'Debajo del sombrero dormía un pajarito.', island: 'cumbre' },
  { id: 'estrellas', title: 'Lluvia de estrellas', riddle: 'De noche, siéntate en el mirador de la cumbre y mira para arriba.', line: 'Pediste un deseo. No lo digas.', island: 'cumbre' },
];

/** Half behind something, never inside it: tests/data/secrets.test.ts checks that each one can be reached. */
export const DUCKS: DuckDef[] = [
  { id: 'capitan', name: 'Pato Capitán', costume: 'gorra de marinero', riddle: 'Veo salir los barcos, pero no sé remar.', island: 'shimu', x: 2.5, z: 21.3, yaw: 0.5 },
  { id: 'panadero', name: 'Pato Panadero', costume: 'gorro de chef', riddle: 'Huele a pan y a chocolate. Aquí me quedo.', island: 'shimu', x: -21.6, z: -7.0, yaw: -0.5 },
  { id: 'lector', name: 'Pato Lector', costume: 'lentes y librito', riddle: 'Shhh… voy en la página doce.', island: 'shimu', x: -13.4, z: -14.8, yaw: -0.4 },
  { id: 'buzo', name: 'Pato Buzo', costume: 'visor y snorkel', riddle: 'Vivo donde el mar se hace chiquito.', island: 'coral', x: -14.2, z: 3.4, yaw: 0.4 },
  { id: 'hawaiano', name: 'Pato Palmera', costume: 'collar de flores', riddle: 'Duermo la siesta abajo de un coco.', island: 'coral', x: 9.9, z: -5.0, yaw: 0.5 },
  { id: 'perla', name: 'Pato Perla', costume: 'dentro de una concha', riddle: 'Mi cama se abre y se cierra.', island: 'coral', x: -2.4, z: -15.0, yaw: -0.3 },
  { id: 'hongo', name: 'Pato Honguito', costume: 'sombrero de hongo', riddle: 'Si llueve no me mojo: traigo mi techo.', island: 'bosque', x: -11.6, z: -11.4, yaw: 0.5 },
  { id: 'huellas', name: 'Pato Detective', costume: 'lupa', riddle: 'Sigo unas huellas. Creo que son las mías.', island: 'bosque', x: -16.2, z: -14.6, yaw: 0.7 },
  { id: 'dormido', name: 'Pato Dormilón', costume: 'gorro de dormir', riddle: 'Cuéntame un cuento y me duermo otra vez.', island: 'bosque', x: 4.6, z: -18.4, yaw: -0.5 },
  { id: 'bufanda', name: 'Pato Bufanda', costume: 'bufanda y orejeras', riddle: 'Tengo un amigo de nieve. No habla mucho.', island: 'cumbre', x: 5.3, z: -5.1, yaw: 0.4 },
  { id: 'luna', name: 'Pato Astronauta', costume: 'casco', riddle: 'Estoy a un aleteo de la Luna.', island: 'cumbre', x: -1.4, z: -13.2, yaw: -0.4 },
  { id: 'dorado', name: 'Pato Dorado', costume: 'corona', riddle: 'Brillo donde todo brilla.', island: 'cumbre', x: -8.6, z: -10.0, yaw: -0.3 },
];

/** What a pearl in the fountain brings: always in this order, never by luck. */
export const WISHES: WishDef[] = [
  { id: 'pez', line: '¡Tu perla regresó!', back: true },
  { id: 'burbujas', line: 'Llovieron burbujas.' },
  { id: 'eructo', line: 'La fuente se disculpó.' },
  { id: 'bota', line: 'Salió una bota vieja. Está en tu Mochila.', item: 'f_boot' },
  { id: 'arco', line: 'Un arcoíris chiquitito.' },
  { id: 'rosa', line: '¡Agua de fresa!' },
  { id: 'luces', line: 'Los faroles se saben una canción.' },
  { id: 'pato', line: 'Un pato con prisa.' },
];

export const SECRET_CATALOG: SecretCatalog = {
  secrets: SECRETS,
  ducks: DUCKS,
  wishes: WISHES,
  prizes: { secrets: 'o_glasses_secret', ducks: 'o_hat_duck' },
  boots: { secret: 'pulpo', item: 'f_boot' },
};

/** Who speaks in a bubble: the name on it, the model of the portrait (src/engine/models/props/secrets.ts) and the friend whose voice they borrow. */
export const SPEAKERS = {
  pulpo: { name: 'Don Pulpo', model: 'sec_octopus_bust', voice: 'pino' },
  tentaculo: { name: '¿Quién será?', model: 'sec_tentacle_bust', voice: 'pino' },
  raton: { name: 'Migaja', model: 'sec_mouse_bust', voice: 'robin' },
  puerta: { name: 'La puertita', model: 'sec_mouse_door', voice: 'robin' },
  casita: { name: 'La casita', model: 'mushroom_house', voice: 'castor' },
  cangrejo: { name: 'Un cangrejo', model: 'sec_crab_bust', voice: 'brisa' },
  luna: { name: 'La Luna', model: 'sec_moon_bust', voice: 'estela' },
  fuente: { name: 'La fuente', model: 'fountain_star', voice: 'olita' },
  pez: { name: 'Un pez', model: 'sec_fish_bust', voice: 'tito' },
  concha: { name: 'La concha', model: 'shell_big', voice: 'luna' },
  borrego: { name: '', model: 'sec_sheep' },
  estrellas: { name: '', model: 'sec_pic_estrellas' },
} as const;
export type SpeakerId = keyof typeof SPEAKERS;

export const SAY = {
  bootAsk: '¿Me la regalas?',
  bootYes: 'Sí',
  bootNo: 'Hoy no',
  bootLater: 'Bueno… aquí espero.',
  /** One for each boot, in order; the eighth starts the dance. */
  bootThanks: [
    '¡Gracias! Me queda justo en la tres.',
    '¡Ya van dos! Ya casi bailo.',
    '¡Tres! Esta huele a mar. Me encanta.',
    '¡Cuatro! Ya voy a la mitad.',
    '¡Cinco! Una me aprieta, pero qué elegancia.',
    '¡Seis! ¿Oyes? Ya hacen toc, toc.',
    '¡Siete! Falta una. ¡Qué nervios!',
    '¡Ocho! Hazme un campito, que ahí voy.',
  ],
  octopusBow: '¡Ocho botas! Soy Don Pulpo, para bailarte.',
  octopusHi: '¡Hola! Hoy traigo puestas las ocho.',
  knock: ['¡Ocupado!', '¡Que está ocupado!', '¿Otra vez tú?'],
  noFit: 'Toc, toc… Se oye una vocecita: «¡No cabes!»',
  mouse: '¡Por fin alguien de mi tamaño! Soy Migaja. ¿Una taza de té?',
  mouseGift: 'Llévate una sillita. ¡Vuelve cuando quieras!',
  mouseAgain: '¡Volviste! ¿Otra tacita de té?',
  crab: '¡CUIDADO CON LOS PIES!',
  moon: 'Shhh. No le digas al Sol.',
  fish: '¡Se te cayó!',
  burp: '¡Perdón!',
  shell: 'Pssst… dicen que…',
  shellAll: 'Pssst… ya te sabes todos los secretos. ¡Qué orejas!',
  star: 'Pide un deseo. No lo digas.',
  sheep: ['One…', 'two…', 'three…', 'four…', 'five…', 'six…', 'seven…', 'eight…', 'nine…', 'ten…'],
  sheepSleep: 'Zzz…',
} as const;

/** The world's extra buttons: what they say, for the places that have one. */
export const PRESS = {
  deseo: { name: 'Fuente', verb: 'Echar una perla', icon: 'pearl' },
  ocupado: { name: 'Casita de hongo', verb: 'Tocar', icon: 'hand' },
  raton: { name: '¿Una puertita?', verb: 'Tocar', icon: 'hand' },
  concha: { name: 'Concha gigante', verb: 'Escuchar', icon: 'speaker' },
} as const;
export type PressId = keyof typeof PRESS;

/**
 * Where each secret waits on its island. `r` = how near the player has to be (for the ones that listen
 * to a dance, a nap or a wave); the model of the thing itself stands at `at` when it is not the same.
 */
export const PLACES = {
  fountain: { island: 'shimu', x: 0, z: -2, r: 4.2 },
  /** The Moon's reflection floats here at night. */
  moon: { island: 'shimu', x: -2.3, z: 29.2, r: 11 },
  /** The tiny door, at the foot of the library's wall (yaw: the way it looks). */
  door: { island: 'shimu', x: -11.62, z: -11.86, yaw: 0, r: 1.75 },
  /** The boards of the pier; Don Pulpo lives under them, on the side where nothing is tied up. */
  pier: { island: 'shimu', x: 0, z: 27.2, r: 3.4 },
  octopus: { island: 'shimu', x: -2.0, z: 27.0 },
  /** The Pato Enorme, for ever: out in the bay. */
  bigDuck: { island: 'shimu', x: -20.5, z: 21.5 },
  /** The pond where the ducks that were found swim. */
  pond: { island: 'shimu', x: 17, z: -10.5, r: 2.3 },
  shell: { island: 'coral', x: 0, z: -14.4, r: 4.4 },
  mushroom: { island: 'bosque', x: -13, z: -7.6, r: 3.4 },
  ring: { island: 'bosque', x: 14.6, z: -15.2, r: 2.6 },
  meadow: { island: 'bosque', x: -12.6, z: 8, r: 3.6 },
  snowman: { island: 'cumbre', x: 4.5, z: -4.6, r: 3 },
  lookout: { island: 'cumbre', x: 12.8, z: 2.8, r: 3.2 },
} as const;
