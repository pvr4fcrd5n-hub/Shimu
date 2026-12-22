/**
 * Who lives in Lunaria: the looks that the six stories share, so everybody is the same person from one
 * story to the next. A story takes the ones it needs: `cast: { fai: FAI, collector: COLLECTOR }`.
 */
import type { CastLook } from '../types';

/** The crystal fox. (Later in the stories it has a new name, but it looks the same.) */
export const FAI: CastLook = { critter: 'zorrito', skin: 'crystal', fur: '#C4EAFF', belly: '#FBFDFF', accent: '#7FC8FF', eyes: 'sparkle', es: 'zorro de cristal', en: 'crystal fox' };

/** The grandmother's friend: an old crystal fox, clouded over because nobody said her name… */
export const ALBA_GRAY: CastLook = { critter: 'zorrito', skin: 'clouded', fur: '#C9C6D8', belly: '#E6E4EE', accent: '#A5A2BA', eyes: 'oval', size: 0.95, es: 'zorra gris', en: 'gray fox' };
/** …and the same one when everybody says it: all the colours of the dawn. */
export const ALBA: CastLook = { critter: 'zorrito', skin: 'crystal', fur: '#FFD6CC', belly: '#FFF2C4', accent: '#FFA9C4', eyes: 'oval', size: 1, es: 'zorra de cristal', en: 'crystal fox' };

/** The Collector of Lights: a gentle giant with a beard, who was only lonely. */
export const COLLECTOR: CastLook = {
  critter: 'osito', fur: '#A2979F', belly: '#D8CFD2', accent: '#8A7F8E', eyes: 'dot', size: 1.9,
  costume: { long_beard: ['#D9D7E4'], star_robe: ['#4C5A9C', '#FFDF8A', '#E3C48E'] }, es: 'el Coleccionista', en: 'collector',
};

/** The Weaver of Shadows: grey thread while nobody invites her, silver when she is free. */
export const WEAVER_GRAY: CastLook = { cutout: 'weaver', color: '#8E8AA6', es: 'la Tejedora', en: 'weaver' };
export const WEAVER: CastLook = { cutout: 'weaver', color: '#DDE6FF', es: 'la Tejedora', en: 'weaver' };

/** The Name Swallower, and who it is once somebody gives it a name. */
export const SWALLOWER: CastLook = { cutout: 'swallower', color: '#A9A6BC', es: 'el Traganombres', en: 'name swallower' };
export const ECHO: CastLook = { cutout: 'echo', color: '#DCE5F8', es: 'Eco', en: 'echo' };

/** The boy of the mirrors: about fifteen, in a coat too long for him, with his hair over his eyes. */
export const BOY: CastLook = {
  critter: 'perrito', fur: '#B9C6EA', belly: '#F0F3FC', accent: '#7381B8', eyes: 'oval', size: 1.12,
  costume: { fringe: ['#59649C'], long_coat: ['#5A6AA8', '#E9C67E', '#A07BB4'] }, es: 'muchacho', en: 'boy',
};

/** Chispa, a star born this week: with her light on, and off. */
export const SPARK: CastLook = { cutout: 'spark', color: '#FFC46A', size: 0.42, es: 'Chispa, la estrellita', en: 'little star' };
export const SPARK_OUT: CastLook = { cutout: 'spark_out', color: '#D3CBC6', size: 0.42, es: 'Chispa, la estrellita', en: 'little star' };

/** The Nimodo: grey, soft and far too comfortable. It grows when somebody gives up (size 0.4 … 2.4). */
export const PILLOW: CastLook = { cutout: 'pillow', color: '#A9A7B6', es: 'el Nimodo', en: 'grumpy pillow' };

export const LUNARIA_CAST: Record<string, CastLook> = {
  fai: FAI, alba_gray: ALBA_GRAY, alba: ALBA, collector: COLLECTOR, weaver_gray: WEAVER_GRAY, weaver: WEAVER,
  swallower: SWALLOWER, echo: ECHO, boy: BOY, spark: SPARK, spark_out: SPARK_OUT, pillow: PILLOW,
};
