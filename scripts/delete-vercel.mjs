import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const infoPath = path.join(rootDir, '.vercel-deploy-info.json');

const token = process.env.VERCEL_TOKEN;
if (!token) {
  console.error('ERRORE: VERCEL_TOKEN non impostato.');
  process.exit(1);
}

function getArg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : null;
}

async function main() {
  let saved = {};
  try {
    saved = JSON.parse(await fs.readFile(infoPath, 'utf8'));
  } catch {
    saved = {};
  }

  const projectId = getArg('project') || saved.projectId;
  const teamId = getArg('team') || saved.teamId || null;

  if (!projectId) {
    console.error('ERRORE: projectId mancante (passa --project=<id> o esegui prima deploy-vercel.mjs).');
    process.exit(1);
  }

  const url = new URL(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}`);
  if (teamId) url.searchParams.set('teamId', teamId);

  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });

  if (res.status === 200 || res.status === 204) {
    console.log(`Progetto Vercel eliminato con successo (${projectId}).`);
    return;
  }
  if (res.status === 404) {
    console.log(`Progetto Vercel già eliminato o non trovato (${projectId}).`);
    return;
  }

  const body = await res.text();
  throw new Error(`Eliminazione progetto Vercel fallita (${res.status}): ${body}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
