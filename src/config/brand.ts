/**
 * Single source of truth for the product's identity.
 * TODO: replace with the final brand name, logo and colors.
 */
export const BRAND = {
  name: 'BrandName',
  tagline: {
    ar: 'كل طلبياتك في مكان واحد',
    fr: 'Toutes vos commandes au même endroit',
    en: 'All your orders in one place',
  },
  supportEmail: 'support@example.com',
  /** Merchant stores are addressed as <store>.<storeDomain>. */
  storeDomain: 'brandname.shop',
} as const;
