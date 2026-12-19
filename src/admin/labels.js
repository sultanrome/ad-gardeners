// Friendly names shown in the editor. Anything not listed falls back to a tidied-up field name,
// so adding a new field to site.json never breaks the editor.

export const SECTIONS = [
  { id: 'business', icon: '📞', title: 'Contact details', keys: ['business'], hint: 'Phone, email and opening hours shown across the website.' },
  { id: 'hero', icon: '🏠', title: 'Top of page', keys: ['hero', 'trustBar'], hint: 'The first thing visitors see, plus the quote form wording and the strip of trust points.' },
  { id: 'services', icon: '🌿', title: 'Services & prices', keys: ['services'], hint: 'Each service has a photo, a description and a price. The service names also fill the dropdown in the quote form.' },
  { id: 'gallery', icon: '🖼️', title: 'Photo gallery', keys: ['gallery'], hint: 'Your best work. The first photo in the list is shown large.' },
  { id: 'reviews', icon: '⭐', title: 'Reviews', keys: ['reviews'], hint: 'Only add real reviews from real customers.' },
  { id: 'how', icon: '📋', title: 'How it works', keys: ['how'], hint: 'The numbered steps are numbered automatically.' },
  { id: 'why', icon: '🛡️', title: 'Why choose us', keys: ['why'], hint: '' },
  { id: 'areas', icon: '📍', title: 'Areas covered', keys: ['areas'], hint: '' },
  { id: 'faq', icon: '❓', title: 'Questions & answers', keys: ['faq'], hint: '' },
  { id: 'cta', icon: '📣', title: 'Bottom banner', keys: ['cta'], hint: 'The green call-to-action just above the footer.' },
  { id: 'footer', icon: '🔻', title: 'Footer', keys: ['footer'], hint: '' },
];

export const SECTION_TITLE = Object.fromEntries(SECTIONS.flatMap((s) => s.keys.map((k) => [k, s.title])));

// Labels by field name
export const KEY_LABELS = {
  phone: 'Phone number',
  email: 'Email address',
  hours: 'Opening hours',
  location: 'Location line',
  facebook: 'Facebook page link (https://…)',
  instagram: 'Instagram page link (https://…)',
  label: 'Small heading above the title',
  title: 'Section title',
  subtitle: 'Section description',
  icon: 'Emoji / icon',
  name: 'Name',
  price: 'Price (e.g. From £35)',
  img: 'Photo',
  src: 'Photo',
  desc: 'Description',
  body: 'Text',
  tag: 'Caption on photo',
  stars: 'Star rating',
  loc: 'Where from',
  text: 'Review text',
  q: 'Question',
  a: 'Answer',
  mapImage: 'Photo',
  mapTitle: 'Photo caption',
  mapNote: 'Photo caption (small line)',
  about: 'About text',
  serviceLinks: 'Service names in the footer',
  copyright: 'Copyright line',
  postcodes: 'Postcodes covered',
};

// Labels by full path (indexes removed) — these win over the field-name labels above
export const PATH_LABELS = {
  'trustBar': 'Trust points (strip under the top section)',
  'trustBar.label': 'Text',
  'hero.badge': 'Small badge above headline',
  'hero.titleStart': 'Headline — first part',
  'hero.titleHighlight': 'Headline — highlighted part',
  'hero.description': 'Intro paragraph',
  'hero.stats': 'Headline numbers',
  'hero.stats.num': 'Number (e.g. 500+)',
  'hero.stats.label': 'What it means',
  'hero.quoteButton': 'Quote button text',
  'hero.formTitle': 'Quote form title',
  'hero.formSubtitle': 'Quote form sub-title',
  'hero.formNote': 'Small print under the form',
  'services.items': 'Services',
  'how.steps': 'Steps',
  'how.steps.title': 'Step title',
  'why.cards': 'Reasons',
  'why.cards.title': 'Heading',
  'gallery.photos': 'Photos',
  'reviews.items': 'Reviews',
  'reviews.items.name': 'Customer name (e.g. Sarah K.)',
  'faq.items': 'Questions',
  'cta.title': 'Banner title',
  'cta.text': 'Banner text',
  'business.location': 'Location line (footer)',
  'business.hours': 'Opening hours (footer)',
};

// What to call each item in a list while it is collapsed
export const ITEM_TITLES = {
  'hero.stats': (i) => [i.num, i.label].filter(Boolean).join(' — '),
  'trustBar': (i) => `${i.icon || ''} ${i.label || ''}`.trim(),
  'services.items': (i) => `${i.icon || ''} ${i.name || ''}`.trim(),
  'how.steps': (i) => i.title,
  'why.cards': (i) => `${i.icon || ''} ${i.title || ''}`.trim(),
  'gallery.photos': (i) => i.tag,
  'reviews.items': (i) => [i.name, i.loc].filter(Boolean).join(' — '),
  'faq.items': (i) => i.q,
};

export const ADD_LABELS = {
  'hero.stats': 'Add a number',
  'trustBar': 'Add a trust point',
  'services.items': 'Add a service',
  'how.steps': 'Add a step',
  'why.cards': 'Add a reason',
  'gallery.photos': 'Add a photo',
  'reviews.items': 'Add a review',
  'faq.items': 'Add a question',
  'areas.postcodes': 'Add a postcode',
  'footer.serviceLinks': 'Add a service name',
};

export const HINTS = {
  'business.phone': 'Shown in the top banner, buttons and footer. Customers can tap it to call.',
  'business.email': 'Shown in the footer.',
  'services.items.icon': 'Type or paste one emoji, e.g. 🌿',
  'trustBar.icon': 'Type or paste one emoji, e.g. ✅',
  'why.cards.icon': 'Type or paste one emoji, e.g. 🛡️',
  'reviews.items.stars': 'How many stars the customer gave.',
};
