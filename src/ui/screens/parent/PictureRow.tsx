/**
 * Opciones → "Imagen en este dispositivo": how smoothly the game moves here, in words (`world.picture()`), with the numbers for
 * whoever helps from afar. The detail itself is chosen in Ajustes; in "Auto" the game chooses it (src/engine/render/detail.ts).
 */
import type { PictureInfo } from '../../../engine/api';
import { useApp } from '../../app/context';
import { Button } from '../../kit';
import { Section } from './common';

const DETAIL: Record<PictureInfo['detail'], string> = { high: 'alto', medium: 'medio', low: 'ligero' };

export function pictureText({ fps, detail, auto, limit }: PictureInfo): { says: string; tip: string } {
  const with_ = `con detalle ${DETAIL[detail]}${auto ? '' : ' (elegido en Ajustes)'}`;
  if (!fps) return { says: 'Jueguen un momento en la isla y vuelve: aquí dirá qué tan suave se mueve.', tip: '' };
  const n = `${fps} cuadros por segundo, ${with_}.`;
  if (limit && fps < 45) return { says: `Va a ${n}`, tip: 'No sube aunque se baje el detalle. Casi siempre es el ahorro de batería: sin él se mueve más suave.' };
  if (fps >= 50) return { says: `Se mueve muy suave: ${n}`, tip: '' };
  if (fps >= 36) return { says: `Se mueve bien: ${n}`, tip: '' };
  return { says: `Va lento: ${n}`, tip: detail === 'low' ? 'Ayuda cerrar otras apps o reiniciar el dispositivo.' : auto ? 'El juego está bajando el detalle para que vaya mejor.' : 'Elige Auto en Ajustes para que el juego lo acomode.' };
}

export function PictureRow() {
  const { world, ui } = useApp(), { says, tip } = pictureText(world.picture());
  return (
    <Section title="Imagen en este dispositivo" icon="camera" tone="peach">
      <p class="s-parent__says">{says}</p>
      {tip && <p class="s-parent__muted">{tip}</p>}
      <Button variant="secondary" size="md" icon="settings" onClick={() => ui.open('settings', {})}>Elegir el detalle</Button>
    </Section>
  );
}
