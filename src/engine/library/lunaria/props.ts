/** The things of the Cuentos de Lunaria. They stand on y = 0, about one character tall at most. */
import type { PaperThing, PropPainter } from '../paperKit';
import { HOME } from './propsHome';
import { KITCHEN } from './propsKitchen';
import { LIGHTS } from './propsLight';
import { MIRRORS } from './propsMirror';
import { NAMES } from './propsNames';
import { WORKSHOP } from './propsWorkshop';

export const LUNARIA_PROPS: Record<string, PropPainter | PaperThing> = { ...WORKSHOP, ...LIGHTS, ...KITCHEN, ...MIRRORS, ...NAMES, ...HOME };
