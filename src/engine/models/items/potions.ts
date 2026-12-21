/** Pociones de Mora as things in the Mochila: one bottle shape per page (shapes in ../potionKit.ts). */
import { bottle, type BottleKind } from '../potionKit';
import { defineModels, type Model, type Params } from '../types';
import { C } from './common';
import { Geo } from '../../kit/geo';

const potion = (kind: BottleKind) => (p: Params): Model => {
  const g = new Geo();
  g.merge(bottle(kind, [C(p, 0, '#5FC6E8'), C(p, 1, '#C6F1FF'), C(p, 2, '#FFFFFF')]), { rot: [0, -0.22, 0.07], s: 0.62 });
  return { hard: g, thumb: { y: 0.115 } };
};

defineModels({ potion_0: potion(0), potion_1: potion(1), potion_2: potion(2), potion_3: potion(3) });
