#!/usr/bin/env node
/**
 * Validate the study content: public/content/index.json and every pack it lists, or one pack file.
 *
 *   node tools/validate-content.mjs                    # the index and all its packs
 *   node tools/validate-content.mjs --pack <file>      # one pack file (e.g. a new one not listed yet)
 *   node tools/validate-content.mjs --quiet            # errors and the summary only (no warnings, no ✓ lines)
 *
 * Exit code 1 when there is any error, 2 for a usage problem or a Node that is too old.
 * Warnings are advice and never fail.
 *
 * How it runs without installing anything: it imports the real validator,
 * src/core/learning/validate.ts (and the names of src/data/lessonNames.ts), with Node's built-in TypeScript type stripping (Node >= 22.18,
 * on by default). The engine's sources use extensionless relative imports (`./config`), which Node
 * does not resolve on its own, so a tiny synchronous resolve hook (module.registerHooks) adds ".ts".
 * Keep the validator and everything it imports free of path aliases and of non-erasable syntax
 * (enums, namespaces, parameter properties), and use `import type` for type-only imports.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import module from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'public', 'content');

// Node prints an ExperimentalWarning for type stripping; it is noise here.
process.removeAllListeners('warning');
process.on('warning', w => { if (w.name !== 'ExperimentalWarning') console.warn(String(w)); });

if (typeof module.registerHooks !== 'function' || !process.features?.typescript) {
  console.error('validate-content: needs Node 22.18 or newer (built-in TypeScript type stripping and module.registerHooks).');
  process.exit(2);
}

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:') &&
        context.parentURL.endsWith('.ts') && !/\.[cm]?[jt]s$|\.json$/.test(specifier)) {
      const base = new URL(specifier, context.parentURL);
      for (const candidate of [`${base.href}.ts`, `${base.href}/index.ts`]) {
        if (existsSync(fileURLToPath(candidate))) return nextResolve(candidate, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { validatePack, validateIndex } = await import(pathToFileURL(join(ROOT, 'src/core/learning/validate.ts')).href);
// what the 3D pictures may name: the things, people, places and acts of the game
const { PACK_NAMES } = await import(pathToFileURL(join(ROOT, 'src/data/lessonNames.ts')).href);

const args = process.argv.slice(2);
const KNOWN = new Set(['--quiet', '--pack']);
const quiet = args.includes('--quiet');
const packArg = args.indexOf('--pack');
const usage = () => {
  console.error('usage: node tools/validate-content.mjs [--quiet] [--pack <file>]');
  process.exit(2);
};
for (const [i, a] of args.entries()) {
  if (a.startsWith('--') && !KNOWN.has(a)) { console.error(`validate-content: unknown option ${a}`); usage(); }
  if (!a.startsWith('--') && args[i - 1] !== '--pack') { console.error(`validate-content: unexpected argument ${a}`); usage(); }
}
/** A ✓ line (hidden by --quiet). */
const ok = line => { if (!quiet) console.log(line); };

let errors = 0;
let warnings = 0;
const rel = p => relative(process.cwd(), p) || p;

function report(label, list, kind) {
  for (const m of list) {
    if (kind === 'error') { errors++; console.error(`  ✗ ${label}: ${m}`); }
    else { warnings++; if (!quiet) console.warn(`  ! ${label}: ${m}`); }
  }
}

function readJson(file, label) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch {
    report(label, [`file not found: ${rel(file)}`], 'error');
    return undefined;
  }
  try { return JSON.parse(text); } catch (e) {
    report(label, [`not valid JSON: ${e.message}`], 'error');
    return undefined;
  }
}

function checkPackFile(file, label) {
  const raw = readJson(file, label);
  if (raw === undefined) return null;
  const v = validatePack(raw, PACK_NAMES);
  report(label, v.warnings ?? [], 'warning');
  if (!v.ok) { report(label, v.errors, 'error'); return null; }
  return v.pack;
}

function countPack(pack) {
  let skills = 0, items = 0, gens = 0;
  for (const u of pack.units) for (const s of u.skills) {
    skills++;
    items += (s.items ?? []).length;
    gens += (s.generators ?? []).length;
  }
  return `${pack.units.length} units, ${skills} skills, ${items} items, ${gens} generators`;
}

if (packArg >= 0) {
  const file = args[packArg + 1];
  if (!file || file.startsWith('--')) usage();
  const path = resolve(process.cwd(), file);
  console.log(`Pack ${rel(path)}`);
  const pack = checkPackFile(path, rel(path));
  if (pack) ok(`  ✓ ${pack.id} v${pack.version}: ${countPack(pack)}`);
} else {
  const indexFile = join(CONTENT, 'index.json');
  console.log(`Index ${rel(indexFile)}`);
  const raw = readJson(indexFile, 'index.json');
  if (raw !== undefined) {
    const iv = validateIndex(raw);
    report('index.json', iv.warnings ?? [], 'warning');
    if (!iv.ok) report('index.json', iv.errors, 'error');
    const entries = Array.isArray(raw.packs) ? raw.packs : [];
    const after = new Map();
    for (const entry of entries) {
      if (!entry || typeof entry.file !== 'string') continue;
      const file = join(CONTENT, entry.file);
      const label = entry.file;
      const pack = checkPackFile(file, label);
      if (!pack) continue;
      after.set(pack.id, pack.after);
      const mismatches = [];
      const same = (field, a, b) => { if (a !== b) mismatches.push(`${field} is ${JSON.stringify(a)} in the index but ${JSON.stringify(b)} in the pack`); };
      same('id', entry.id, pack.id);
      same('version', entry.version, pack.version);
      same('title', entry.title, pack.title);
      same('subject', entry.subject, pack.subject);
      same('audience', entry.audience ?? 'all', pack.audience ?? 'all');
      same('default', entry.default ?? false, pack.default ?? false);
      if (entry.grade !== undefined || pack.grade !== undefined) same('grade', entry.grade, pack.grade);
      report(label, mismatches, 'error');
      if (!mismatches.length) ok(`  ✓ ${pack.id} v${pack.version}: ${countPack(pack)}`);
    }
    // the order of the packs: whoever waits, waits for one that is listed, and nobody waits in a circle
    for (const [id, before] of after) {
      if (!before) continue;
      if (!after.has(before)) report(id, [`after: ${JSON.stringify(before)} is not in the index, so this pack does not wait`], 'warning');
      const path = [id];
      for (let at = before; at; at = after.get(at)) {
        if (at === id) report(id, [`after: a circle (${[...path, id].join(' → ')}): the first one of the index goes first`], 'warning');
        if (path.includes(at)) break;
        path.push(at);
      }
    }
  }
}

console.log(errors ? `\n${errors} error(s), ${warnings} warning(s).` : `\nOK: no errors, ${warnings} warning(s).`);
process.exit(errors ? 1 : 0);
