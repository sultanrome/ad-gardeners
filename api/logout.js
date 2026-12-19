'use strict';

const { send, fail } = require('./_lib/http');
const auth = require('./_lib/auth');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return send(res, 405, { error: 'Method not allowed' });
    }
    if (!auth.sameOrigin(req)) return send(res, 403, { error: 'Request blocked.' });
    auth.clearSession(req, res);
    return send(res, 200, { ok: true });
  } catch (err) {
    return fail(res, err);
  }
};
