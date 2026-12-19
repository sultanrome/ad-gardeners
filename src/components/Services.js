import './Services.css';
import content from '../content';

export default function Services() {
  const { label, title, subtitle, items } = content.services;
  return (
    <section id="services" className="services-section">
      <div className="section-header">
        <span className="section-label">{label}</span>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{subtitle}</p>
      </div>
      <div className="services-grid">
        {items.map((s, i) => (
          <div className="service-card reveal" key={i}>
            <img src={s.img} alt={s.name} className="service-img" loading="lazy" />
            <div className="service-body">
              <div className="service-icon">{s.icon}</div>
              <h3 className="service-name">{s.name}</h3>
              <p className="service-desc">{s.desc}</p>
              <span className="service-price">{s.price}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
