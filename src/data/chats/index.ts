/**
 * Pláticas en inglés (docs/GAME_DESIGN.md "Pláticas en inglés"): short chats with the friends of the islands. Three levels, in the
 * order of the lessons they practise: the base, the first book, the second. Data only; how it is written: docs/CHATS.md.
 */
import type { ChatCatalog, ChatDef } from '../schema';
import { BASE_CHATS } from './base';
import { BOOK1_CHATS } from './libro1';
import { BOOK2_CHATS } from './libro2';

export const CHATS: ChatCatalog = {
  list: [...BASE_CHATS, ...BOOK1_CHATS, ...BOOK2_CHATS],
  // with every page full it is time to fly: 13 friends, three stamps each
  prizes: { 5: 'o_pass_tag', 13: 'o_pass_hat', 26: 'o_pass_case', 39: 'o_ride_suitcase' },
};
const BY_ID: Readonly<Record<string, ChatDef>> = Object.fromEntries(CHATS.list.map(c => [c.id, c]));
export const chatDef = (id: string): ChatDef | undefined => BY_ID[id];
