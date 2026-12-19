import './Footer.css';
import content, { telHref } from '../content';

const companyLinks = [
  ['About Us', '#why'],
  ['Reviews', '#reviews'],
  ['Areas Covered', '#areas'],
  ['FAQ', '#faq'],
  ['Get a Quote', '#quote'],
];

export default function Footer() {
  const { phone, email, hours, location, facebook, instagram } = content.business;
  const { about, serviceLinks, copyright } = content.footer;

  return (
    <footer id="contact">
      <div className="footer-grid">
        <div className="footer-brand">
          <div className="footer-logo">
            <div className="footer-logo-icon">🌿</div>
            <span>AD <span className="gold">Gardeners</span></span>
          </div>
          <p>{about}</p>
          <div className="footer-socials">
            <a href={facebook} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="Facebook">📘</a>
            <a href={instagram} target="_blank" rel="noopener noreferrer" className="social-btn" aria-label="Instagram">📸</a>
          </div>
        </div>

        <div className="footer-col">
          <h5>Services</h5>
          <ul>
            {serviceLinks.map((s, i) => (
              <li key={i}><a href="#services">{s}</a></li>
            ))}
          </ul>
        </div>

        <div className="footer-col">
          <h5>Company</h5>
          <ul>
            {companyLinks.map(([label, href]) => (
              <li key={label}><a href={href}>{label}</a></li>
            ))}
          </ul>
        </div>

        <div className="footer-col">
          <h5>Contact Us</h5>
          <div className="footer-contact-item">
            <span>📞</span>
            <a href={telHref(phone)}>{phone}</a>
          </div>
          <div className="footer-contact-item">
            <span>✉️</span>
            <a href={`mailto:${email}`}>{email}</a>
          </div>
          <div className="footer-contact-item"><span>📍</span><span>{location}</span></div>
          <div className="footer-contact-item"><span>🕐</span><span>{hours}</span></div>
        </div>
      </div>

      <div className="footer-bottom">
        <p>{copyright}</p>
        <div className="footer-bottom-links">
          <a href="#top">Privacy Policy</a>
          <a href="#top">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
}
