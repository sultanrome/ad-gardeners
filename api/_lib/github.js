'use strict';

const crypto = require('crypto');
const { ConfigError } = require('./http');

const CONTENT_PATH = 'src/content/site.json';

function config() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new ConfigError('GITHUB_TOKEN is not set');
  return {
    token,
    repo: process.env.GITHUB_REPO || 'sultanrome/ad-gardeners',
    branch: process.env.GITHUB_BRANCH || 'main',
    api: process.env.GITHUB_API_BASE || 'https://api.github.com',
  };
}

async function gh(method, path, body) {
  const c = config();
  const res = await fetch(`${c.api}/repos/${c.repo}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${c.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ad-gardeners-admin',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { message: raw.slice(0, 200) };
  }
  if (!res.ok) {
    const err = new Error(data.message || `GitHub ${res.status}`);
    err.github = true;
    err.status = res.status;
    throw err;
  }
  return data;
}

// Same hash git itself uses for a file, so we know the new sha without asking GitHub again.
function gitBlobSha(text) {
  const buf = Buffer.from(text, 'utf8');
  return crypto
    .createHash('sha1')
    .update(`blob ${buf.length}\0`)
    .update(buf)
    .digest('hex');
}

async function getContent(path = CONTENT_PATH) {
  const c = config();
  const data = await gh('GET', `/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(c.branch)}`);
  return { sha: data.sha, text: Buffer.from(data.content || '', 'base64').toString('utf8') };
}

// Stores an uploaded photo in the repo's object store without changing the website yet.
// It only goes live when the next "Save" commits it together with the text changes.
async function createBlob(buffer) {
  const data = await gh('POST', '/git/blobs', { content: buffer.toString('base64'), encoding: 'base64' });
  return data.sha;
}

// One atomic commit containing text files and/or already-uploaded blobs.
// files: [{ path, text }] or [{ path, sha }]
async function commitFiles(files, message) {
  const c = config();
  const ref = await gh('GET', `/git/ref/heads/${encodeURIComponent(c.branch)}`);
  const parentSha = ref.object.sha;
  const parent = await gh('GET', `/git/commits/${parentSha}`);
  const tree = await gh('POST', '/git/trees', {
    base_tree: parent.tree.sha,
    tree: files.map((f) => ({
      path: f.path,
      mode: '100644',
      type: 'blob',
      ...(f.sha ? { sha: f.sha } : { content: f.text }),
    })),
  });
  const commit = await gh('POST', '/git/commits', { message, tree: tree.sha, parents: [parentSha] });
  // Not forced: if the branch moved meanwhile this fails instead of overwriting someone's work.
  await gh('PATCH', `/git/refs/heads/${encodeURIComponent(c.branch)}`, { sha: commit.sha, force: false });
  return commit.sha;
}

module.exports = { CONTENT_PATH, getContent, createBlob, commitFiles, gitBlobSha };
