/**
 * The drawings of Juegos de pensar (all SVG, coloured from the --tk-* variables in Games.css):
 *   TokenArt  a piece of a "¿Qué sigue?" row: a chunky coloured shape or a number tile
 *   LampArt   one of Lumi's paper lanterns (Games.css lights it: [data-on="1"])
 *   CardBack  the back of a Parejas card
 *   GameArt   the picture of each game on its card in the hub
 */
import type { JSX } from 'preact';
import type { GameId, ShapeId, Token, TokenColor } from '../../../core/games';
import { cx } from '../../kit';

/** Shape outlines in a 100 × 100 box (the stroke rounds their corners, so they stay 8 inside it). */
export const SHAPE_PATHS: Record<ShapeId, string> = {
  circle: 'M50 14a34 34 0 1 0 0 68a34 34 0 1 0 0-68z',
  square: 'M24 16h52a8 8 0 0 1 8 8v48a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V24a8 8 0 0 1 8-8z',
  triangle: 'M50 18L84 78H16z',
  star: 'M50 13L59.7 36.7L85.2 38.6L65.7 55.1L71.8 79.9L50 66.5L28.3 79.9L34.3 55.1L14.8 38.6L40.3 36.7z',
  heart: 'M50 82C22 62 14 46 14 34a18 18 0 0 1 36-6a18 18 0 0 1 36 6c0 12-8 28-36 48z',
  moon: 'M62 14a36 36 0 1 0 22 58a30 30 0 0 1-22-58z',
  drop: 'M50 12C64 34 76 46 76 60a26 26 0 0 1-52 0c0-14 12-26 26-48z',
  leaf: 'M18 82C16 44 40 16 84 16C84 60 56 84 18 82z',
};

/** Where the little shine sits so that it stays inside each shape. */
const SHINE: Record<ShapeId, [number, number]> = {
  circle: [37, 31], square: [32, 28], triangle: [45, 42], star: [45, 38],
  heart: [31, 31], moon: [40, 34], drop: [42, 48], leaf: [52, 32],
};

/** Shape as plain SVG children (no <svg>): for use inside other drawings. */
function ShapeBody({ shape, shine = true }: { shape: ShapeId; shine?: boolean }): JSX.Element {
  const d = SHAPE_PATHS[shape];
  const [sx, sy] = SHINE[shape];
  return (
    <>
      <path class="tk__lip" d={d} transform="translate(0 7)" />
      <path class="tk__face" d={d} />
      {shape === 'leaf' && <path class="tk__vein" d="M27 73C42 60 58 44 72 28" />}
      {shine && <ellipse class="tk__shine" cx={sx} cy={sy} rx="9" ry="5.5" transform={`rotate(-28 ${sx} ${sy})`} />}
    </>
  );
}

export interface TokenArtProps { token: Token; class?: string }

/** A piece of a pattern row. Fills its box; the three sizes of a shape are drawn inside the same box. */
export function TokenArt({ token, class: cls }: TokenArtProps): JSX.Element {
  if (token.kind === 'num') {
    const text = String(token.n);
    return <span class={cx('tk-num', cls)} data-len={text.length}>{text}</span>;
  }
  return (
    <svg class={cx('tk', `tk--${token.color}`, cls)} data-size={token.size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g class="tk__g"><ShapeBody shape={token.shape} /></g>
    </svg>
  );
}

/** What a token is called, for screen readers ("estrella amarilla grande", "15"). */
export function tokenName(t: Token): string {
  if (t.kind === 'num') return String(t.n);
  const shape = { circle: 'círculo', square: 'cuadrado', triangle: 'triángulo', star: 'estrella', heart: 'corazón', moon: 'luna', drop: 'gota', leaf: 'hoja' }[t.shape];
  const fem = t.shape === 'star' || t.shape === 'moon' || t.shape === 'drop' || t.shape === 'leaf';
  const color = {
    berry: 'rosa', honey: fem ? 'amarilla' : 'amarillo', leaf: 'verde', teal: 'azul', violet: fem ? 'morada' : 'morado', coral: fem ? 'roja' : 'rojo',
  }[t.color];
  const size = t.size === 1 ? (fem ? ' pequeña' : ' pequeño') : t.size === 3 ? ' grande' : '';
  return `${shape} ${color}${size}`;
}

/** The six lanterns, in order: colour and the sign painted on each (so colour is never the only clue). */
export const LAMPS: readonly { color: TokenColor; sign: ShapeId; name: string }[] = [
  { color: 'berry', sign: 'heart', name: 'Linterna rosa del corazón' },
  { color: 'honey', sign: 'star', name: 'Linterna amarilla de la estrella' },
  { color: 'teal', sign: 'drop', name: 'Linterna azul de la gota' },
  { color: 'leaf', sign: 'leaf', name: 'Linterna verde de la hoja' },
  { color: 'violet', sign: 'moon', name: 'Linterna morada de la luna' },
  { color: 'coral', sign: 'circle', name: 'Linterna roja del sol' },
];

export interface LampArtProps { index: number; x?: number; y?: number; width?: number; height?: number; class?: string }

/** One paper lantern hanging from its cord (100 × 132). `index` picks colour and sign from LAMPS. */
export function LampArt({ index, class: cls, ...box }: LampArtProps): JSX.Element {
  const lamp = LAMPS[((index % LAMPS.length) + LAMPS.length) % LAMPS.length];
  return (
    <svg class={cx('lamp', `tk--${lamp.color}`, cls)} viewBox="0 0 100 132" aria-hidden="true" focusable="false" {...box}>
      <path class="lamp__cord" d="M50 0v16" />
      <ellipse class="lamp__halo" cx="50" cy="70" rx="50" ry="56" />
      <ellipse class="lamp__body" cx="50" cy="70" rx="39" ry="45" />
      <ellipse class="lamp__glow" cx="50" cy="70" rx="39" ry="45" />
      <ellipse class="lamp__shade" cx="50" cy="70" rx="39" ry="45" />
      <ellipse class="lamp__core" cx="50" cy="68" rx="21" ry="27" />
      <path class="lamp__rib" d="M50 25C30 42 30 98 50 115M50 25C70 42 70 98 50 115M50 25C7 44 7 96 50 115M50 25C93 44 93 96 50 115" />
      <g class="lamp__sign" transform="translate(50 70) scale(0.36) translate(-50 -48)"><path d={SHAPE_PATHS[lamp.sign]} /></g>
      <rect class="lamp__cap" x="35" y="14" width="30" height="12" rx="5" />
      <rect class="lamp__cap" x="37" y="113" width="26" height="10" rx="5" />
      <path class="lamp__tassel" d="M50 123v6" />
    </svg>
  );
}

/** The back of a Parejas card: a lemon star on violet paper (the card itself is styled in Games.css). */
export function CardBack(): JSX.Element {
  return (
    <svg class="cardback" viewBox="0 0 80 100" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
      <circle class="cardback__ring" cx="40" cy="50" r="25" />
      <g transform="translate(40 50) scale(0.34) translate(-50 -48)" class="tk--honey"><ShapeBody shape="star" /></g>
      <circle class="cardback__dot" cx="12" cy="13" r="3" /><circle class="cardback__dot" cx="68" cy="13" r="3" />
      <circle class="cardback__dot" cx="12" cy="87" r="3" /><circle class="cardback__dot" cx="68" cy="87" r="3" />
    </svg>
  );
}

/** The picture of a game on its hub card (160 × 110). */
export function GameArt({ game }: { game: GameId }): JSX.Element {
  if (game === 'parejas') {
    return (
      <svg class="gameart" viewBox="0 0 160 110" aria-hidden="true" focusable="false">
        <g transform="rotate(-11 56 58)">
          <rect class="gameart__lip" x="26" y="21" width="58" height="76" rx="13" />
          <rect class="gameart__back" x="26" y="15" width="58" height="76" rx="13" />
          <circle class="gameart__ring" cx="55" cy="53" r="18" />
          <g transform="translate(55 53) scale(0.26) translate(-50 -48)" class="tk--honey"><ShapeBody shape="star" /></g>
        </g>
        <g transform="rotate(9 106 56)">
          <rect class="gameart__lip" x="76" y="19" width="58" height="76" rx="13" />
          <rect class="gameart__front" x="76" y="13" width="58" height="76" rx="13" />
          <g transform="translate(105 51) scale(0.4) translate(-50 -48)" class="tk--berry"><ShapeBody shape="heart" /></g>
        </g>
        <path class="gameart__spark" d="M139 12l2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6z" />
        <path class="gameart__spark" d="M20 78l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z" />
      </svg>
    );
  }
  if (game === 'luces') {
    return (
      <svg class="gameart gameart--night" viewBox="0 0 160 110" aria-hidden="true" focusable="false">
        <rect class="gameart__sky" x="4" y="4" width="152" height="102" rx="20" />
        <circle class="gameart__star" cx="24" cy="86" r="1.8" /><circle class="gameart__star" cx="140" cy="80" r="1.6" />
        <circle class="gameart__star" cx="80" cy="96" r="1.5" /><circle class="gameart__star" cx="118" cy="94" r="1.2" /><circle class="gameart__star" cx="46" cy="94" r="1.2" />
        <path class="gameart__string" d="M4 16C50 30 110 30 156 16" />
        <LampArt index={0} x={18} y={20} width={38} height={50} />
        <LampArt index={1} x={59} y={25} width={42} height={56} class="is-lit" />
        <LampArt index={2} x={104} y={20} width={38} height={50} />
      </svg>
    );
  }
  return (
    <svg class="gameart" viewBox="0 0 160 110" aria-hidden="true" focusable="false">
      <rect class="gameart__lip" x="8" y="33" width="144" height="56" rx="18" />
      <rect class="gameart__strip" x="8" y="27" width="144" height="56" rx="18" />
      <g transform="translate(29 55) scale(0.3) translate(-50 -48)" class="tk--teal"><ShapeBody shape="circle" /></g>
      <g transform="translate(63 55) scale(0.3) translate(-50 -48)" class="tk--honey"><ShapeBody shape="star" /></g>
      <g transform="translate(97 55) scale(0.3) translate(-50 -48)" class="tk--teal"><ShapeBody shape="circle" /></g>
      <rect class="gameart__hole" x="116" y="40" width="30" height="30" rx="9" />
      <text class="gameart__q" x="131" y="62" text-anchor="middle">?</text>
    </svg>
  );
}
