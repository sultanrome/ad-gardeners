// All editable website text, prices and photos live in site.json.
// The /admin page edits that file, so keep its structure intact.
import content from './site.json';

export default content;

// "07417 486966" -> "tel:07417486966"
export const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

// "Sarah K." -> "SK"
export const initials = (name) =>
  String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => (w[0] || '').toUpperCase())
    .join('');
