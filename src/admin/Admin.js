import { useCallback, useEffect, useMemo, useState } from 'react';
import './Admin.css';
import { Field, labelFor } from './Fields';
import { SECTIONS, SECTION_TITLE } from './labels';
import { shrinkImage } from './imageTools';

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ad-admin' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// "services.items[3].img" -> "Services › items #3 › Photo"
function friendlyProblem(problem) {
  const i = problem.indexOf(': ');
  if (i < 0) return problem;
  const path = problem.slice(0, i);
  const msg = problem.slice(i + 2);
  const parts = [];
  let built = '';
  for (const m of path.matchAll(/([A-Za-z]+)|\[(\d+)\]/g)) {
    if (m[1]) {
      built = built ? `${built}.${m[1]}` : m[1];
      parts.push(parts.length === 0 ? SECTION_TITLE[m[1]] || m[1] : labelFor(built, m[1]));
    } else {
      parts.push(`#${m[2]}`);
    }
  }
  return `${parts.join(' › ')}: ${msg}`;
}

export default function Admin() {
  const [phase, setPhase] = useState('loading'); // loading | login | setup | edit
  const [user, setUser] = useState('');
  const [draft, setDraft] = useState(null);
  const [savedText, setSavedText] = useState('');
  const [sha, setSha] = useState('');
  const [tab, setTab] = useState(SECTIONS[0].id);
  const [pending, setPending] = useState({}); // uploaded photos not yet on the live site
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { type, text, problems }
  const [loginMsg, setLoginMsg] = useState('');
  const [setupMsg, setSetupMsg] = useState('');

  useEffect(() => {
    document.title = 'Website Editor — AD Gardeners';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await api('/api/content');
      setUser(data.user);
      setDraft(data.content);
      setSavedText(JSON.stringify(data.content));
      setSha(data.sha);
      setPhase('edit');
    } catch (err) {
      if (err.status === 401) setPhase('login');
      else if (err.data && err.data.setup) {
        setSetupMsg(err.data.setup);
        setPhase('setup');
      } else {
        setSetupMsg(err.message);
        setPhase('setup');
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => !!draft && JSON.stringify(draft) !== savedText, [draft, savedText]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const ctx = useMemo(
    () => ({
      preview: (v) => (pending[v] ? pending[v].dataUrl : v),
      upload: async (file) => {
        const photo = await shrinkImage(file);
        try {
          const r = await api('/api/upload', { method: 'POST', body: { name: photo.name, data: photo.base64 } });
          setPending((p) => ({ ...p, [r.path]: { sha: r.sha, dataUrl: photo.dataUrl } }));
          return r.path;
        } catch (err) {
          if (err.status === 401) {
            setLoginMsg('Your session ended. Please log in again — your changes are still here.');
            setPhase('login');
          }
          throw err;
        }
      },
    }),
    [pending]
  );

  async function login(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    setLoginMsg('');
    try {
      await api('/api/login', { method: 'POST', body: { username: form.get('username'), password: form.get('password') } });
      if (draft) {
        setPhase('edit'); // session expired mid-edit: keep the work in progress
      } else {
        setPhase('loading');
        await load();
      }
    } catch (err) {
      if (err.data && err.data.setup) {
        setSetupMsg(err.data.setup);
        setPhase('setup');
      } else {
        setLoginMsg(err.message);
      }
    }
  }

  async function logout() {
    if (dirty && !window.confirm('You have unsaved changes. Log out anyway?')) return;
    try {
      await api('/api/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setDraft(null);
    setPending({});
    setNotice(null);
    setPhase('login');
  }

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const images = Object.entries(pending).map(([path, v]) => ({ path, sha: v.sha }));
      const r = await api('/api/content', { method: 'PUT', body: { content: draft, baseSha: sha, images } });
      setSha(r.sha);
      setSavedText(JSON.stringify(draft));
      setNotice(
        r.unchanged
          ? { type: 'ok', text: 'Nothing was different, so nothing needed saving.' }
          : { type: 'ok', text: 'Saved! Your changes will be live on the website in about 1–2 minutes.', link: true }
      );
    } catch (err) {
      if (err.status === 401) {
        setLoginMsg('Your session ended. Please log in again — your changes are still here.');
        setPhase('login');
      } else {
        setNotice({ type: 'error', text: err.message, problems: (err.data && err.data.problems) || [] });
      }
    } finally {
      setSaving(false);
    }
  }

  if (phase === 'loading') {
    return (
      <div className="adm adm-center">
        <p className="adm-muted">Loading…</p>
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div className="adm adm-center">
        <div className="adm-login">
          <Brand />
          <h1>Almost ready</h1>
          <p>The editor needs one more setup step before it can be used.</p>
          <p className="adm-error-box">{setupMsg}</p>
          <p className="adm-muted">Sultan: follow the steps in ADMIN_SETUP.md, then reload this page.</p>
        </div>
      </div>
    );
  }

  if (phase === 'login') {
    return (
      <div className="adm adm-center">
        <form className="adm-login" onSubmit={login}>
          <Brand />
          <h1>Website Editor</h1>
          <p className="adm-muted">Log in to change the text, prices and photos on the AD Gardeners website.</p>
          <div className="adm-field">
            <label htmlFor="username">Username</label>
            <input id="username" name="username" autoComplete="username" autoCapitalize="none" required />
          </div>
          <div className="adm-field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {loginMsg && <p className="adm-error-box" role="alert">{loginMsg}</p>}
          <button className="adm-btn adm-btn-primary adm-btn-block" type="submit">Log in</button>
        </form>
      </div>
    );
  }

  const section = SECTIONS.find((s) => s.id === tab) || SECTIONS[0];

  return (
    <div className="adm">
      <header className="adm-top">
        <div className="adm-top-left">
          <Brand small />
          <strong className="adm-top-title">Website Editor</strong>
        </div>
        <div className="adm-top-right">
          {dirty ? <span className="adm-dirty">● Unsaved</span> : <span className="adm-clean">✓ Saved</span>}
          <button className="adm-btn adm-btn-primary" onClick={save} disabled={!dirty || saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <a className="adm-btn" href="/" target="_blank" rel="noopener noreferrer">View site</a>
          <button className="adm-btn adm-btn-ghost" onClick={logout} title={`Logged in as ${user}`}>Log out</button>
        </div>
      </header>

      <div className="adm-layout">
        <nav className="adm-tabs" aria-label="Sections">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              className={`adm-tab ${s.id === tab ? 'active' : ''}`}
              onClick={() => {
                setTab(s.id);
                window.scrollTo({ top: 0 });
              }}
            >
              <span aria-hidden="true">{s.icon}</span> {s.title}
            </button>
          ))}
        </nav>

        <main className="adm-main">
          {notice && (
            <div className={`adm-notice ${notice.type}`} role="status">
              <p>
                {notice.type === 'ok' ? '✅ ' : '⚠️ '}
                {notice.text}{' '}
                {notice.link && <a href="/" target="_blank" rel="noopener noreferrer">Open the website ↗</a>}
              </p>
              {notice.problems && notice.problems.length > 0 && (
                <ul>{notice.problems.map((p, i) => <li key={i}>{friendlyProblem(p)}</li>)}</ul>
              )}
            </div>
          )}

          <h1 className="adm-h1">{section.icon} {section.title}</h1>
          {section.hint && <p className="adm-muted adm-section-hint">{section.hint}</p>}

          {section.keys.map((k) => (
            <div className="adm-card" key={k}>
              <Field bare name={k} path={k} value={draft[k]} ctx={ctx} onChange={(v) => setDraft((d) => ({ ...d, [k]: v }))} />
            </div>
          ))}

          <p className="adm-muted adm-foot">
            Changes only go live when you press <strong>Save changes</strong>. Logged in as <strong>{user}</strong>.
          </p>
        </main>
      </div>
    </div>
  );
}

function Brand({ small }) {
  return <span className={`adm-brand ${small ? 'small' : ''}`} aria-hidden="true">🌿</span>;
}
