/* Tiny sound hook. Kit components call uiSound(name); nothing plays until the app
   registers a handler (e.g. the WebAudio synth) with setUiSoundHandler(fn). */
export type UiSoundName = 'tap' | 'open' | 'close' | 'toggle' | 'error' | 'success';
export type UiSoundHandler = (name: UiSoundName) => void;

let handler: UiSoundHandler | null = null;

/** Register (or clear with null) the function that plays UI sounds. */
export function setUiSoundHandler(fn: UiSoundHandler | null): void {
  handler = fn;
}

/** Play a UI sound. Never throws; a no-op until a handler is registered. */
export function uiSound(name: UiSoundName): void {
  if (!handler) return;
  try {
    handler(name);
  } catch {
    /* sound must never break the UI */
  }
}
