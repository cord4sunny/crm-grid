const DEFAULT_COUNTRY_CODES = {
  IN: '91',
  US: '1',
};

export function normalizeE164(input, defaultCountry = 'IN') {
  if (!input) return null;
  const raw = String(input).trim();
  if (!raw) return null;

  if (raw.startsWith('+')) {
    const digits = raw.slice(1).replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) return null;
    return `+${digits}`;
  }

  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    const trimmed = digits.slice(2);
    if (trimmed.length < 7 || trimmed.length > 15) return null;
    return `+${trimmed}`;
  }

  const cc = DEFAULT_COUNTRY_CODES[defaultCountry] || DEFAULT_COUNTRY_CODES.IN;

  if (defaultCountry === 'IN' && digits.length === 10) return `+${cc}${digits}`;
  if (defaultCountry === 'US' && digits.length === 10) return `+${cc}${digits}`;
  if (defaultCountry === 'US' && digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (defaultCountry === 'IN' && digits.length === 12 && digits.startsWith('91')) return `+${digits}`;

  if (digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return null;
}

export function isValidE164(value) {
  if (!value) return false;
  return /^\+[1-9]\d{6,14}$/.test(String(value).trim());
}
