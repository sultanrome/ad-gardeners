import { useState } from 'react';
import './FAQ.css';
import content from '../content';

export default function FAQ() {
  const [open, setOpen] = useState(null);
  const { label, title, subtitle, items } = content.faq;

  return (
    <section id="faq" className="faq-section">
      <div className="section-header center">
        <span className="section-label">{label}</span>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{subtitle}</p>
      </div>
      <div className="faq-wrap">
        {items.map((f, i) => (
          <div className={`faq-item reveal ${open === i ? 'open' : ''}`} key={i}>
            <button className="faq-q" onClick={() => setOpen(open === i ? null : i)}>
              {f.q}
              <span className="faq-icon">{open === i ? '−' : '+'}</span>
            </button>
            <div className="faq-body">
              <p>{f.a}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
