/**
 * The picture of a sum in columns when the child answers in it: the number pad (the answer widget)
 * writes one digit per box, from the units to the left, and a tap on a box chooses it.
 * After a wrong answer it shows the whole work, with the little carried or borrowed numbers.
 */
import { uiSound } from '../../../kit';
import { useColumnEntry } from '../columnEntry';
import { ColumnVisual, columnWork } from './Column';
import { useRoomy } from './index';

export function ColumnEntryPicture({ entryKey, op, a, b, locked, result }: {
  entryKey: string; op: 'add' | 'sub'; a: number; b: number; locked: boolean; result: { ok: boolean } | null;
}) {
  const entry = useColumnEntry(entryKey, columnWork(op, a, b).cols);
  const px = Math.round(220 * (useRoomy() ? 1.3 : 1));
  if (!entry) return null;
  return (
    <span class="s-lv s-lv--lg s-lv--column">
      {result && !result.ok
        ? <ColumnVisual op={op} a={a} b={b} px={px} solved />
        : (
          <ColumnVisual op={op} a={a} b={b} px={px} entry={{
            cells: entry.cells,
            cursor: locked ? null : entry.cursor,
            onPick: i => { uiSound('tap'); entry.pick(i); },
            right: !!result?.ok,
          }} />
        )}
    </span>
  );
}
