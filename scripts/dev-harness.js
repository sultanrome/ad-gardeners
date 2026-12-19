'use strict';
// Pretend GitHub + a tiny host that runs the /api functions like Vercel does.
// Used by the tests and by the local preview, so no internet or real token is needed.

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const siteText = fs.readFileSync(path.join(root, 'src/content/site.json'), 'utf8');
const { gitBlobSha } = require('../api/_lib/github');

// ---------------------------------------------------------------- fake GitHub
function startFakeGithub() {
  const blobs = new Map(); // sha -> Buffer
  const trees = new Map(); // sha -> Map(path -> blobSha)
  const commits = new Map(); // sha -> { tree, parents, message }
  const refs = { 'heads/main': null };
  const log = [];
  const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
  const put = (buf) => {
    const sha = crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
    blobs.set(sha, buf);
    return sha;
  };

  const first = new Map([['src/content/site.json', put(Buffer.from(siteText))]]);
  const t0 = sha1('tree0');
  trees.set(t0, first);
  const c0 = sha1('commit0');
  commits.set(c0, { tree: t0, parents: [], message: 'initial' });
  refs['heads/main'] = c0;

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      const send = (code, obj) => {
        res.statusCode = code;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(obj));
      };
      if (req.headers.authorization !== 'Bearer test-token') return send(401, { message: 'Bad credentials' });
      const body = raw ? JSON.parse(raw) : {};
      const url = new URL(req.url, 'http://x');
      const p = url.pathname.replace('/repos/owner/repo', '');
      log.push(`${req.method} ${p}`);
      let m;
      if (req.method === 'GET' && (m = p.match(/^\/contents\/(.+)$/))) {
        const file = trees.get(commits.get(refs['heads/main']).tree).get(decodeURIComponent(m[1]));
        if (!file) return send(404, { message: 'Not Found' });
        return send(200, { sha: file, content: blobs.get(file).toString('base64'), encoding: 'base64' });
      }
      if (req.method === 'GET' && p === '/git/ref/heads/main') return send(200, { object: { sha: refs['heads/main'] } });
      if (req.method === 'GET' && (m = p.match(/^\/git\/commits\/(\w+)$/))) return send(200, { tree: { sha: commits.get(m[1]).tree } });
      if (req.method === 'POST' && p === '/git/blobs') return send(201, { sha: put(Buffer.from(body.content, 'base64')) });
      if (req.method === 'POST' && p === '/git/trees') {
        const next = new Map(trees.get(body.base_tree));
        for (const e of body.tree) {
          if (!/^[a-z0-9_./-]+$/i.test(e.path)) return send(422, { message: 'bad path' });
          next.set(e.path, e.sha || put(Buffer.from(e.content, 'utf8')));
        }
        const sha = sha1(JSON.stringify([...next]));
        trees.set(sha, next);
        return send(201, { sha });
      }
      if (req.method === 'POST' && p === '/git/commits') {
        const sha = sha1(`${body.tree}${body.parents}${Date.now()}${Math.random()}`);
        commits.set(sha, { tree: body.tree, parents: body.parents, message: body.message });
        return send(201, { sha });
      }
      if (req.method === 'PATCH' && p === '/git/refs/heads/main') {
        const c = commits.get(body.sha);
        if (!c || c.parents[0] !== refs['heads/main']) return send(422, { message: 'Update is not a fast forward' });
        refs['heads/main'] = body.sha;
        return send(200, {});
      }
      return send(404, { message: `unhandled ${req.method} ${p}` });
    });
  });

  return new Promise((resolve) =>
    server.listen(0, () =>
      resolve({
        port: server.address().port,
        close: () => server.close(),
        log,
        head: () => commits.get(refs['heads/main']),
        commitCount: () => commits.size,
        file: (p) => {
          const sha = trees.get(commits.get(refs['heads/main']).tree).get(p);
          return sha ? blobs.get(sha) : undefined;
        },
        // simulates somebody else changing the site while the editor is open
        sneakyCommit: () => {
          const prev = refs['heads/main'];
          const tree = new Map(trees.get(commits.get(prev).tree));
          tree.set('src/content/site.json', put(Buffer.from(siteText + ' ')));
          const ts = sha1(`t${Math.random()}`);
          trees.set(ts, tree);
          const cs = sha1(`c${Math.random()}`);
          commits.set(cs, { tree: ts, parents: [prev], message: 'someone else' });
          refs['heads/main'] = cs;
        },
      })
    )
  );
}

// ------------------------------------------------- tiny Vercel-like function host
function startApi() {
  const handlers = {};
  for (const n of ['login', 'logout', 'content', 'upload']) handlers[n] = require(`../api/${n}.js`);
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw && /json/.test(req.headers['content-type'] || '')) {
        try {
          req.body = JSON.parse(raw);
        } catch {
          req.body = undefined;
        }
      }
      const name = req.url.split('?')[0].replace(/^\/api\//, '');
      if (!handlers[name]) {
        res.statusCode = 404;
        return res.end('no such function');
      }
      Promise.resolve(handlers[name](req, res)).catch((e) => {
        res.statusCode = 500;
        res.end(`UNCAUGHT ${e.stack}`);
      });
    });
  });
  return new Promise((resolve) => server.listen(0, () => resolve({ port: server.address().port, close: () => server.close() })));
}


module.exports = { startFakeGithub, startApi, siteText };
