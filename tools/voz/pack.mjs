#!/usr/bin/env node
/**
 * Makes public/voz/: everything the natural voice needs on a device (docs/VOICES.md, "The natural voice").
 *
 *   node tools/voz/pack.mjs <model folder> <voices folder>
 *
 * - <model folder>: `model.q8.gguf`, `tokenizer.json` and `config.json` of a Phonon model (one that reads
 *   Spanish and English).
 * - <voices folder>: one `<Name>.safetensors` per voice of VOICES below. To add or take out a voice, change
 *   that list and run this again.
 * - The program itself comes from the package `phonon-tts` in node_modules: two small scripts, without the
 *   parts the game never uses (threads, graphics card, downloads from a hub), and its two WebAssembly files.
 *
 * Every name carries a hash of what is inside, so a new version is a new name and a device downloads only what
 * changed. The model goes in 3 parts because the host refuses a file over 25 MiB. Old files are removed;
 * LICENSE.md is written by hand and stays, and the licences of the package's own parts are copied beside it.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const VOICES = {
  es: ['Ximena', 'Regina', 'Azucena', 'Jimena', 'Danae', 'Rebeca', 'Lalo', 'Nico', 'Leonel', 'Aldo', 'Ulises', 'Yael'],
  en: ['Zoey', 'Harper', 'Easton', 'Juniper', 'Everly', 'Hadley', 'Delia', 'Micah', 'Trevor', 'Russell', 'Miles'],
};
const PARTS = 3, LIMIT = 25 * 1024 * 1024;

const [model, voices] = process.argv.slice(2);
if (!model || !voices) { console.error('node tools/voz/pack.mjs <model folder> <voices folder>'); process.exit(2); }
const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/voz');
const pkg = dirname(createRequire(import.meta.url).resolve('phonon-tts/package.json'));

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f !== 'LICENSE.md') rmSync(join(out, f));

const files = {};
/** `key` is what the game calls it; the name on the site has the hash. */
const add = (key, ext, data) => {
  const bytes = Buffer.from(data);
  if (bytes.length > LIMIT) throw new Error(`${key} is too large for the host: ${bytes.length} bytes`);
  const name = `${key}.${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.${ext}`;
  writeFileSync(join(out, name), bytes);
  files[key] = [name, bytes.length];
};

/** One script out of the package, without what is never used here. */
const UNUSED = /[\\/](?:hub|stt|gpu[\\/]\w+|wasm-threads[\\/]phonon_tts)\.js$/;
const script = async code => {
  const bundle = await rolldown({
    input: 'entry',
    platform: 'browser',
    logLevel: 'silent', // (the parts that are left out are "missing exports")
    shimMissingExports: true,
    plugins: [{
      name: 'only-what-is-used',
      resolveId: id => (id === 'entry' ? id : null),
      load: id => (id === 'entry' ? code : UNUSED.test(id) ? 'export {};' : null),
    }],
  });
  const { output } = await bundle.generate({ format: 'esm', minify: true, codeSplitting: false });
  if (output.length !== 1) throw new Error(`one script was expected: ${output.map(o => o.fileName).join(', ')}`);
  return output[0].code;
};
add('phonon', 'js', await script(`export { PhononTTS, encodeWav } from ${JSON.stringify(join(pkg, 'index.js'))};`));
add('worker', 'js', await script(`import ${JSON.stringify(join(pkg, 'worker.js'))};`));
add('relaxed', 'wasm', readFileSync(join(pkg, 'wasm/phonon_tts_bg.wasm')));
add('simd', 'wasm', readFileSync(join(pkg, 'wasm/phonon_tts_simd_bg.wasm')));

const weights = readFileSync(join(model, 'model.q8.gguf')), size = Math.ceil(weights.length / PARTS);
for (let i = 0; i < PARTS; i++) add(`model-${i + 1}`, 'bin', weights.subarray(i * size, (i + 1) * size));
add('tokenizer', 'json', readFileSync(join(model, 'tokenizer.json')));
add('config', 'json', readFileSync(join(model, 'config.json')));

const list = Object.entries(VOICES).flatMap(([lang, names]) => names.map(name => ({ id: name.toLowerCase(), name, lang })));
for (const v of list) add(`voice-${v.id}`, 'bin', readFileSync(join(voices, `${v.name}.safetensors`)));

copyFileSync(join(pkg, 'THIRD_PARTY_LICENSES.md'), join(out, 'THIRD_PARTY_LICENSES.md'));

const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 8);
writeFileSync(join(out, 'index.json'), `${JSON.stringify({ v: 1, version, voices: list, files }, null, 1)}\n`);
console.log(`public/voz: version ${version}, ${Object.keys(files).length} files, ${(Object.values(files).reduce((a, [, n]) => a + n, 0) / 1e6).toFixed(1)} MB`);
