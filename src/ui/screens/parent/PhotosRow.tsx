/**
 * Zona de papás → Jugadores: "Fotos (12)" on a child's card. Its sheet shows the photos of the Modo foto kept on this
 * device, and "Guardar en este aparato" hands one to the device (its own share sheet, or a download): the only door
 * through which a picture leaves the game, and it is behind the PIN. Without photos there is no row.
 */
import { useEffect, useState } from 'preact/hooks';
import { useApp, usePhotos, type PhotoInfo } from '../../app/context';
import { Button, Sheet, uiSound } from '../../kit';
import { Pic, dateOf, islandOf, titleOf, usePicture, whoOf } from '../album/prints';
import { notify } from './common';

/** "shimu-foto-2026-12-23.jpg": the day, and nobody's name. */
function fileName(p: PhotoInfo): string {
  const d = new Date(p.at), two = (n: number): string => String(n).padStart(2, '0');
  return `shimu-foto-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.jpg`;
}

export function PhotosRow({ pid, name }: { pid: string; name: string }) {
  const list = usePhotos(pid);
  const [open, setOpen] = useState(false), [pick, setPick] = useState<string | null>(null);
  const p = list.find(x => x.id === pick) ?? null;
  if (!list.length) return null;
  return (
    <>
      <Button variant="ghost" size="sm" icon="camera" class="pf-row" onClick={() => { setPick(null); setOpen(true); }}>Fotos ({list.length})</Button>
      <Sheet open={open} onClose={() => (p ? setPick(null) : setOpen(false))} title={p ? 'Guardar una foto' : `Fotos de ${name}`} icon="camera" iconTone="sky" size="lg" footer={p ? <Save key={p.id} p={p} onBack={() => setPick(null)} /> : undefined}>
        {p ? <One p={p} /> : (
          <>
            <p class="pf-parent__lead">Están solo en este aparato: no van en el respaldo ni en la nube. Toca una para guardarla fuera del juego.</p>
            <div class="pf-parent__grid">{list.map(x => <Small key={x.id} p={x} onPick={() => { uiSound('tap'); setPick(x.id); }} />)}</div>
          </>
        )}
      </Sheet>
    </>
  );
}

function Small({ p, onPick }: { p: PhotoInfo; onPick: () => void }) {
  const app = useApp(), day = dateOf(p, app.game.clock.now());
  return (
    <button type="button" class="pf-parent__one" onClick={onPick} aria-label={`${titleOf(app, p)}, ${day}`}>
      <span class="pf-paper"><Pic id={p.id} /><span class="pf-parent__day">{day}</span></span>
    </button>
  );
}

function One({ p }: { p: PhotoInfo }) {
  const app = useApp(), url = usePicture(p.id, 'full');
  return (
    <div class="pf-parent__big">
      <span class="pf-paper"><span class="pf-pic">{url && <img src={url} alt="" class="is-in" />}</span></span>
      <p><b>{[...new Set([titleOf(app, p), islandOf(app, p)])].filter(Boolean).join(', ')}</b><br />{dateOf(p, app.game.clock.now())}{p.who.length > 0 && <><br />{whoOf(p)}</>}</p>
    </div>
  );
}

/** The file is made as soon as the photo is chosen: Safari only opens its share sheet straight from the tap. */
function Save({ p, onBack }: { p: PhotoInfo; onBack: () => void }) {
  const url = usePicture(p.id, 'full');
  const [file, setFile] = useState<File | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!url) return;
    let on = true;
    void fetch(url).then(r => r.blob()).then(b => { if (on) setFile(new File([b], fileName(p), { type: 'image/jpeg' })); }).catch(() => { /* the button keeps waiting: the photo is still in the Álbum */ });
    return () => { on = false; };
  }, [url]);
  const save = async (): Promise<void> => {
    if (!file || !url) return;
    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      setBusy(true);
      try { await navigator.share({ files: [file] }); setBusy(false); return; } catch (e) {
        setBusy(false);
        if ((e as { name?: string }).name === 'AbortError') return; // they closed it
      }
    }
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.append(a); a.click(); a.remove();
    notify({ text: 'La foto está en tus descargas', icon: 'check', tone: 'leaf' });
  };
  return (
    <div class="pf-parent__foot">
      <Button variant="ghost" icon="back" onClick={onBack}>Ver todas</Button>
      {url === null ? <span>Esta foto ya no está.</span> : <Button variant="primary" icon="save" disabled={!file} busy={busy} onClick={() => { void save(); }}>Guardar en este aparato</Button>}
    </div>
  );
}
