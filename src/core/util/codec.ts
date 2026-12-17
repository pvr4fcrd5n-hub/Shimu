/**
 * Compact text encoding for backup codes: UTF-8 → LZW → variable-width bit stream → base64url.
 * Pure TypeScript (no DOM APIs), never throws on decode (returns null).
 */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX: Record<string, number> = Object.fromEntries([...B64].map((c, i) => [c, i]));

export function utf8Encode(s: string): number[] {
  const out: number[] = [];
  for (const ch of s) {
    let cp = ch.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) cp = 0xfffd; // lone surrogate
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return out;
}

export function utf8Decode(bytes: readonly number[]): string | null {
  let s = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    let cp: number, n: number;
    if (b < 0x80) { cp = b; n = 0; }
    else if ((b & 0xe0) === 0xc0) { cp = b & 31; n = 1; }
    else if ((b & 0xf0) === 0xe0) { cp = b & 15; n = 2; }
    else if ((b & 0xf8) === 0xf0) { cp = b & 7; n = 3; }
    else return null;
    for (let k = 1; k <= n; k++) {
      const c = bytes[i + k];
      if (c === undefined || (c & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (c & 63);
    }
    if (cp > 0x10ffff) return null;
    s += String.fromCodePoint(cp);
    i += n + 1;
  }
  return s;
}

/** LZW over bytes. Codes 0–255 are literals; the dictionary grows without limit. */
export function lzwCompress(bytes: readonly number[]): number[] {
  if (!bytes.length) return [];
  const dict = new Map<string, number>();
  let next = 256;
  const out: number[] = [];
  let w = String(bytes[0]);
  let wCode = bytes[0];
  for (let i = 1; i < bytes.length; i++) {
    const c = bytes[i];
    const wc = `${w},${c}`;
    const code = dict.get(wc);
    if (code !== undefined) { w = wc; wCode = code; continue; }
    out.push(wCode);
    dict.set(wc, next++);
    w = String(c);
    wCode = c;
  }
  out.push(wCode);
  return out;
}

export function lzwDecompress(codes: readonly number[]): number[] | null {
  if (!codes.length) return [];
  const dict: number[][] = [];
  for (let i = 0; i < 256; i++) dict.push([i]);
  if (codes[0] > 255) return null;
  let w = dict[codes[0]];
  const out: number[] = [...w];
  for (let i = 1; i < codes.length; i++) {
    const k = codes[i];
    let entry: number[];
    if (k < dict.length) entry = dict[k];
    else if (k === dict.length) entry = [...w, w[0]];
    else return null;
    for (const b of entry) out.push(b);
    dict.push([...w, entry[0]]);
    w = entry;
  }
  return out;
}

/** Unsigned LEB128-style varints, 6 bits per base64 char (5 data bits + continuation bit). */
export function encodeVarints(nums: readonly number[]): string {
  let s = '';
  for (let n of nums) {
    do {
      let chunk = n & 31;
      n = Math.floor(n / 32);
      if (n > 0) chunk |= 32;
      s += B64[chunk];
    } while (n > 0);
  }
  return s;
}

export function decodeVarints(s: string): number[] | null {
  const out: number[] = [];
  let n = 0, mul = 1, open = false;
  for (const ch of s) {
    const v = B64_INDEX[ch];
    if (v === undefined) return null;
    n += (v & 31) * mul;
    if (v & 32) { mul *= 32; open = true; if (mul > 2 ** 40) return null; }
    else { out.push(n); n = 0; mul = 1; open = false; }
  }
  return open ? null : out;
}

const bitLen = (n: number): number => (n <= 1 ? 1 : 32 - Math.clz32(n));

/**
 * LZW codes as a bit stream: code k (0-based) is written with exactly the bits the dictionary size
 * at that point needs (255 + k), so encoder and decoder agree without markers. A varint header
 * holds the code count.
 */
export function packCodes(codes: readonly number[]): string {
  let out = encodeVarints([codes.length]);
  let acc = 0, nbits = 0;
  for (let k = 0; k < codes.length; k++) {
    const c = codes[k];
    const w = bitLen(255 + k);
    for (let b = 0; b < w; b++) {
      acc |= ((c >>> b) & 1) << nbits;
      if (++nbits === 6) { out += B64[acc]; acc = 0; nbits = 0; }
    }
  }
  if (nbits) out += B64[acc];
  return out;
}

export function unpackCodes(s: string): number[] | null {
  // header: one varint
  let i = 0, count = 0, mul = 1;
  for (;; i++) {
    if (i >= s.length) return null;
    const v = B64_INDEX[s[i]];
    if (v === undefined) return null;
    count += (v & 31) * mul;
    if (!(v & 32)) { i++; break; }
    mul *= 32;
    if (mul > 2 ** 35) return null;
  }
  if (count > s.length * 6) return null;
  const codes: number[] = [];
  let acc = 0, nbits = 0;
  for (let k = 0; k < count; k++) {
    const w = bitLen(255 + k);
    let c = 0;
    for (let b = 0; b < w; b++) {
      if (nbits === 0) {
        if (i >= s.length) return null;
        const v = B64_INDEX[s[i++]];
        if (v === undefined) return null;
        acc = v; nbits = 6;
      }
      c |= (acc & 1) << b;
      acc >>>= 1; nbits--;
    }
    codes.push(c >>> 0);
  }
  return i === s.length ? codes : null;
}

export function packText(text: string): string {
  return packCodes(lzwCompress(utf8Encode(text)));
}

export function unpackText(packed: string): string | null {
  const codes = unpackCodes(packed);
  if (!codes) return null;
  const bytes = lzwDecompress(codes);
  return bytes ? utf8Decode(bytes) : null;
}
