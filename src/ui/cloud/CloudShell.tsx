/**
 * The shell's part of the family cloud (mounted once by Root; renders nothing). When the player
 * being played here is moved to another device or deleted on another device (`cloud_moved`,
 * `cloud_removed`, docs/FAMILY_CLOUD.md §5.3/§5.4), the rules leave nobody playing: the game goes
 * back to the title screen and says so kindly ("Luna ahora juega en otro dispositivo."). Screens of
 * the Zona de papás are left alone (closing it already goes to the picker). Not linked: nothing.
 */
import { useEffect } from 'preact/hooks';
import { CLOUD_TEXT } from '../../core/cloud';
import { useApp } from '../app/context';
import { toast } from '../kit';
import { pickerScreen } from './launch';

const CALM = new Set(['title', 'creator', 'parent']);

export function CloudShell() {
  const app = useApp();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = app.game.bus.on(e => {
      if (e.type !== 'cloud_moved' && e.type !== 'cloud_removed') return;
      const text = e.type === 'cloud_moved' ? CLOUD_TEXT.moved(e.name) : CLOUD_TEXT.removed(e.name);
      // after the pull is in the store
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const save = app.game.store.get();
        if (save.activeProfile && save.profiles[save.activeProfile]) return;
        const stack = app.ui.get().stack;
        if (stack.some(s => CALM.has(s.id))) return;
        app.ui.home();
        app.ui.open(pickerScreen(app), {});
        toast({ text, icon: 'cloud', tone: 'sky', id: 'cloud-left', duration: 5000 });
      }, 0);
    });
    return () => { off(); if (timer) clearTimeout(timer); };
  }, [app]);
  return null;
}
