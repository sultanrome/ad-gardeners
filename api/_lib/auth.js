'use strict';

const crypto = require('crypto');
const { send, ConfigError } = require('./http');

const COOKIE = 'ad_admin';
const SESSION_SECONDS = 7 * 24 * 60 * 60; // stay logged in for a week

// ADMIN_USERS="sultan:password-one,friend:password-two"
// (no commas in passwords; the first colon splits username from password)
function getUsers() {
  const map = new Map();
  for (const pair of String(process.env.ADMIN_USERS || '').split(',')) {
    const i = pair.indexOf(':');
    if (i < 1) continue;
    const name = pair.slice(0, i).trim().toLowerCase();
    const pass = pair.slice(i + 1).trim();
    if (name && pass) map.set(name, pass);
  }
  return map;
}

function getSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new ConfigError('SESSION_SECRET is missing or too short (needs 16+ characters)');
  }
  return s;
}

function assertConfigured() {
  getSecret();
  const users = getUsers();
  if (users.size === 0) throw new ConfigError('ADMIN_USERS is not set (expected username:password, comma separated)');
  for (const [name, pass] of users) {
    if (pass.length < 10) throw new ConfigError(`ADMIN_USERS: the password for "${name}" is too short (use at least 10 characters)`);
  }
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');

function sign(user) {
  const payload = b64(JSON.stringify({ u: user, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS }));
  const mac = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${mac}`;
}

function verify(token) {
  if (typeof token !== 'string') return null;
  const [payload, mac] = token.split('.');
  if (!payload || !mac) return null;
  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data || typeof data.u !== 'string' || data.exp < Date.now() / 1000) return null;
  // A user removed from ADMIN_USERS loses access immediately.
  if (!getUsers().has(data.u)) return null;
  return data.u;
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function isHttps(req) {
  return String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

function sessionCookie(req, token, maxAge) {
  return `${COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
}

function setSession(req, res, user) {
  res.setHeader('Set-Cookie', sessionCookie(req, sign(user), SESSION_SECONDS));
}

function clearSession(req, res) {
  res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
}

// Blocks requests that did not come from our own admin page (CSRF protection).
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

// Returns the logged-in username, or sends an error response and returns null.
function guard(req, res, { write = false } = {}) {
  assertConfigured();
  if (!sameOrigin(req)) {
    send(res, 403, { error: 'Request blocked.' });
    return null;
  }
  if (write && req.headers['x-requested-with'] !== 'ad-admin') {
    send(res, 403, { error: 'Request blocked.' });
    return null;
  }
  const user = verify(readCookie(req, COOKIE));
  if (!user) {
    send(res, 401, { error: 'Please log in.' });
    return null;
  }
  return user;
}

// Best-effort brute-force brake (per server instance) on top of a delay after each failure.
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 8;

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}

function tooManyAttempts(req) {
  const rec = attempts.get(clientIp(req));
  return !!rec && rec.until > Date.now() && rec.count >= MAX_FAILS;
}

function recordFailure(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const rec = attempts.get(ip);
  if (!rec || rec.until < now) attempts.set(ip, { count: 1, until: now + WINDOW_MS });
  else rec.count += 1;
}

function clearFailures(req) {
  attempts.delete(clientIp(req));
}

module.exports = {
  getUsers,
  assertConfigured,
  safeEqual,
  guard,
  setSession,
  clearSession,
  sameOrigin,
  tooManyAttempts,
  recordFailure,
  clearFailures,
};
