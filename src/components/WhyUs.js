import './WhyUs.css';
import content from '../content';

export default function WhyUs() {
  const { label, title, subtitle, cards } = content.why;
  return (
    <section id="why" className="why-section">
      <div className="section-header">
        <span className="section-label" style={{ color: 'var(--gold-light)' }}>{label}</span>
        <h2 className="section-title" style={{ color: 'var(--white)' }}>{title}</h2>
        <p className="section-sub" style={{ color: 'rgba(255,255,255,0.7)' }}>{subtitle}</p>
      </div>
      <div className="why-grid">
        {cards.map((c, i) => (
          <div className="why-card reveal" key={i}>
            <div className="why-icon">{c.icon}</div>
            <h4>{c.title}</h4>
            <p>{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
