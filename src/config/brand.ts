/**
 * Single source of truth for the product's identity.
 * TODO: final logo, colors, domain and support email.
 */
export const BRAND = {
  name: 'Tawsill',
  tagline: {
    ar: 'كل طلبياتك في مكان واحد',
    fr: 'Toutes vos commandes au même endroit',
    en: 'All your orders in one place',
  },
  supportEmail: 'support@example.com',
  /** Merchant stores are addressed as <store>.<storeDomain>. */
  storeDomain: 'tawsill.shop',
} as const;
