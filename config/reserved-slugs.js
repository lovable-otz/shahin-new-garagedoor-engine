// Spec §3.4.3: root slugs a suburb may never take, because services, suburbs
// and the fixed pages all share the site root.
export const RESERVED_SLUGS = new Set([
  'about', 'contact', 'faq', 'request-a-quote', 'garage-doors', 'blog',
  'service-areas', 'privacy', 'terms', 'accessibility', 'financing',
  'maintenance-plans', 'reviews', 'assets', 'book',
]);
