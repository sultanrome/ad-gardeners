import './CTABanner.css';
import content, { telHref } from '../content';

export default function CTABanner() {
  const { title, text } = content.cta;
  const { phone } = content.business;
  return (
    <section id="cta" className="cta-section">
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="cta-btns">
        <a href="#quote" className="btn-dark">{content.hero.quoteButton}</a>
        <a href={telHref(phone)} className="btn-ghost">📞 {phone}</a>
      </div>
    </section>
  );
}
