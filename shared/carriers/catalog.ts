import type { PlatformId } from './types';

/**
 * Algerian delivery companies and the API platform each one runs on.
 * Company list, hosts and platform families adapted from dzcouriers (MIT,
 * https://github.com/ZaouiAmine/dzcouriers). Add a company here; no code change needed
 * if it runs on a supported platform.
 */
export interface CarrierInfo {
  id: string;
  name: string;
  platform: PlatformId;
  baseUrl: string;
  /** Shown first in the UI. */
  popular?: boolean;
}

const eco = (id: string, name: string, host?: string, popular?: boolean): CarrierInfo => ({
  id,
  name,
  platform: 'ecotrack',
  baseUrl: host?.startsWith('https://') ? host : `https://${host ?? id}.ecotrack.dz`,
  popular,
});

const PROCOLIS = 'https://procolis.com/api_v1';

export const CARRIER_CATALOG: readonly CarrierInfo[] = [
  // Yalidine platform
  { id: 'yalidine', name: 'Yalidine', platform: 'yalidine', baseUrl: 'https://api.yalidine.app', popular: true },
  { id: 'guepex', name: 'Guepex', platform: 'yalidine', baseUrl: 'https://api.guepex.app', popular: true },
  { id: 'yalitec', name: 'Yalitec', platform: 'yalidine', baseUrl: 'https://api.yalitec.me' },
  { id: 'economiqua', name: 'Economiqua', platform: 'yalidine', baseUrl: 'https://api.economiqua.app' },
  { id: 'easyandspeed', name: 'Easy & Speed', platform: 'yalidine', baseUrl: 'https://api.easyandspeed.app' },
  { id: 'wecan', name: 'WeCan Services', platform: 'yalidine', baseUrl: 'https://api.wecanservices.me' },
  // Own platforms
  { id: 'zr', name: 'ZR Express', platform: 'zr', baseUrl: 'https://api.zrexpress.app', popular: true },
  { id: 'noest', name: 'NOEST Express', platform: 'noest', baseUrl: 'https://app.noest-dz.com', popular: true },
  { id: 'maystro', name: 'Maystro Delivery', platform: 'maystro', baseUrl: 'https://b.maystro-delivery.com/api', popular: true },
  // Procolis platform
  { id: 'zrlegacy', name: 'ZR Express (Procolis)', platform: 'procolis', baseUrl: PROCOLIS },
  { id: 'abex', name: 'ABEX', platform: 'procolis', baseUrl: PROCOLIS },
  { id: 'colilog', name: 'Colilog Express', platform: 'procolis', baseUrl: PROCOLIS },
  { id: 'flashdelivery', name: 'Flash Delivery', platform: 'procolis', baseUrl: PROCOLIS },
  { id: 'leopard', name: 'Leopard Express', platform: 'procolis', baseUrl: PROCOLIS },
  // EcoTrack platform
  eco('dhd', 'DHD Livraison', 'https://platform.dhd-dz.com', true),
  eco('conexlog', 'Conexlog', 'https://app.conexlog-dz.com', true),
  eco('worldexpress', 'WorldExpress', 'world-express', true),
  eco('andersondelivery', 'Anderson Delivery', undefined, true),
  eco('e48hrlivraison', '48Hr Livraison', '48hr'),
  eco('abdelivery', 'AB Delivery'),
  eco('alania', 'Alania Express'),
  eco('allolivraison', 'Allo Livraison'),
  eco('amana', 'Amana Speed'),
  eco('aranex', 'Aranex'),
  eco('areex', 'Areex'),
  eco('assildelivery', 'Assil Delivery'),
  eco('atlasexpress', 'Atlas Express', 'atlaexpress'),
  eco('baconsult', 'BA Consult', 'bacexpress'),
  eco('bfkexpress', 'BFK Express'),
  eco('boogi', 'Boogi Technologie'),
  eco('championlogistics', 'Champion Logistics', 'champion'),
  eco('chronorex', 'Chronorex'),
  eco('cirtaexpress', 'Cirta Express'),
  eco('colex', 'Colex'),
  eco('colireli', 'Colireli'),
  eco('colizone', 'Colizone'),
  eco('coyoteexpress', 'Coyote Express', 'coyoteexpressdz'),
  eco('delivromail', 'Delivromail'),
  eco('distazero', 'Distazero'),
  eco('ecorapideexpress', 'Eco Rapide Express', 'ecorapide-express'),
  eco('elguidedelivery', 'El Guide Delivery'),
  eco('expediachrono', 'Expedia Chrono'),
  eco('fasthorse', 'Fast Horse Express'),
  eco('fretdirect', 'FRET.Direct', 'fret'),
  eco('fzdelivery', 'FZ Delivery'),
  eco('golivri', 'GOLIVRI'),
  eco('gsecommerce', 'GS Ecommerce'),
  eco('hhdexpress', 'HHD Express'),
  eco('imir', 'Imir Logistics'),
  eco('jaguar', 'Jaguar Livraison'),
  eco('joexpress', 'Jo Express'),
  eco('lihlihexpress', 'LIH LIH Express'),
  eco('lynx', 'Lynx Express'),
  eco('majorex', 'Majorex'),
  eco('marsexpress', 'Mars Express'),
  eco('mazaya', 'Mazaya Logistics'),
  eco('medexpress', 'Med Express'),
  eco('monohub', 'Mono Hub'),
  eco('msmgo', 'MSM Go'),
  eco('navexdelivery', 'Navex Delivery'),
  eco('negmarexpress', 'Negmar Express'),
  eco('oksbox', 'OKS Box'),
  eco('omexpress', 'OM Express'),
  eco('ontimeexpress', 'On Time Express', 'ontime'),
  eco('oneexpress', 'One Express'),
  eco('ovred', 'Ovred'),
  eco('packers', 'Packers'),
  eco('pdex', 'PDEX'),
  eco('prest', 'Prest'),
  eco('quickdeliverydz', 'Quick Delivery DZ', 'quickdelivery'),
  eco('rblivraison', 'RB Livraison'),
  eco('redex', 'Red Ex'),
  eco('rexlivraison', 'Rex Livraison', 'rex'),
  eco('rihalexpress', 'Rihal Express'),
  eco('rj360express', 'RJ 360 Express'),
  eco('rmexpress', 'RM Express'),
  eco('rocketdelivery', 'Rocket Delivery', 'rocket'),
  eco('royaumedelivery', 'Royaume Delivery'),
  eco('rsexpress', 'RS Express'),
  eco('rutaexpress', 'Ruta Express'),
  eco('salvadelivery', 'Salva Delivery'),
  eco('samex', 'Samex'),
  eco('sbl', 'SBL Express'),
  eco('siexpress', 'SI Express'),
  eco('speeddelivery', 'Speed Delivery'),
  eco('speedmail', 'Speed Mail'),
  eco('sultancolisexpress', 'Sultan Colis Express'),
  eco('swiftexpress', 'Swift Express', 'swift'),
  eco('tawsilstar', 'Tawsil Star', 'tawsil'),
  eco('tslexpress', 'TSL Express', 'tsl'),
  eco('ultraexpress', 'Ultra Express'),
  eco('univerdelivery', 'Univer Delivery'),
  eco('vitrans', 'Vitrans'),
  eco('wassimexpress', 'Wassim Express'),
  eco('weeweedelivery', 'Wee Wee Delivery'),
  eco('windelivery', 'Win Delivery'),
  eco('zinyatec', 'Zinya Tec'),
];

const BY_ID = new Map(CARRIER_CATALOG.map((c) => [c.id, c]));

export function carrierInfo(id: string): CarrierInfo | undefined {
  return BY_ID.get(id);
}

export function isCarrierId(id: string): boolean {
  return BY_ID.has(id);
}
