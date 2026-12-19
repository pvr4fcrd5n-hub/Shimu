/**
 * The page's entry (index.html): this tab says that it is now the one that plays
 * (src/app/tabOwner.ts) and only then loads the game (main.tsx). Loading takes a moment, so an
 * older tab of the game has stopped writing before the game here reads the saved game.
 * `?fresh=1` plays in memory and takes nothing over.
 */
import { claimTab, newTabId, setTab } from './tabOwner';

const params = new URLSearchParams(location.search);
if (!(params.has('fresh') && params.get('fresh') !== '0')) {
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { storage = null; }
  const owner = claimTab(storage, newTabId());
  setTab(owner);
  window.addEventListener('storage', e => owner.heard(e.key));
  const look = (): void => { owner.mine(); };
  document.addEventListener('visibilitychange', look);
  window.addEventListener('pageshow', look);
  window.addEventListener('focus', look);
}

void import('./main');
