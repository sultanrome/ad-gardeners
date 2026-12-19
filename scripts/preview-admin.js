'use strict';
// Try the website + /admin on your own computer with a pretend GitHub (nothing real is touched):
//   npm run build && node scripts/preview-admin.js
// then open http://localhost:3100  and  http://localhost:3100/admin  (login: sultan / preview-pass)

const http = require('http');
const fs = require('fs');
const path = require('path');
const { startFakeGithub } = require('./dev-harness');

const BUILD = path.join(__dirname, '..', 'build');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml' };

(async () => {
  const gh = await startFakeGithub();
  process.env.GITHUB_API_BASE = `http://127.0.0.1:${gh.port}`;
  process.env.GITHUB_REPO = 'owner/repo';
  process.env.GITHUB_TOKEN = 'test-token';
  process.env.SESSION_SECRET = 'preview-secret-preview-secret';
  process.env.ADMIN_USERS = 'sultan:preview-pass';

  const handlers = {};
  for (const n of ['login', 'logout', 'content', 'upload']) handlers[n] = require(`../api/${n}.js`);

  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url.startsWith('/api/')) {
      const chunks = [];
      req.on('data', (d) => chunks.push(d));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (raw) {
          try {
            req.body = JSON.parse(raw);
          } catch {
            /* ignore */
          }
        }
        const h = handlers[url.slice(5)];
        if (!h) {
          res.statusCode = 404;
          return res.end('no such function');
        }
        Promise.resolve(h(req, res)).catch((e) => {
          res.statusCode = 500;
          res.end(e.message);
        });
      });
      return;
    }
    let file = path.join(BUILD, path.normalize(url));
    if (!file.startsWith(BUILD)) file = path.join(BUILD, 'index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(BUILD, 'index.html');
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });

  server.listen(process.env.PORT || 3100, () => {
    console.log(`Preview running on http://localhost:${server.address().port}  (admin: /admin, login sultan / preview-pass)`);
  });
})();
