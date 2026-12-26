import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const item of ['index.html', 'templates', 'assets', 'css', 'js']) {
  const source = resolve(root, item);
  if (!existsSync(source)) throw new Error('Missing required static asset: ' + item);
  cpSync(source, resolve(output, item), { recursive: true });
}
console.log('Static site built in dist/');
