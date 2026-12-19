import './HowItWorks.css';
import content from '../content';

export default function HowItWorks() {
  const { label, title, subtitle, steps } = content.how;
  return (
    <section id="how" className="how-section">
      <div className="section-header center">
        <span className="section-label">{label}</span>
        <h2 className="section-title">{title}</h2>
        <p className="section-sub">{subtitle}</p>
      </div>
      <div className="steps-wrap reveal">
        {steps.map((s, i) => (
          <div className="step" key={i}>
            <div className="step-num">{i + 1}</div>
            <h4>{s.title}</h4>
            <p>{s.body}</p>
            {i < steps.length - 1 && <div className="step-arrow">→</div>}
          </div>
        ))}
      </div>
    </section>
  );
}
