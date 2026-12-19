import './TrustBar.css';
import content from '../content';

export default function TrustBar() {
  return (
    <div className="trust-bar">
      {content.trustBar.map((item, i) => (
        <div className="trust-item" key={i}>
          <span>{item.icon}</span>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
