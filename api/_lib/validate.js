'use strict';

// Checks that edited content still has exactly the shape the website expects,
// so a bad edit can never break the live site build.

const MAX_STRING = 3000;
const MAX_LIST = 60;
const MAX_DEPTH = 6;
const MAX_BYTES = 150000;

const IMAGE_KEYS = new Set(['img', 'src', 'mapImage']);
const LINK_KEYS = new Set(['facebook', 'instagram']);

const IMAGE_RE = /^(https:\/\/[^\s"'<>]+|\/uploads\/[a-z0-9][a-z0-9._-]{0,80}\.(jpg|png|webp))$/i;
const LINK_RE = /^https:\/\/[^\s"'<>]+$/i;
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;
const PHONE_RE = /^[0-9 +()-]{6,20}$/;
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/;

const kind = (x) => (Array.isArray(x) ? 'array' : x === null ? 'null' : typeof x);

function check(path, tpl, alt, val, key, errs, depth) {
  if (errs.length >= 10) return;
  const where = path || 'content';
  if (depth > MAX_DEPTH) return void errs.push(`${where}: nested too deeply`);

  const ref = tpl !== undefined ? tpl : alt;
  const k = kind(val);
  if (kind(ref) !== k) return void errs.push(`${where}: wrong kind of value`);

  if (k === 'array') {
    if (val.length > MAX_LIST) errs.push(`${where}: too many items (max ${MAX_LIST})`);
    const altItem = kind(alt) === 'array' && alt.length ? alt[0] : undefined;
    const item = ref.length ? ref[0] : altItem;
    if (item === undefined) {
      if (val.length) errs.push(`${where}: unknown list`);
      return;
    }
    val.slice(0, MAX_LIST).forEach((v, i) => check(`${where}[${i + 1}]`, item, altItem, v, key, errs, depth + 1));
  } else if (k === 'object') {
    const a = Object.keys(ref).sort().join('|');
    const b = Object.keys(val).sort().join('|');
    if (a !== b) return void errs.push(`${where}: fields were added or removed`);
    for (const f of Object.keys(ref)) {
      check(path ? `${path}.${f}` : f, ref[f], kind(alt) === 'object' ? alt[f] : undefined, val[f], f, errs, depth + 1);
    }
  } else if (k === 'string') {
    if (val.length > MAX_STRING) errs.push(`${where}: text too long`);
    if (CONTROL_RE.test(val)) errs.push(`${where}: contains invalid characters`);
    if (IMAGE_KEYS.has(key) && !IMAGE_RE.test(val)) errs.push(`${where}: must be a photo you uploaded or an https:// image address`);
    if (LINK_KEYS.has(key) && !LINK_RE.test(val)) errs.push(`${where}: must start with https://`);
    if (key === 'email' && !EMAIL_RE.test(val)) errs.push(`${where}: not a valid email address`);
    if (key === 'phone' && !PHONE_RE.test(val)) errs.push(`${where}: not a valid phone number`);
  } else if (k === 'number') {
    if (key === 'stars' && !(Number.isInteger(val) && val >= 1 && val <= 5)) errs.push(`${where}: must be 1 to 5`);
    if (!Number.isFinite(val)) errs.push(`${where}: not a number`);
  } else if (k !== 'boolean') {
    errs.push(`${where}: unsupported value`);
  }
}

// current: the content shipped with this deploy; factory: src/content/defaults.json (never edited by the admin)
function validateContent(next, current, factory) {
  const errs = [];
  if (kind(next) !== 'object') return ['content: must be an object'];
  if (Buffer.byteLength(JSON.stringify(next)) > MAX_BYTES) return ['content: too large'];
  check('', current, factory, next, '', errs, 0);
  return errs;
}

// Every /uploads/... photo path used anywhere in the content.
function findUploads(node, out = new Set()) {
  if (typeof node === 'string') {
    if (/^\/uploads\//.test(node)) out.add(node);
  } else if (Array.isArray(node)) node.forEach((n) => findUploads(n, out));
  else if (node && typeof node === 'object') Object.values(node).forEach((n) => findUploads(n, out));
  return out;
}

const UPLOAD_PATH_RE = /^\/uploads\/[a-z0-9][a-z0-9._-]{0,80}\.(jpg|png|webp)$/;

module.exports = { validateContent, findUploads, UPLOAD_PATH_RE };
