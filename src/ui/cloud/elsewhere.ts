/**
 * Words and checks for the Zona de papás when a child plays on another device (a copy, docs/
 * FAMILY_CLOUD.md §2, §6): what a parent does to them is shown here at once and travels to the
 * child's device, where it really happens the next time that device connects. Not linked: never.
 */
import { isCopy } from '../../core/cloud';
import type { ProfileId, SaveFile } from '../../core/types';

/** The child plays on another device (the save is linked and they are a copy here). */
export const playsElsewhere = (save: SaveFile, pid: ProfileId): boolean => isCopy(save, pid);

/** The line every action for such a child adds. */
export const DELIVER_LATER = 'Se entrega cuando su dispositivo se conecte.';

/** "… Le llega a Luna cuando su dispositivo se conecte." */
export const reachesLater = (name: string): string => `Le llega a ${name} cuando su dispositivo se conecte.`;

/** This device is in a family (the backup page warns that restoring or erasing leaves it). */
export const isLinkedSave = (save: SaveFile): boolean => !!save.cloud;
