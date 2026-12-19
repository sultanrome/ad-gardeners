import { useRef, useState } from 'react';

// One photo: preview + "Choose photo" (shrunk and uploaded) + optional web address.
export default function ImageField({ label, value, onChange, ctx, id }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const preview = ctx.preview(value);

  async function pick(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await ctx.upload(file));
    } catch (err) {
      setError(err.message || 'The photo could not be uploaded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      <div className="adm-photo">
        {preview ? (
          <img className="adm-photo-img" src={preview} alt="" />
        ) : (
          <div className="adm-photo-img adm-photo-empty">No photo yet</div>
        )}
        <div className="adm-photo-side">
          <button type="button" className="adm-btn" disabled={busy} onClick={() => fileRef.current && fileRef.current.click()}>
            {busy ? 'Uploading…' : value ? '📷 Change photo' : '📷 Choose photo'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
          <details className="adm-adv">
            <summary>Use a web address instead</summary>
            <input id={id} type="url" value={value} placeholder="https://…" onChange={(e) => onChange(e.target.value.trim())} />
          </details>
        </div>
      </div>
      {error && <p className="adm-error-text">{error}</p>}
    </div>
  );
}
