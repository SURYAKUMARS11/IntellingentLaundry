export const BRAND_NAME = 'Intelligent Laundry';
export const BRAND_NAME_TM = 'Intelligent Laundry™';

const BRAND_REGEX = /\b(intelligent\s*laundry)(?!\s*(?:™|®|\(TM\)|TM\b))/gi;

/**
 * Ensures any occurrence of "Intelligent Laundry" / "IntelligentLaundry" carries the ™ mark
 * without ever duplicating it.
 */
export const withBrandTM = (name?: string | null): string => {
  const trimmed = (name || '').trim();
  if (!trimmed) return BRAND_NAME_TM;
  if (/^intelligent\s*laundry$/i.test(trimmed)) return BRAND_NAME_TM;
  return trimmed.replace(BRAND_REGEX, (match) => {
    if (match === match.toUpperCase()) return 'INTELLIGENT LAUNDRY™';
    return BRAND_NAME_TM;
  });
};

/**
 * Returns the canonical display shop name from Settings (handles legacy default names).
 */
export const getDisplayShopName = (setting?: { shopName?: string; storeName?: string; companyName?: string } | null): string => {
  const raw = setting?.shopName || setting?.storeName || setting?.companyName || '';
  if (!raw || raw.trim() === 'IntelligentLaundry & Dry Cleaners') {
    return BRAND_NAME_TM;
  }
  return withBrandTM(raw);
};
