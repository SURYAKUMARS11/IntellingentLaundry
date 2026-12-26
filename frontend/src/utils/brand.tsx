import React from 'react';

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

interface BrandNameProps {
  name?: string | null;
  className?: string;
  tmClassName?: string;
}

/**
 * Renders the brand name with a clean, properly proportioned superscript TM mark.
 */
export const BrandName: React.FC<BrandNameProps> = ({ name, className = '', tmClassName = '' }) => {
  const formatted = withBrandTM(name);
  const parts = formatted.split('™');

  return (
    <span className={`inline-flex items-baseline ${className}`}>
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          <span>{part}</span>
          {idx < parts.length - 1 && (
            <sup
              aria-label="trademark"
              className={`ml-[0.12em] text-[0.46em] font-bold tracking-[0.05em] leading-none relative -top-[0.55em] select-none opacity-85 ${tmClassName}`}
            >
              TM
            </sup>
          )}
        </React.Fragment>
      ))}
    </span>
  );
};
