/** Creator pickers: species tiles with 3D thumbnails, colour swatches and eye styles. */
import type { AvatarSpec, SpeciesId } from '../../../core/types';
import { Icon, cx, uiSound } from '../../kit';
import { useThumb } from '../../app/context';
import { EYES, SPECIES_INFO, sameHex, speciesLook, type Swatch } from './looks';

function SpeciesTile({ id, name, look, selected, onPick }: { id: SpeciesId; name: string; look: AvatarSpec; selected: boolean; onPick: () => void }) {
  const thumb = useThumb({ kind: 'avatar', avatar: look, pose: 'bust', size: 192 });
  return (
    <button type="button" class={cx('c-species', selected && 'is-on')} aria-pressed={selected} onClick={() => { uiSound('tap'); onPick(); }}>
      <span class="c-species__pic">{thumb ? <img src={thumb} alt="" draggable={false} /> : null}</span>
      <span class="c-species__name">{name}</span>
      {selected && <span class="c-species__check" aria-hidden="true"><Icon name="check" size={18} mono /></span>}
    </button>
  );
}

export function SpeciesPicker({ look, custom, onPick }: { look: AvatarSpec; custom: boolean; onPick: (id: SpeciesId) => void }) {
  return (
    <div class="c-grid c-grid--species" role="group" aria-label="Animalitos">
      {SPECIES_INFO.map(s => (
        <SpeciesTile key={s.id} id={s.id} name={s.name} selected={look.species === s.id}
          look={custom ? { ...look, species: s.id } : speciesLook(s.id, look.eyes)} onPick={() => onPick(s.id)} />
      ))}
    </div>
  );
}

export function Swatches({ list, value, onPick, label }: { list: Swatch[]; value: string; onPick: (hex: string) => void; label: string }) {
  return (
    <div class="c-grid c-grid--swatches" role="radiogroup" aria-label={label}>
      {list.map(s => {
        const on = sameHex(s.hex, value);
        return (
          <button key={s.hex + s.name} type="button" role="radio" aria-checked={on} aria-label={s.name} title={s.name}
            class={cx('c-swatch', on && 'is-on')} style={{ '--sw': s.hex } as Record<string, string>}
            onClick={() => { uiSound('tap'); onPick(s.hex); }}>
            <span class="c-swatch__dot" />
            {on && <span class="c-swatch__check" aria-hidden="true"><Icon name="check" size={20} mono /></span>}
          </button>
        );
      })}
    </div>
  );
}

/** A tiny face showing each eye style. */
function EyesArt({ kind }: { kind: AvatarSpec['eyes'] }) {
  const eye = (x: number) => {
    switch (kind) {
      case 'oval': return <ellipse cx={x} cy="30" rx="4.2" ry="6.4" class="c-eyes__ink" />;
      case 'sparkle': return (
        <g>
          <circle cx={x} cy="30" r="6" class="c-eyes__ink" />
          <circle cx={x + 2} cy="27.6" r="2.2" class="c-eyes__shine" />
          <circle cx={x - 2.2} cy="32.6" r="1.1" class="c-eyes__shine" />
        </g>
      );
      case 'sleepy': return <path d={`M${x - 5.5} 29 Q${x} 34 ${x + 5.5} 29`} class="c-eyes__line" />;
      default: return <circle cx={x} cy="30" r="3.6" class="c-eyes__ink" />;
    }
  };
  return (
    <svg viewBox="0 0 60 56" width="60" height="56" aria-hidden="true">
      <ellipse cx="30" cy="30" rx="26" ry="22" class="c-eyes__face" />
      {eye(20)}
      {eye(40)}
      <ellipse cx="13" cy="39" rx="4" ry="2.4" class="c-eyes__cheek" />
      <ellipse cx="47" cy="39" rx="4" ry="2.4" class="c-eyes__cheek" />
      <path d="M26 41 Q30 44.5 34 41" class="c-eyes__line c-eyes__line--thin" />
    </svg>
  );
}

export function EyesPicker({ value, onPick }: { value: AvatarSpec['eyes']; onPick: (e: AvatarSpec['eyes']) => void }) {
  return (
    <div class="c-grid c-grid--eyes" role="radiogroup" aria-label="Ojitos">
      {EYES.map(e => {
        const on = e.id === value;
        return (
          <button key={e.id} type="button" role="radio" aria-checked={on} class={cx('c-eyes', on && 'is-on')} onClick={() => { uiSound('tap'); onPick(e.id); }}>
            <EyesArt kind={e.id} />
            <span class="c-eyes__name">{e.name}</span>
          </button>
        );
      })}
    </div>
  );
}
