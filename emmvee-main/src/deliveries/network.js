// Cameroon mobile networks by number prefix (ART allocations): shown while the customer types their
// Mobile Money number, so a wrong or unsupported number is caught before any payment is attempted.
// A few numbers have moved network (portability); Fapshi detects the real network when it charges.
const BY_PREFIX = [
  ['mtn', /^(65[0-4]|67\d|68[0-3])/],
  ['orange', /^(64\d|65[5-9]|68[6-9]|69\d)/],
  ['nexttel', /^(66\d|68[45])/],
  ['camtel', /^62\d/]
];
// Two digits are already enough for these.
const BY_TWO = { 67: 'mtn', 64: 'orange', 69: 'orange', 66: 'nexttel', 62: 'camtel' };

export const NETWORKS = {
  mtn: { name: 'MTN Mobile Money', short: 'MTN MoMo', pays: true },
  orange: { name: 'Orange Money', short: 'Orange Money', pays: true },
  nexttel: { name: 'Nexttel', pays: false },
  camtel: { name: 'Camtel', pays: false }
};

/** The 9 local digits from whatever was typed or pasted (+237, 00237, spaces, dots...). */
export const localDigits = v => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('00237')) d = d.slice(5);
  else if (d.startsWith('237') && d.length > 9) d = d.slice(3);
  return d.slice(0, 9);
};
export const groupDigits = d => [d.slice(0, 1), d.slice(1, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');

/** 'mtn' | 'orange' | 'nexttel' | 'camtel' | 'unknown' | null (not enough digits yet). */
export function networkOf(digits) {
  if (digits.length >= 3) return BY_PREFIX.find(([, re]) => re.test(digits))?.[0] || 'unknown';
  if (digits.length === 2) return BY_TWO[digits] || null;
  if (digits.length === 1 && digits !== '6') return 'unknown';
  return null;
}
/** Ready to pay: 9 digits, on MTN or Orange. */
export const payable = digits => digits.length === 9 && NETWORKS[networkOf(digits)]?.pays === true;
