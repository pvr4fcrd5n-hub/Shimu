import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The oldest browser the game opens on is Safari 15.4: the iPads that stopped updating stay at iPadOS 15. The build turns
 * newer syntax into older one, but not what is inside a search pattern, nor the things a page asks the browser for.
 * One look-behind in the first file, and there is no game at all on those iPads. `node tools/play.mjs … --old` plays like that.
 */
const files = (dir: string, ext: RegExp): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name), ext) : ext.test(e.name) ? [join(dir, e.name)] : []));
const plain = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

const LATER: [RegExp, string][] = [
  [/\(\?<[=!]/, 'a look-behind in a search pattern (16.4): the file does not load'],
  [/\/[dgimsuy]*v[dgimsuy]*\.(?:test|exec)|new RegExp\([^)]*,\s*['"`][a-z]*v/, 'the v flag of a search pattern (17)'],
  [/\.(?:toSorted|toReversed|toSpliced)\(/, 'toSorted and its family (16)'],
  [/\b(?:Object|Map)\.groupBy\(/, 'groupBy (17.4)'],
  [/\bPromise\.(?:withResolvers|try)\(/, 'Promise.withResolvers (17.4)'],
  [/\bAbortSignal\.(?:timeout|any)\(/, 'AbortSignal.timeout (16) and any (17.4)'],
  [/\bArray\.fromAsync\(|\bURL\.(?:canParse|parse)\(/, 'Array.fromAsync (16.4), URL.canParse (17)'],
  [/\.(?:checkVisibility|showPopover|startViewTransition|isSubsetOf|symmetricDifference)\(/, 'checkVisibility, popovers, view transitions, sets (17)'],
  [/\bnew (?:OffscreenCanvas|CompressionStream|DecompressionStream)\(/, 'OffscreenCanvas, CompressionStream (16.4)'],
];

describe('the iPads that stopped updating', () => {
  it('nothing the game is written with came to Safari after 15.4', () => {
    const found = files('src', /\.tsx?$/).flatMap(f => { const s = plain(readFileSync(f, 'utf8')); return LATER.filter(([re]) => re.test(s)).map(([, why]) => `${f}: ${why}`); });
    expect(found).toEqual([]);
    const alone = files('src', /\.tsx?$/).filter(f => { const s = plain(readFileSync(f, 'utf8')); return /requestIdleCallback\(/.test(s) && !/typeof requestIdleCallback === 'function'/.test(s); });
    expect(alone).toEqual([]);
  });

  it('what is painted with a mix of two colours has its plain ground too', () => {
    const old = readFileSync('src/ui/styles/old.css', 'utf8');
    const missing = files('src', /\.css$/).filter(f => !f.endsWith('old.css')).flatMap(f => {
      const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      // (a glow in a ::before may go)
      return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => !m[1]!.includes('::') && /(?:^|[;\s])(?:background|background-color|background-image|fill): [^;]*color-mix\(/.test(m[2]!)).map(m => m[1]!.trim().split('\n').pop()!.trim());
    }).filter(sel => !old.includes(sel.split(',')[0]!));
    expect(missing).toEqual([]);
  });
});
