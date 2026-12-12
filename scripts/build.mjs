import { build } from 'esbuild';
import { readFile, mkdir, writeFile, copyFile, access } from 'node:fs/promises';
const pkg = JSON.parse(await readFile('./package.json', 'utf8'));
await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  target: ['es2022'],
  outfile: 'dist/app.js',
  minify: true,
  loader: { '.woff2': 'dataurl' },
  legalComments: 'inline',
});
const page = await readFile('index.html', 'utf8');
await writeFile('dist/index.html', page);
await access('dist/app.css');
if (pkg.dependencies?.three) await copyFile('node_modules/three/LICENSE', 'dist/three-license.txt');
await copyFile('assets/fonts/bitter-OFL.txt', 'dist/bitter-OFL.txt');
console.log('Built', pkg.name);
