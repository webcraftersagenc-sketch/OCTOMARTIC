/** Number of wilayas (Law 26-06 of 4 April 2026, JO n° 25). */
export const WILAYA_COUNT = 69;

/** The 69 wilayas of Algeria. Codes 59–69 follow the order of their mother wilaya. */
export interface Wilaya {
  code: number;
  nameFr: string;
  nameAr: string;
  nameEn: string;
}

const RAW: readonly [number, string, string, string?][] = [
  [1, 'Adrar', 'أدرار'],
  [2, 'Chlef', 'الشلف'],
  [3, 'Laghouat', 'الأغواط'],
  [4, 'Oum El Bouaghi', 'أم البواقي'],
  [5, 'Batna', 'باتنة'],
  [6, 'Béjaïa', 'بجاية', 'Bejaia'],
  [7, 'Biskra', 'بسكرة'],
  [8, 'Béchar', 'بشار', 'Bechar'],
  [9, 'Blida', 'البليدة'],
  [10, 'Bouira', 'البويرة'],
  [11, 'Tamanrasset', 'تمنراست'],
  [12, 'Tébessa', 'تبسة', 'Tebessa'],
  [13, 'Tlemcen', 'تلمسان'],
  [14, 'Tiaret', 'تيارت'],
  [15, 'Tizi Ouzou', 'تيزي وزو'],
  [16, 'Alger', 'الجزائر', 'Algiers'],
  [17, 'Djelfa', 'الجلفة'],
  [18, 'Jijel', 'جيجل'],
  [19, 'Sétif', 'سطيف', 'Setif'],
  [20, 'Saïda', 'سعيدة', 'Saida'],
  [21, 'Skikda', 'سكيكدة'],
  [22, 'Sidi Bel Abbès', 'سيدي بلعباس', 'Sidi Bel Abbes'],
  [23, 'Annaba', 'عنابة'],
  [24, 'Guelma', 'قالمة'],
  [25, 'Constantine', 'قسنطينة'],
  [26, 'Médéa', 'المدية', 'Medea'],
  [27, 'Mostaganem', 'مستغانم'],
  [28, "M'Sila", 'المسيلة', 'MSila'],
  [29, 'Mascara', 'معسكر'],
  [30, 'Ouargla', 'ورقلة'],
  [31, 'Oran', 'وهران'],
  [32, 'El Bayadh', 'البيض'],
  [33, 'Illizi', 'إليزي'],
  [34, 'Bordj Bou Arréridj', 'برج بوعريريج', 'Bordj Bou Arreridj'],
  [35, 'Boumerdès', 'بومرداس', 'Boumerdes'],
  [36, 'El Tarf', 'الطارف'],
  [37, 'Tindouf', 'تندوف'],
  [38, 'Tissemsilt', 'تيسمسيلت'],
  [39, 'El Oued', 'الوادي'],
  [40, 'Khenchela', 'خنشلة'],
  [41, 'Souk Ahras', 'سوق أهراس'],
  [42, 'Tipaza', 'تيبازة'],
  [43, 'Mila', 'ميلة'],
  [44, 'Aïn Defla', 'عين الدفلى', 'Ain Defla'],
  [45, 'Naâma', 'النعامة', 'Naama'],
  [46, 'Aïn Témouchent', 'عين تموشنت', 'Ain Temouchent'],
  [47, 'Ghardaïa', 'غرداية', 'Ghardaia'],
  [48, 'Relizane', 'غليزان'],
  [49, 'Timimoun', 'تيميمون'],
  [50, 'Bordj Badji Mokhtar', 'برج باجي مختار'],
  [51, 'Ouled Djellal', 'أولاد جلال'],
  [52, 'Béni Abbès', 'بني عباس', 'Beni Abbes'],
  [53, 'In Salah', 'عين صالح'],
  [54, 'In Guezzam', 'عين قزام'],
  [55, 'Touggourt', 'تقرت'],
  [56, 'Djanet', 'جانت'],
  [57, "El M'Ghair", 'المغير', 'El MGhair'],
  [58, 'El Meniaa', 'المنيعة'],
  [59, 'Aflou', 'آفلو'],
  [60, 'Barika', 'بريكة'],
  [61, 'El Kantara', 'القنطرة'],
  [62, 'Bir El Ater', 'بئر العاتر'],
  [63, 'El Aricha', 'العريشة'],
  [64, 'Ksar Chellala', 'قصر الشلالة'],
  [65, 'Aïn Oussera', 'عين وسارة', 'Ain Oussera'],
  [66, 'Messaad', 'مسعد'],
  [67, 'Ksar El Boukhari', 'قصر البخاري'],
  [68, 'Bou Saâda', 'بوسعادة', 'Bou Saada'],
  [69, 'El Abiodh Sidi Cheikh', 'الأبيض سيدي الشيخ'],
];

export const WILAYAS: readonly Wilaya[] = RAW.map(([code, nameFr, nameAr, nameEn]) => ({
  code,
  nameFr,
  nameAr,
  nameEn: nameEn ?? nameFr,
}));

/** Lowercase, strip accents, apostrophes, punctuation and Arabic definite article spacing. */
export function normalizePlaceName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/['’`\-_.,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BY_NAME = new Map<string, number>();
for (const w of WILAYAS) {
  for (const n of [w.nameFr, w.nameAr, w.nameEn]) BY_NAME.set(normalizePlaceName(n), w.code);
}
BY_NAME.set(normalizePlaceName('Algiers'), 16);
BY_NAME.set(normalizePlaceName('Alger Centre'), 16);
BY_NAME.set(normalizePlaceName('Bejaia'), 6);

/**
 * Finds a wilaya code in free text such as "16", "16 - Alger", "DZ-16", "Alger", "الجزائر".
 * Returns undefined when nothing matches.
 */
export function matchWilaya(input: string | null | undefined): number | undefined {
  if (!input) return undefined;
  const text = normalizePlaceName(input);
  if (text === '') return undefined;

  const num = /^(?:dz\s*)?0?(\d{1,2})(?:\s|$)/.exec(text);
  if (num?.[1]) {
    const code = Number(num[1]);
    if (code >= 1 && code <= WILAYA_COUNT) return code;
  }
  const direct = BY_NAME.get(text);
  if (direct !== undefined) return direct;

  // "16 alger" / "alger 16" / "wilaya de setif"
  for (const [name, code] of BY_NAME) {
    if (name.length >= 4 && text.includes(name)) return code;
  }
  return undefined;
}

export function wilayaName(code: number, locale: 'ar' | 'fr' | 'en'): string {
  const w = WILAYAS[code - 1];
  if (!w) return String(code);
  return locale === 'ar' ? w.nameAr : locale === 'fr' ? w.nameFr : w.nameEn;
}
