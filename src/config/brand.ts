/**
 * Single source of truth for the product's identity.
 * TODO: final domain.
 */
export const BRAND = {
  name: 'Tawsill',
  tagline: {
    ar: 'كل طلبياتك في مكان واحد',
    fr: 'Toutes vos commandes au même endroit',
    en: 'All your orders in one place',
  },
  supportEmail: 'lameabdosa@gmail.com',
  /** Support phone, as dialled in Algeria and in international form for tel: links. */
  supportPhone: '0676 61 04 57',
  supportPhoneIntl: '+213676610457',
  /** Merchant stores are addressed as <store>.<storeDomain>. */
  storeDomain: 'tawsill.shop',
} as const;
