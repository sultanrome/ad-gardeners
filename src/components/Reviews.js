import './Reviews.css';
import content, { initials } from '../content';

export default function Reviews() {
  const { label, title, subtitle, items } = content.reviews;
  return (
    <section id="reviews" className="reviews-section">
      <div className="section-header center">
        <span className="section-label">{label}</span>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{subtitle}</p>
      </div>
      <div className="reviews-grid">
        {items.map((r, i) => {
          const stars = Math.max(0, Math.min(5, Math.round(Number(r.stars) || 0)));
          return (
            <div className="review-card reveal" key={i}>
              <div className="review-stars">{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</div>
              <p className="review-text">"{r.text}"</p>
              <div className="reviewer">
                <div className="reviewer-avatar">{initials(r.name)}</div>
                <div>
                  <div className="reviewer-name">{r.name}</div>
                  <div className="reviewer-loc">📍 {r.loc}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
