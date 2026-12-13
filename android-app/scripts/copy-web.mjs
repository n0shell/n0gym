// Copies the n0gym web app (repo root) into www/ so it ships inside the APK.
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, '..');
const out = join(root, 'www');
const files = ['index.html', 'offline.html', 'styles.css', 'manifest.webmanifest',
  'app.js', 'backup.js', 'share.js', 'boot.js', 'config.js', 'db.js', 'i18n.js', 'images.js', 'logic.js',
  'native.js', 'plates.js', 'timer.js', 'ui.js', 'views.js'];
const dirs = ['icons', 'lang'];

if (!existsSync(src)) throw new Error('n0gym web folder not found at ' + src);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of files) cpSync(join(src, f), join(out, f));
for (const d of dirs) cpSync(join(src, d), join(out, d), { recursive: true });
console.log('Copied web app into www/');
