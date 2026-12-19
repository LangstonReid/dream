/**
 * Links into the contact form, each opening it on the right topic. Kept in
 * its own file so any page can link to the form without loading its copy.
 */
export const CONTACT_ROUTES = {
  page: "/contact",
  sales: "/contact?topic=sales",
  pilot: "/contact?topic=pilot",
  demo: "/contact?topic=demo",
  support: "/contact?topic=support",
} as const;
