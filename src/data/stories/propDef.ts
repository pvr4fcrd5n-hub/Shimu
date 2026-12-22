/** How a story's thing is declared (see ./props.ts). */
export interface PropDef {
  model?: string;
  paper?: string;
  s: number;
  es: string;
  en: string;
  params?: Record<string, string | number | boolean>;
  /** Which model parameter `PropAt.color` sets (default 'c0'). */
  tint?: string;
  /** It goes on by itself from how it was on the page before (a globe turns, corn grows): no hop when its `with` changes. */
  calm?: true;
}

/** A model of the game, at the size that looks right next to a character. */
export const m = (model: string, s: number, es: string, en: string, params?: PropDef['params'], tint?: string): PropDef =>
  ({ model, s, es, en, ...(params ? { params } : {}), ...(tint ? { tint } : {}) });
/** A paper piece drawn for the book. */
export const p = (paper: string, es: string, en: string, s = 1, calm?: 'calm'): PropDef => ({ paper, s, es, en, ...(calm ? { calm: true } : {}) });

