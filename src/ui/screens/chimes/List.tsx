/** The songs of Cristales que cantan: one row each; the one that is touched opens and shows how to play it. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ChimesInfo } from '../../../core/chimes';
import { songById } from '../../../data/songs';
import { useApp } from '../../app/context';
import { Button, Icon, IconButton, Segmented, cx, prefersReducedMotion } from '../../kit';
import { Stars } from '../cuarzo/parts';
import { Flag } from './bits';

interface Props {
  innerRef: { current: HTMLDivElement | null };
  info: ChimesInfo;
  /** The first open one without stars, the one that just opened, the one that is sounding, and the last one played. */
  next: string | null; fresh: string | null; heard: string | null; last: string | null;
  onListen(id: string): void; onPlay(id: string, also: boolean): void; onBack(): void;
}

export function SongList({ innerRef, info, next, fresh, heard, last, onListen, onPlay, onBack }: Props) {
  const { audio } = useApp();
  const [open, setOpen] = useState<string>(fresh ?? next ?? last ?? info.songs[0]!.id);
  const [also, setAlso] = useState<Record<string, boolean>>({});
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { list.current?.querySelector<HTMLElement>('.is-open')?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); }, [open]);
  const lockedAt = info.songs.findIndex(s => !s.open);
  return (
    <div class="cz-card s-chimes__list" ref={innerRef}>
      <header><IconButton icon="back" label="Volver" sound={false} onClick={onBack} /><h1>Canciones</h1>
        {info.nextBox && <p aria-label={`Un regalo al llegar a ${info.nextBox} canciones`}>{info.done} de {info.nextBox}<Icon name="gift" size={26} /></p>}
      </header>
      <ul ref={list}>
        {info.songs.map((s, i) => {
          const d = songById(s.id)!, on = open === s.id && s.open;
          if (!s.open) return <li key={s.id} class="is-locked"><span class="s-chimes__name"><Icon name="lock" size={26} /><span><b>{d.es}</b>{i === lockedAt && <small>Termina otra canción y se abre</small>}</span></span></li>;
          return (
            <li key={s.id} class={cx(on && 'is-open', fresh === s.id && 'is-fresh')} data-song={s.id}>
              <button type="button" class="s-chimes__name" aria-expanded={on} onClick={() => { if (!on) audio.sfx('tap'); setOpen(s.id); }}>
                <Flag lang={also[s.id] ? d.also!.lang : d.lang} />
                <span><b>{d.es}</b><small lang="en">{d.en}</small></span>
                <Stars n={s.stars} size={20} />
              </button>
              <IconButton class="s-chimes__hear" icon={heard === s.id ? 'pause' : 'speaker'} tone={heard === s.id ? 'honey' : 'paper'} label={heard === s.id ? 'Parar' : `Escuchar ${d.es}`} sound={false} onClick={() => onListen(s.id)} />
              {on && (
                <div class="s-chimes__go">
                  {d.also && <Segmented<'a' | 'b'> size="md" label="Letra" value={also[s.id] ? 'b' : 'a'} onChange={v => setAlso(a => ({ ...a, [s.id]: v === 'b' }))} options={[d.lang!, d.also.lang].map((lang, k) => ({ value: k ? 'b' : 'a', label: lang === 'es' ? 'Español' : 'English' }))} />}
                  <Button size="lg" icon="star" onClick={() => onPlay(s.id, !!also[s.id])}>¡A tocar!</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
