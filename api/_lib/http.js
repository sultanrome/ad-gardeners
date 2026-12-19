'use strict';

// Small helpers shared by every /api function.

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

// Vercel parses JSON bodies for us; tolerate a raw string just in case.
function readBody(req) {
  const b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string') {
    try {
      return JSON.parse(b);
    } catch {
      return {};
    }
  }
  return {};
}

class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

// Turn any thrown error into a safe, friendly response (never leaks tokens or stack traces).
function fail(res, err) {
  if (err && err.name === 'ConfigError') {
    console.error('[admin] config:', err.message);
    return send(res, 500, {
      error: 'The admin area is not fully set up yet. Please ask Sultan to finish the setup.',
      setup: err.message,
    });
  }
  if (err && err.github) {
    console.error('[admin] github', err.status, err.message);
    if (err.status === 401 || err.status === 403) {
      return send(res, 502, {
        error: 'Saving is blocked: the GitHub access key is expired or missing permission. Please ask Sultan to renew it.',
      });
    }
    if (err.status === 404) {
      return send(res, 502, {
        error: 'Saving failed: the website repository or file was not found. Please ask Sultan to check the setup.',
      });
    }
    if (err.status === 409 || err.status === 422) {
      return send(res, 409, {
        error: 'Someone else saved changes while you were editing. Please reload the page and try again.',
      });
    }
    return send(res, 502, { error: 'Could not reach GitHub just now. Please try again in a minute.' });
  }
  console.error('[admin] unexpected:', err && err.message);
  return send(res, 500, { error: 'Something went wrong on our side. Please try again.' });
}

module.exports = { send, fail, readBody, ConfigError };
