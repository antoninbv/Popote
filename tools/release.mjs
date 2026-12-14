// Prépare une nouvelle version : liste les fichiers à mettre en cache et calcule
// un numéro de version à partir de leur contenu, puis l'écrit dans sw.js.
// Lancé automatiquement par la publication GitHub (.github/workflows/deploy.yml), ou à la main : npm run release
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, sep } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const INCLUDE = ['index.html', 'manifest.webmanifest', 'css', 'js', 'icons'];

function walk(p) {
  const full = join(ROOT, p);
  if (statSync(full).isDirectory()) return readdirSync(full).sort().flatMap((f) => walk(join(p, f)));
  return [p];
}

const files = INCLUDE.flatMap(walk).map((f) => f.split(sep).join('/'));
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(ROOT, f)));
const date = new Date().toISOString().slice(0, 10);
const version = `${date}-${hash.digest('hex').slice(0, 8)}`;

const swPath = join(ROOT, 'sw.js');
const sw = readFileSync(swPath, 'utf8');
const block = `// @@BUILD-START
const VERSION = '${version}';
const ASSETS = [
  './',
${files.map((f) => `  '${f}',`).join('\n')}
];
// @@BUILD-END`;
const next = sw.replace(/\/\/ @@BUILD-START[\s\S]*?\/\/ @@BUILD-END/, block);
if (next === sw && !sw.includes(version)) throw new Error('Marqueurs @@BUILD introuvables dans sw.js');
writeFileSync(swPath, next);
console.log(`Version ${version} — ${files.length} fichiers en cache.`);
