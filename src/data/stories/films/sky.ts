/**
 * What only the films about the sky and the Earth have: their places, their things and who has a face.
 * Drawn in src/engine/library/films/sky*.ts. Things that change (`with`) go smoothly from how they were on
 * the page before; what each one takes is written over it there.
 */
import { p, type PropDef } from '../propDef';

/** Among the stars; a village under the mountains and the same land without it; the land of a river, from the snow to the sea. */
export type SkySetId = 'cosmos' | 'pueblo' | 'altiplano' | 'riverland';
export type SkyCutoutId = 'vapor_drop';

export const SKY_DEFS = {
  // the light comes from the left on all of them (`sun: 180`)
  film_earth: p('film_earth', 'la Tierra', 'Earth'), // { lon, spin, night, sun, mx, jp, ring }
  film_sun: p('film_sun', 'el Sol', 'Sun'),
  film_moon: p('film_moon', 'la Luna', 'Moon'), // { phase } or { sun }, { frame }
  moon_orbit: p('moon_orbit', 'la Luna alrededor de la Tierra', 'the Moon around the Earth'), // { phase, go }
  mercury: p('mercury', 'Mercurio', 'Mercury'),
  venus: p('venus', 'Venus', 'Venus'),
  mars: p('mars', 'Marte', 'Mars'),
  jupiter: p('jupiter', 'Júpiter', 'Jupiter'), // { lon, beside: with the Earth next to it, at its true size }
  saturn: p('saturn', 'Saturno', 'Saturn'),
  uranus: p('uranus', 'Urano', 'Uranus'),
  neptune: p('neptune', 'Neptuno', 'Neptune'),
  pluto: p('pluto', 'Plutón', 'Pluto'),
  planet_row: p('planet_row', 'los ocho planetas', 'the eight planets'),
  solar_system: p('solar_system', 'el Sistema Solar', 'the Solar System'),
  rocket: p('rocket', 'cohete', 'rocket'),
  rover: p('rover', 'robot explorador', 'robot'),
  rain_cloud: p('rain_cloud', 'nube', 'cloud'), // { fill }
  water_wheel: p('water_wheel', 'el ciclo del agua', 'the water cycle'),
  water_glass: p('water_glass', 'vaso de agua', 'glass of water'),
  popo: p('popo', 'volcán', 'volcano'), // { smoke, ash }
  volcano_cut: p('volcano_cut', 'volcán por dentro', 'inside a volcano'), // { magma, bubbles, ash, lava }
  milpa: p('milpa', 'maíz', 'corn'), // { grow }
  newborn_volcano: p('newborn_volcano', 'volcán recién nacido', 'newborn volcano'), // { grow }
  seismograph: p('seismograph', 'sismógrafo', 'seismograph', 1.35), // { shake }
  alert_light: p('alert_light', 'semáforo', 'traffic light'), // { on }
} satisfies Record<string, PropDef>;
