import { Fragment, useState } from 'react';
import './Hero.css';
import content, { telHref } from '../content';

export default function Hero({ onQuoteSuccess }) {
  const [form, setForm] = useState({ name: '', postcode: '', service: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { hero, business, services } = content;
  const serviceNames = services.items.map((s) => s.name);
  const failMessage = `Something went wrong. Please call us directly on ${business.phone}.`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('https://formspree.io/f/xgaabpkq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: form.name,
          postcode: form.postcode,
          service: form.service,
          phone: form.phone,
          _subject: `New Quote Request — ${form.service} (${form.postcode})`,
        }),
      });
      if (res.ok) {
        onQuoteSuccess();
        setForm({ name: '', postcode: '', service: '', phone: '' });
      } else {
        setError(failMessage);
      }
    } catch {
      setError(failMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="hero" className="hero">
      <div className="hero-content">
        {/* LEFT */}
        <div className="hero-left">
          <div className="hero-badge">{hero.badge}</div>
          <h1 className="hero-title">
            {hero.titleStart}{' '}
            <em>{hero.titleHighlight}</em>
          </h1>
          <p className="hero-desc">{hero.description}</p>
          <div className="hero-stats">
            {hero.stats.map((s, i) => (
              <Fragment key={i}>
                {i > 0 && <div className="hero-stat-divider" />}
                <div className="hero-stat">
                  <div className="hero-stat-num">{s.num}</div>
                  <div className="hero-stat-label">{s.label}</div>
                </div>
              </Fragment>
            ))}
          </div>
          <div className="hero-btns">
            <a href="#quote" className="btn-primary">{hero.quoteButton}</a>
            <a href={telHref(business.phone)} className="btn-outline">📞 {business.phone}</a>
          </div>
        </div>

        {/* QUOTE CARD */}
        <div className="quote-card" id="quote">
          <h3>{hero.formTitle}</h3>
          <p>{hero.formSubtitle}</p>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Your Name</label>
              <input
                type="text" placeholder="e.g. James Smith" required
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label>Postcode</label>
              <input
                type="text" placeholder="e.g. SL1 1AA" required
                value={form.postcode}
                onChange={e => setForm(f => ({ ...f, postcode: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label>Service Needed</label>
              <select
                required
                value={form.service}
                onChange={e => setForm(f => ({ ...f, service: e.target.value }))}
              >
                <option value="">Select a service...</option>
                {serviceNames.map((s, i) => <option key={i}>{s}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel" placeholder="e.g. 07700 000000" required
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              />
            </div>
            {error && <p className="form-error">{error}</p>}
            <button type="submit" className="quote-submit" disabled={loading}>
              {loading ? 'Sending…' : 'Get My Free Quote →'}
            </button>
          </form>
          <p className="quote-guarantee">{hero.formNote}</p>
        </div>
      </div>
    </section>
  );
}
