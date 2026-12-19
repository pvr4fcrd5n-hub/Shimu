/**
 * Respaldo: the save status when it is worrying (`memory`, `recovered`), the backup code
 * (`exportCode`) with a copy button, restoring from a code (`importCode`, confirm first) and
 * erasing everything (`resetGame`, two confirmations).
 */
import { useRef, useState } from 'preact/hooks';
import { useApp, useSave } from '../../app/context';
import { Button, ConfirmDialog, Icon, confetti, formatNumber, uiSound } from '../../kit';
import { Note, Section, TextArea, notify } from './common';
import { isLinkedSave } from '../../cloud/elsewhere';
import { pickerScreen } from '../../cloud/launch';

async function copyText(text: string, el: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall back below */ }
  try {
    if (!el) return false;
    el.focus();
    el.select();
    return document.execCommand('copy');
  } catch { return false; }
}

export function BackupPage({ status }: { status: string }) {
  const app = useApp();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [paste, setPaste] = useState('');
  const [importError, setImportError] = useState('');
  const [askImport, setAskImport] = useState(false);
  const [askReset, setAskReset] = useState<0 | 1 | 2>(0);
  const codeBox = useRef<HTMLDivElement>(null);
  // family cloud: restoring or erasing gives an unlinked save (docs/FAMILY_CLOUD.md §3)
  const linked = useSave(save => isLinkedSave(save));
  const LEAVES = ' Este dispositivo sale de la nube de familia; los demás dispositivos no cambian.';

  const show = (): void => { setCode(app.actions.exportCode()); setCopied(false); };
  const copy = async (): Promise<void> => {
    if (!code) return;
    const ok = await copyText(code, codeBox.current?.querySelector('textarea') ?? null);
    if (ok) {
      setCopied(true);
      uiSound('success');
      notify({ text: 'Código copiado. Pégalo en tus notas o mándatelo por correo.', icon: 'check', tone: 'leaf' });
    } else {
      uiSound('error');
      notify({ text: 'No se pudo copiar. Mantén presionado el código para copiarlo.', icon: 'info', tone: 'honey' });
    }
  };

  const restore = (): void => {
    setAskImport(false);
    const r = app.actions.importCode(paste);
    if (!r.ok) {
      uiSound('error');
      setImportError('Ese código no funciona. Revisa que esté completo, desde «SHIMU» hasta el final.');
      return;
    }
    confetti({ count: 80 });
    notify({ text: '¡Listo! Se recuperó el respaldo.', icon: 'check', tone: 'leaf' });
    const save = app.game.store.get();
    app.ui.home();
    if (!save.activeProfile) app.ui.open(pickerScreen(app), {});
  };

  const reset = (): void => {
    setAskReset(0);
    if (app.ok(app.actions.resetGame()) === null) return;
    notify({ text: 'Se borró todo. ¡A empezar de nuevo!', icon: 'refresh', tone: 'sky' });
    app.ui.home();
    app.ui.open(pickerScreen(app), {});
  };

  return (
    <div class="s-parent__stack">
      {status === 'memory' && (
        <Note icon="info" tone="coral">
          <b>Este aparato no está guardando el progreso.</b> El navegador no deja guardar (quizá está en modo privado). Copia un código de respaldo antes de cerrar el juego.
        </Note>
      )}
      {status === 'recovered' && (
        <Note icon="info" tone="honey">
          <b>Recuperamos la copia de seguridad.</b> Al abrir, el guardado principal estaba dañado y usamos la copia. Revisa que todo esté bien y guarda un respaldo nuevo.
        </Note>
      )}

      <Section title="Guardar un respaldo" icon="save" tone="leaf">
        <p class="s-parent__muted">{linked
          ? 'Con la nube de familia, cada dispositivo sube el avance de quien juega ahí. Este código guarda lo que hay en este aparato, por si algo pasa.'
          : 'Todo el progreso vive en este aparato. Con este código puedes pasarlo a otro aparato o recuperarlo si algo pasa.'}</p>
        {code === null ? (
          <Button variant="good" size="md" icon="eye" onClick={show}>Mostrar código</Button>
        ) : (
          <>
            <div ref={codeBox}><TextArea
              label="Código de respaldo"
              value={code}
              readOnly
              mono
              rows={5}
              hint={`${formatNumber(code.length)} letras · guárdalo completo`}
              onFocus={el => el.select()}
            /></div>
            <div class="s-parent__quick">
              <Button variant={copied ? 'good' : 'primary'} size="md" icon={copied ? 'check' : 'note'} onClick={() => { void copy(); }}>{copied ? '¡Copiado!' : 'Copiar código'}</Button>
              <Button variant="secondary" size="md" icon="refresh" onClick={show}>Actualizar</Button>
            </div>
          </>
        )}
      </Section>

      <Section title="Recuperar un respaldo" icon="refresh" tone="sky">
        <p class="s-parent__muted">Pega aquí un código guardado. Reemplaza todo lo que hay ahora en este aparato.</p>
        <TextArea
          label="Pega el código"
          value={paste}
          onInput={v => { setPaste(v); setImportError(''); }}
          placeholder="SHIMU…"
          mono
          rows={3}
          hint={importError || undefined}
          class={importError ? 'is-error' : undefined}
        />
        <Button variant="secondary" size="md" icon="refresh" disabled={!paste.trim()} onClick={() => setAskImport(true)}>Recuperar</Button>
      </Section>

      <Section title="Borrar todo" icon="trash" tone="coral" class="s-parent__danger-zone">
        <p class="s-parent__muted">Borra jugadores, tareas, premios y el PIN. El juego queda como nuevo.</p>
        <Button variant="warn" size="md" icon="trash" onClick={() => setAskReset(1)}>Borrar todo</Button>
      </Section>

      <ConfirmDialog
        open={askImport}
        title="¿Recuperar este respaldo?"
        message={`Lo que hay ahora en este aparato se reemplaza por el respaldo.${linked ? LEAVES : ''}`}
        icon="refresh"
        iconTone="sky"
        confirmLabel="Sí, recuperar"
        confirmIcon="refresh"
        onConfirm={restore}
        onCancel={() => setAskImport(false)}
      />
      <ConfirmDialog
        open={askReset === 1}
        title="¿Borrar todo?"
        message={`Se borran los jugadores con todo su progreso, las tareas, los premios y el PIN.${linked ? LEAVES : ''}`}
        icon="trash"
        iconTone="coral"
        confirmLabel="Sí, seguir"
        confirmVariant="warn"
        onConfirm={() => setAskReset(2)}
        onCancel={() => setAskReset(0)}
      />
      <ConfirmDialog
        open={askReset === 2}
        title="¿Seguro? No se puede deshacer"
        message={<><Icon name="info" size={20} /> Si no tienes un código de respaldo, todo se pierde para siempre.</>}
        icon="trash"
        iconTone="coral"
        confirmLabel="Sí, borrar"
        confirmVariant="warn"
        confirmIcon="trash"
        onConfirm={reset}
        onCancel={() => setAskReset(0)}
      />
    </div>
  );
}
