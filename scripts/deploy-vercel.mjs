import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const infoPath = path.join(rootDir, '.vercel-deploy-info.json');

const token = process.env.VERCEL_TOKEN;
if (!token) {
  console.error('ERRORE: VERCEL_TOKEN non impostato.');
  process.exit(1);
}

async function vercelFetch(pathname, options = {}, teamId = null) {
  const url = new URL(`https://api.vercel.com${pathname}`);
  if (teamId) {
    url.searchParams.set('teamId', teamId);
  }
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json, text };
}

async function collectFiles(dir, prefix = '') {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath, relPath)));
    } else if (entry.isFile()) {
      const data = await fs.readFile(fullPath);
      files.push({
        file: relPath,
        data: data.toString('base64'),
        encoding: 'base64'
      });
    }
  }
  return files;
}

function runStaticBuild(publicUrl) {
  execFileSync('node', ['scripts/build-static.mjs'], {
    cwd: rootDir,
    env: { ...process.env, PUBLIC_URL: publicUrl },
    stdio: 'inherit'
  });
}

async function deployDist(project, teamId, publicUrl) {
  runStaticBuild(publicUrl);
  const files = await collectFiles(distDir);

  const createRes = await vercelFetch(
    '/v13/deployments?skipAutoDetectionConfirmation=1',
    {
      method: 'POST',
      body: JSON.stringify({
        name: project.name,
        project: project.id,
        target: 'production',
        projectSettings: {
          framework: null,
          buildCommand: null,
          outputDirectory: null
        },
        files
      })
    },
    teamId
  );

  if (!createRes.ok || !createRes.json?.id) {
    throw new Error(
      `Creazione deployment fallita (${createRes.status}): ${createRes.text}`
    );
  }

  const depId = createRes.json.id;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await vercelFetch(`/v13/deployments/${depId}`, {}, teamId);
    if (!pollRes.ok) {
      throw new Error(
        `Polling deployment fallito (${pollRes.status}): ${pollRes.text}`
      );
    }
    const dep = pollRes.json;
    if (dep.readyState === 'READY') {
      return dep;
    }
    if (dep.readyState === 'ERROR' || dep.readyState === 'CANCELED') {
      throw new Error(
        `Deployment terminato con stato ${dep.readyState}: ${JSON.stringify(dep.errorMessage || dep)}`
      );
    }
  }
  throw new Error('Timeout in attesa che il deployment Vercel diventi READY.');
}

async function main() {
  // 1. Rileva teamId (tollerante anche ai token scoped su un singolo team)
  let teamId = process.env.VERCEL_TEAM_ID || null;
  if (!teamId) {
    const userRes = await vercelFetch('/v2/user');
    if (userRes.json?.error?.invalidToken === true) {
      throw new Error(`Token Vercel non valido o scaduto (${userRes.status}): ${userRes.text}`);
    }
    if (userRes.ok) {
      teamId = userRes.json?.user?.defaultTeamId || null;
    }
    if (!teamId) {
      const teamsRes = await vercelFetch('/v2/teams');
      if (teamsRes.ok && Array.isArray(teamsRes.json?.teams) && teamsRes.json.teams.length > 0) {
        teamId = teamsRes.json.teams[0].id;
      }
    }
  }

  // 2. Recupera o crea progetto Vercel
  const desiredNames = ['natale-amour', 'natale-amour-qc'];
  let project = null;
  for (const name of desiredNames) {
    const getRes = await vercelFetch(`/v9/projects/${encodeURIComponent(name)}`, {}, teamId);
    if (getRes.ok && getRes.json?.id) {
      project = getRes.json;
      break;
    }
    if (getRes.status === 404) {
      const createRes = await vercelFetch(
        '/v10/projects',
        { method: 'POST', body: JSON.stringify({ name }) },
        teamId
      );
      if (createRes.ok && createRes.json?.id) {
        project = createRes.json;
        break;
      }
      if (createRes.status !== 409) {
        throw new Error(`Creazione progetto '${name}' fallita (${createRes.status}): ${createRes.text}`);
      }
    }
  }
  if (!project) {
    throw new Error('Impossibile creare o recuperare il progetto Vercel.');
  }

  // 3. Disabilita eventuale protezione SSO così la destinataria apre subito il link da WhatsApp
  const patchRes = await vercelFetch(
    `/v9/projects/${encodeURIComponent(project.id)}`,
    { method: 'PATCH', body: JSON.stringify({ ssoProtection: null }) },
    teamId
  );
  if (!patchRes.ok) {
    console.warn(`Avviso: impossibile aggiornare ssoProtection (${patchRes.status}), continuo.`);
  }

  // 4. Individua il dominio .vercel.app di produzione
  let prodDomain = `${project.name}.vercel.app`;
  const domRes = await vercelFetch(`/v9/projects/${encodeURIComponent(project.id)}/domains`, {}, teamId);
  if (domRes.ok && Array.isArray(domRes.json?.domains)) {
    const vDomain = domRes.json.domains.find((d) => d.name && d.name.endsWith('.vercel.app'));
    if (vDomain) prodDomain = vDomain.name;
  }

  // 5. Build & Deploy iniziale con OG URL assoluto
  let dep = await deployDist(project, teamId, `https://${prodDomain}`);
  const finalHost = (Array.isArray(dep.alias) && dep.alias[0]) || prodDomain;

  // Se l'alias finale differisce da prodDomain, rigenera og:image con l'host definitivo
  if (finalHost !== prodDomain) {
    dep = await deployDist(project, teamId, `https://${finalHost}`);
  }

  const liveUrl = `https://${finalHost}`;
  const info = {
    projectId: project.id,
    projectName: project.name,
    teamId,
    url: liveUrl,
    deploymentId: dep.id,
    deployedAt: new Date().toISOString()
  };
  await fs.writeFile(infoPath, JSON.stringify(info, null, 2) + '\n', 'utf8');
  console.log(`LIVE_URL=${liveUrl}`);
  console.log(`PROJECT_ID=${project.id}`);
  if (teamId) console.log(`TEAM_ID=${teamId}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
