'use strict';

const { send, fail, readBody } = require('./_lib/http');
const auth = require('./_lib/auth');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return send(res, 405, { error: 'Method not allowed' });
    }
    auth.assertConfigured();
    if (!auth.sameOrigin(req) || req.headers['x-requested-with'] !== 'ad-admin') {
      return send(res, 403, { error: 'Request blocked.' });
    }
    if (auth.tooManyAttempts(req)) {
      return send(res, 429, { error: 'Too many attempts. Please wait 15 minutes and try again.' });
    }

    const body = readBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const stored = auth.getUsers().get(username);

    // Always do one comparison so a wrong username and a wrong password take the same time.
    const matches = auth.safeEqual(password, stored === undefined ? '\u0000no-such-user' : stored);
    if (stored === undefined || !matches) {
      auth.recordFailure(req);
      await sleep(800);
      return send(res, 401, { error: 'Wrong username or password.' });
    }

    auth.clearFailures(req);
    auth.setSession(req, res, username);
    return send(res, 200, { ok: true, user: username });
  } catch (err) {
    return fail(res, err);
  }
};
