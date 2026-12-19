'use strict';

const { send, fail, readBody } = require('./_lib/http');
const auth = require('./_lib/auth');
const github = require('./_lib/github');

const MAX_BYTES = 2.5 * 1024 * 1024; // the editor shrinks photos first, so real uploads are far smaller

function detectType(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

function slug(name) {
  return (
    String(name || 'photo')
      .toLowerCase()
      .replace(/\.[a-z0-9]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'photo'
  );
}

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return send(res, 405, { error: 'Method not allowed' });
    }
    const user = auth.guard(req, res, { write: true });
    if (!user) return;

    const { name, data } = readBody(req);
    if (typeof data !== 'string' || !data) return send(res, 400, { error: 'No photo received.' });

    const buf = Buffer.from(data, 'base64');
    if (buf.length > MAX_BYTES) return send(res, 413, { error: 'That photo is too large. Please choose a smaller one.' });
    const type = detectType(buf);
    if (!type) return send(res, 400, { error: 'Only JPG, PNG or WebP photos are allowed.' });

    const path = `/uploads/${Date.now().toString(36)}-${slug(name)}.${type}`;
    const sha = await github.createBlob(buf);
    return send(res, 200, { ok: true, path, sha });
  } catch (err) {
    return fail(res, err);
  }
};
