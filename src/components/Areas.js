import './Areas.css';
import content from '../content';

export default function Areas() {
  const { label, title, subtitle, postcodes, mapImage, mapTitle, mapNote } = content.areas;
  return (
    <section id="areas" className="areas-section">
      <div className="areas-inner">
        <div className="areas-text">
          <span className="section-label">{label}</span>
          <h2 className="section-title">{title}</h2>
          <p className="section-sub">{subtitle}</p>
          <div className="postcodes">
            {postcodes.map((p, i) => (
              <div className="postcode" key={i}>{p}</div>
            ))}
          </div>
        </div>
        <div className="areas-map reveal">
          <img src={mapImage} alt="Slough area coverage" />
          <div className="areas-map-overlay">
            <div className="areas-map-text">
              <div className="areas-pin">📍</div>
              <div>{mapTitle}</div>
              <div className="areas-sub">{mapNote}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
