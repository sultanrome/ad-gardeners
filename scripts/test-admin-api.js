'use strict';
// Runs the admin API against a fake GitHub, no internet or real token needed:
//   node scripts/test-admin-api.js

const assert = require('assert');
const crypto = require('crypto');

const { gitBlobSha } = require('../api/_lib/github');

const { startFakeGithub, startApi, siteText } = require('./dev-harness');

// ------------------------------------------------------------------- the tests
let passed = 0;
const results = [];
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    results.push(`  ok   ${name}`);
  } catch (e) {
    results.push(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`);
    process.exitCode = 1;
  }
}

(async () => {
  const gh = await startFakeGithub();
  process.env.GITHUB_API_BASE = `http://127.0.0.1:${gh.port}`;
  process.env.GITHUB_REPO = 'owner/repo';
  process.env.GITHUB_TOKEN = 'test-token';
  process.env.SESSION_SECRET = 'a-long-random-test-secret-0123456789';
  process.env.ADMIN_USERS = 'sultan:pass-one-1234,friend:pass:with:colons';
  const api = await startApi();
  const base = `http://127.0.0.1:${api.port}`;
  const HOST = `127.0.0.1:${api.port}`;

  const call = async (p, { method = 'GET', body, cookie, headers = {}, xrw = true } = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(xrw ? { 'X-Requested-With': 'ad-admin' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json, setCookie: res.headers.get('set-cookie'), text };
  };
  const login = async (u = 'sultan', p = 'pass-one-1234') => {
    const r = await call('/api/login', { method: 'POST', body: { username: u, password: p } });
    return r.setCookie ? r.setCookie.split(';')[0] : null;
  };

  let cookie;
  let loaded;

  await test('content is refused without a login', async () => {
    const r = await call('/api/content');
    assert.strictEqual(r.status, 401);
  });

  await test('wrong password is refused (and no cookie is set)', async () => {
    const r = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'nope' } });
    assert.strictEqual(r.status, 401);
    assert.ok(!r.setCookie);
  });

  await test('unknown username is refused', async () => {
    const r = await call('/api/login', { method: 'POST', body: { username: 'hacker', password: 'pass-one-1234' } });
    assert.strictEqual(r.status, 401);
  });

  await test('login works; cookie is HttpOnly + SameSite=Strict', async () => {
    const r = await call('/api/login', { method: 'POST', body: { username: 'Sultan', password: 'pass-one-1234' } });
    assert.strictEqual(r.status, 200);
    assert.match(r.setCookie, /HttpOnly/);
    assert.match(r.setCookie, /SameSite=Strict/);
    cookie = r.setCookie.split(';')[0];
  });

  await test('a password containing colons works', async () => {
    assert.ok(await login('friend', 'pass:with:colons'));
  });

  await test('login without the X-Requested-With header is blocked (CSRF)', async () => {
    const r = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'pass-one-1234' }, xrw: false });
    assert.strictEqual(r.status, 403);
  });

  await test('requests from another website (Origin) are blocked', async () => {
    const r = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'pass-one-1234' }, headers: { Origin: 'https://evil.example' } });
    assert.strictEqual(r.status, 403);
    const r2 = await call('/api/content', { cookie, headers: { Origin: 'https://evil.example' } });
    assert.strictEqual(r2.status, 403);
  });

  await test('editor loads the live content + version', async () => {
    const r = await call('/api/content', { cookie });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.user, 'sultan');
    assert.deepStrictEqual(r.json.content, JSON.parse(siteText));
    assert.strictEqual(r.json.sha, gitBlobSha(siteText));
    loaded = r.json;
  });

  await test('tampered, truncated and foreign cookies are refused', async () => {
    const [p, m] = cookie.split('=')[1].split('.');
    for (const c of [`ad_admin=${p}.${m.slice(0, -2)}xx`, `ad_admin=${p}x.${m}`, 'ad_admin=garbage', 'ad_admin=']) {
      const r = await call('/api/content', { cookie: c });
      assert.strictEqual(r.status, 401, c);
    }
  });

  await test('an expired session is refused', async () => {
    const payload = Buffer.from(JSON.stringify({ u: 'sultan', exp: Math.floor(Date.now() / 1000) - 5 })).toString('base64url');
    const mac = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(payload).digest('base64url');
    const r = await call('/api/content', { cookie: `ad_admin=${payload}.${mac}` });
    assert.strictEqual(r.status, 401);
  });

  await test('a valid edit is committed to GitHub as one commit', async () => {
    const before = gh.commitCount();
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.business.phone = '07700 900123';
    content.reviews.items.push({ name: 'Test T.', loc: 'Slough, SL1', stars: 5, text: 'Lovely job & "quoted" <b>text</b>' });
    content.services.items[0].price = 'From £40';
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(gh.commitCount(), before + 1);
    assert.match(gh.head().message, /sultan/);
    const committed = gh.file('src/content/site.json').toString('utf8');
    assert.deepStrictEqual(JSON.parse(committed), content);
    assert.ok(committed.endsWith('\n'));
    assert.strictEqual(r.json.sha, gitBlobSha(committed));
    loaded = { sha: r.json.sha, content };
  });

  await test('saving again with the new version works (editor can keep editing)', async () => {
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.hero.badge = 'Edited again';
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 200, r.text);
    loaded = { sha: r.json.sha, content };
  });

  await test('saving with no changes makes no commit', async () => {
    const before = gh.commitCount();
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content: loaded.content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.unchanged, true);
    assert.strictEqual(gh.commitCount(), before);
  });

  const bad = async (mutate, expectText) => {
    const content = JSON.parse(JSON.stringify(loaded.content));
    mutate(content);
    const before = gh.commitCount();
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 400, `${expectText}: got ${r.status} ${r.text}`);
    assert.ok(r.json.problems.join(' | ').includes(expectText), `${expectText} not in ${r.json.problems}`);
    assert.strictEqual(gh.commitCount(), before, 'must not commit');
  };

  await test('invalid content is rejected and never committed', async () => {
    await bad((c) => (c.business.phone = 'call me maybe'), 'phone');
    await bad((c) => (c.business.email = 'not-an-email'), 'email');
    await bad((c) => (c.business.facebook = 'javascript:alert(1)'), 'https://');
    await bad((c) => (c.business.instagram = 'http://insecure.example'), 'https://');
    await bad((c) => (c.reviews.items[0].stars = 9), '1 to 5');
    await bad((c) => (c.reviews.items[0].stars = 'five'), 'wrong kind');
    await bad((c) => (c.services.items[0].img = 'javascript:alert(1)'), 'photo');
    await bad((c) => (c.services.items[0].img = '/uploads/../../etc/passwd.jpg'), 'photo');
    await bad((c) => (c.gallery.photos[0].src = 'data:text/html,<script>1</script>'), 'photo');
    await bad((c) => (c.services.items[0].evil = 'x'), 'added or removed');
    await bad((c) => delete c.services.items[0].price, 'added or removed');
    await bad((c) => delete c.hero, 'added or removed');
    await bad((c) => (c.hero.stats = 'oops'), 'wrong kind');
    await bad((c) => (c.faq.items = 'oops'), 'wrong kind');
    await bad((c) => (c.cta.text = 'x'.repeat(3001)), 'too long');
    await bad((c) => (c.cta.text = 'bad\u0000char'), 'invalid characters');
    await bad((c) => (c.areas.postcodes = [1, 2]), 'wrong kind');
    await bad((c) => (c.reviews.items = Array.from({ length: 61 }, () => c.reviews.items[0])), 'too many');
  });

  await test('emptying a list is allowed, and a new item can be added back after', async () => {
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.reviews.items = [];
    let r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 200, r.text);
    content.reviews.items.push({ name: 'A B', loc: 'x', stars: 4, text: 'ok' });
    r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: r.json.sha } });
    assert.strictEqual(r.status, 200, r.text);
    loaded = { sha: r.json.sha, content };
  });

  await test('stale version (someone else saved first) -> 409, nothing overwritten', async () => {
    gh.sneakyCommit();
    const before = gh.commitCount();
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.hero.badge = 'Should not win';
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 409);
    assert.strictEqual(gh.commitCount(), before);
    const fresh = await call('/api/content', { cookie });
    loaded = { sha: fresh.json.sha, content: fresh.json.content };
  });

  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(60)]);
  let uploaded;

  await test('photo upload stores a blob but does not change the site yet', async () => {
    const before = gh.commitCount();
    const head = gh.head();
    const r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'My Garden #1 (final).JPG', data: jpeg.toString('base64') } });
    assert.strictEqual(r.status, 200, r.text);
    assert.match(r.json.path, /^\/uploads\/[a-z0-9]+-my-garden-1-final\.jpg$/);
    assert.match(r.json.sha, /^[0-9a-f]{40}$/);
    assert.strictEqual(gh.commitCount(), before);
    assert.strictEqual(gh.head(), head);
    uploaded = r.json;
  });

  await test('saving content that uses the photo commits text + photo together', async () => {
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.gallery.photos[1].src = uploaded.path;
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha, images: [{ path: uploaded.path, sha: uploaded.sha }] } });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.json.photos, 1);
    assert.ok(gh.file(`public${uploaded.path}`).equals(jpeg));
    assert.strictEqual(JSON.parse(gh.file('src/content/site.json')).gallery.photos[1].src, uploaded.path);
    loaded = { sha: r.json.sha, content };
  });

  await test('uploaded photos the content does not use are not committed', async () => {
    const r1 = await call('/api/upload', { method: 'POST', cookie, body: { name: 'unused.jpg', data: jpeg.toString('base64') } });
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.hero.badge = 'no photo here';
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha, images: [{ path: r1.json.path, sha: r1.json.sha }] } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.photos, 0);
    assert.strictEqual(gh.file(`public${r1.json.path}`), undefined);
    loaded = { sha: r.json.sha, content };
  });

  await test('malicious image paths in the save request are ignored', async () => {
    const content = JSON.parse(JSON.stringify(loaded.content));
    content.hero.badge = 'path test';
    const evil = [
      { path: '/uploads/../src/App.js', sha: uploaded.sha },
      { path: '/../api/login.js', sha: uploaded.sha },
      { path: '/uploads/x.html', sha: uploaded.sha },
      { path: '/uploads/ok.jpg', sha: 'not-a-sha' },
    ];
    const r = await call('/api/content', { method: 'PUT', cookie, body: { content, baseSha: loaded.sha, images: evil } });
    assert.strictEqual(r.status, 200, r.text);
    assert.strictEqual(r.json.photos, 0);
    assert.strictEqual(gh.file('src/App.js'), undefined);
    loaded = { sha: r.json.sha, content };
  });

  await test('uploads: wrong file types and oversize files are refused', async () => {
    let r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'a.jpg', data: Buffer.from('<script>alert(1)</script>-----------').toString('base64') } });
    assert.strictEqual(r.status, 400);
    r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'a.svg', data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>............').toString('base64') } });
    assert.strictEqual(r.status, 400);
    r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'big.jpg', data: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(3 * 1024 * 1024)]).toString('base64') } });
    assert.strictEqual(r.status, 413);
    r = await call('/api/upload', { method: 'POST', cookie, body: {} });
    assert.strictEqual(r.status, 400);
    r = await call('/api/upload', { method: 'POST', body: { name: 'a.jpg', data: jpeg.toString('base64') } });
    assert.strictEqual(r.status, 401);
  });

  await test('PNG and WebP are accepted', async () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), crypto.randomBytes(30)]);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), crypto.randomBytes(30)]);
    let r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'x.png', data: png.toString('base64') } });
    assert.match(r.json.path, /\.png$/);
    r = await call('/api/upload', { method: 'POST', cookie, body: { name: 'x.webp', data: webp.toString('base64') } });
    assert.match(r.json.path, /\.webp$/);
  });

  await test('save without the X-Requested-With header is blocked', async () => {
    const r = await call('/api/content', { method: 'PUT', cookie, xrw: false, body: { content: loaded.content, baseSha: loaded.sha } });
    assert.strictEqual(r.status, 403);
  });

  await test('logout clears the cookie', async () => {
    const r = await call('/api/logout', { method: 'POST', cookie });
    assert.strictEqual(r.status, 200);
    assert.match(r.setCookie, /Max-Age=0/);
  });

  await test('removing a user from ADMIN_USERS locks them out immediately', async () => {
    const friend = await login('friend', 'pass:with:colons');
    assert.strictEqual((await call('/api/content', { cookie: friend })).status, 200);
    const saved = process.env.ADMIN_USERS;
    process.env.ADMIN_USERS = 'sultan:pass-one-1234';
    assert.strictEqual((await call('/api/content', { cookie: friend })).status, 401);
    process.env.ADMIN_USERS = saved;
  });

  await test('GitHub problems give friendly messages and never leak the token', async () => {
    const saved = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = 'revoked-token-SECRET123';
    const r = await call('/api/content', { cookie });
    process.env.GITHUB_TOKEN = saved;
    assert.strictEqual(r.status, 502);
    assert.match(r.json.error, /renew/i);
    assert.ok(!r.text.includes('SECRET123') && !r.text.includes('Bearer'));
  });

  await test('missing setup variables give a clear setup message (not a crash)', async () => {
    for (const [name, label] of [['SESSION_SECRET', 'SESSION_SECRET'], ['GITHUB_TOKEN', 'GITHUB_TOKEN'], ['ADMIN_USERS', 'ADMIN_USERS']]) {
      const saved = process.env[name];
      delete process.env[name];
      const r = name === 'GITHUB_TOKEN' ? await call('/api/content', { cookie }) : await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'pass-one-1234' } });
      process.env[name] = saved;
      assert.strictEqual(r.status, 500, name);
      assert.ok(r.json.setup && r.json.setup.includes(label), `${name}: ${r.text}`);
    }
    process.env.SESSION_SECRET = 'short';
    const r = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'pass-one-1234' } });
    process.env.SESSION_SECRET = 'a-long-random-test-secret-0123456789';
    assert.strictEqual(r.status, 500);
  });

  await test('too-short passwords in ADMIN_USERS are refused at setup time', async () => {
    const saved = process.env.ADMIN_USERS;
    process.env.ADMIN_USERS = 'sultan:short';
    const r = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'short' } });
    process.env.ADMIN_USERS = saved;
    assert.strictEqual(r.status, 500);
    assert.match(r.json.setup, /too short/);
  });

  await test('repeated wrong passwords get locked out (429)', async () => {
    let last;
    for (let i = 0; i < 10; i += 1) {
      last = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: `wrong${i}` } });
    }
    assert.strictEqual(last.status, 429);
    const ok = await call('/api/login', { method: 'POST', body: { username: 'sultan', password: 'pass-one-1234' } });
    assert.strictEqual(ok.status, 429, 'even the right password is held during lockout');
  });

  await test('only expected methods are allowed', async () => {
    assert.strictEqual((await call('/api/login')).status, 405);
    assert.strictEqual((await call('/api/upload', { cookie })).status, 405);
    assert.strictEqual((await call('/api/content', { method: 'DELETE', cookie })).status, 405);
  });

  console.log(results.join('\n'));
  console.log(`\n${passed}/${results.length} passed`);
  api.close();
  gh.close();
})();
