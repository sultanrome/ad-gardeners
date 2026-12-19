import './Gallery.css';
import content from '../content';

export default function Gallery() {
  const { label, title, subtitle, photos } = content.gallery;
  return (
    <section id="gallery" className="gallery-section">
      <div className="section-header">
        <span className="section-label">{label}</span>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{subtitle}</p>
      </div>
      <div className="gallery-grid reveal">
        {photos.map((p, i) => (
          <div className={`gallery-item ${i === 0 ? 'big' : ''}`} key={i}>
            <img src={p.src} alt={p.tag} loading="lazy" />
            <div className="gallery-overlay">
              <span className="gallery-tag">{p.tag}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
