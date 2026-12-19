'use strict';

const { send, fail, readBody } = require('./_lib/http');
const auth = require('./_lib/auth');
const github = require('./_lib/github');
const { validateContent, findUploads, UPLOAD_PATH_RE } = require('./_lib/validate');

// Shipped with this deploy: used only to check the *shape* of edited content.
const current = require('../src/content/site.json');
const factory = require('../src/content/defaults.json');

module.exports = async (req, res) => {
  try {
    // ---- Load what the editor shows -------------------------------------------------
    if (req.method === 'GET') {
      const user = auth.guard(req, res);
      if (!user) return;
      const file = await github.getContent();
      return send(res, 200, { user, sha: file.sha, content: JSON.parse(file.text) });
    }

    // ---- Save: one commit = one website update ---------------------------------------
    if (req.method === 'PUT') {
      const user = auth.guard(req, res, { write: true });
      if (!user) return;

      const { content, baseSha, images } = readBody(req);
      if (typeof baseSha !== 'string' || !baseSha) return send(res, 400, { error: 'Missing version. Please reload the page.' });

      const problems = validateContent(content, current, factory);
      if (problems.length) {
        return send(res, 400, { error: 'Some fields are not valid.', problems });
      }

      const live = await github.getContent();
      if (live.sha !== baseSha) {
        return send(res, 409, {
          error: 'Someone else saved changes while you were editing. Please reload the page and try again.',
        });
      }

      const text = `${JSON.stringify(content, null, 2)}\n`;
      if (text === live.text) return send(res, 200, { ok: true, unchanged: true, sha: live.sha });

      // Only commit photos that the content actually uses.
      const used = findUploads(content);
      const files = [{ path: github.CONTENT_PATH, text }];
      for (const img of Array.isArray(images) ? images.slice(0, 40) : []) {
        if (!img || !UPLOAD_PATH_RE.test(img.path) || !/^[0-9a-f]{40}$/.test(img.sha)) continue;
        if (used.has(img.path)) files.push({ path: `public${img.path}`, sha: img.sha });
      }

      await github.commitFiles(files, `Website update by ${user} (admin editor)`);
      return send(res, 200, { ok: true, sha: github.gitBlobSha(text), photos: files.length - 1 });
    }

    res.setHeader('Allow', 'GET, PUT');
    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return fail(res, err);
  }
};
