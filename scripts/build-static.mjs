import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');

const rawUrl =
  process.env.PUBLIC_URL ||
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  process.env.VERCEL_URL ||
  '';

const origin = rawUrl
  ? rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
    ? rawUrl.replace(/\/+$/, '')
    : `https://${rawUrl.replace(/\/+$/, '')}`
  : '';

await fs.rm(distDir, { recursive: true, force: true });
await fs.mkdir(distDir, { recursive: true });
await fs.cp(publicDir, distDir, { recursive: true });

const indexPath = path.join(distDir, 'index.html');
const template = await fs.readFile(indexPath, 'utf8');
const html = template.replaceAll('__ORIGIN__', origin);
await fs.writeFile(indexPath, html, 'utf8');
await fs.writeFile(path.join(distDir, '.nojekyll'), '', 'utf8');

console.log(
  `Static build ready in ./dist (Open Graph origin: ${origin || 'relative'})`
);
