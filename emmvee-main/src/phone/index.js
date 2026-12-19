// Phone numbers across the site: picked country + national number, stored as digits with the calling code
// and no "+" (Cameroon: 237 6XX XX XX XX), which is what the deliveries server and WhatsApp links use.
import { COUNTRY_DATA, MAIN_COUNTRY } from './data';

export const DEFAULT_COUNTRY = 'CM';

let names;
const nameOf = iso => {
  try {
    names = names || new Intl.DisplayNames(['en'], { type: 'region' });
    return names.of(iso) || iso;
  } catch {
    return iso;
  }
};

/** Every country: { iso, dial, min, max, zero, name }, sorted by name. zero: people dial a leading 0 at home. */
export const COUNTRIES = COUNTRY_DATA.map(([iso, dial, min, max, zero]) => ({ iso, dial, min, max, zero: zero === 1, name: nameOf(iso) })).sort((a, b) =>
  a.name.localeCompare(b.name, 'en')
);
export const BY_ISO = Object.fromEntries(COUNTRIES.map(c => [c.iso, c]));
// Shown first in the list: Cameroon, its neighbours, and where most customers abroad live.
export const SUGGESTED = ['CM', 'NG', 'GA', 'TD', 'CF', 'GQ', 'CG', 'FR', 'BE', 'DE', 'GB', 'US', 'CA'].filter(i => BY_ISO[i]);

export const flagUrl = iso => `/flags/${String(iso).toLowerCase()}.svg`;

/**
 * Splits full digits (calling code + number, "+" and "00" allowed) into { iso, national }.
 * `prefer` picks between countries that share a calling code (+1: US / Canada / ...).
 */
export function splitPhone(value, prefer = DEFAULT_COUNTRY) {
  let d = String(value ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (!d) return { iso: prefer, national: '' };
  for (let n = 3; n >= 1; n--) {
    const dial = d.slice(0, n);
    const matches = COUNTRIES.filter(c => c.dial === dial);
    if (!matches.length) continue;
    const c = matches.find(m => m.iso === prefer) || BY_ISO[MAIN_COUNTRY[dial]] || matches[0];
    return { iso: c.iso, national: d.slice(n) };
  }
  return { iso: prefer, national: d };
}

/** The national number as typed, cleaned: digits only, the home "0" dropped (07911… in the UK is 7911…), capped. */
export function cleanNational(iso, digits) {
  const c = BY_ISO[iso];
  let d = String(digits || '').replace(/\D/g, '');
  if (c?.zero) d = d.replace(/^0+/, '');
  return c ? d.slice(0, Math.min(c.max, 15 - c.dial.length)) : d.slice(0, 15);
}

/** A national number that can be right for that country (Cameroon: 9 digits starting with 6 or 2). */
export function validNational(iso, national) {
  const d = String(national || '');
  if (iso === 'CM') return /^[62]\d{8}$/.test(d);
  const c = BY_ISO[iso];
  return Boolean(c) && /^\d+$/.test(d) && d.length >= Math.max(4, c.min) && d.length <= c.max && c.dial.length + d.length <= 15;
}

/** Full stored digits (calling code + number) that are a usable phone number. */
export const validPhone = value => {
  const { iso, national } = splitPhone(value);
  return validNational(iso, national);
};

/** What is wrong with a number that isn't valid, in words the customer can act on. */
export function phoneProblem(value) {
  const { iso, national } = splitPhone(value);
  if (!national) return 'Enter the phone number.';
  if (iso === 'CM') return national[0] === '6' || national[0] === '2' ? 'Cameroon numbers have 9 digits, like 6 78 77 30 13.' : 'Cameroon numbers start with 6 (mobile) or 2, like 6 78 77 30 13.';
  const c = BY_ISO[iso];
  return national.length < c.min ? `That's too short for a ${c.name} number.` : `Check the ${c.name} number.`;
}

/** Cameroon in pairs (6 78 77 30 13), other countries in threes. */
export function formatNational(iso, national) {
  const d = String(national || '');
  if (iso === 'CM') return [d.slice(0, 1), d.slice(1, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ');
  // Threes, but never a lone digit at the end: 10 digits read 3 3 4 (202 555 0199, 791 112 3456).
  const head = d.length > 4 && d.length % 3 === 1 ? d.slice(0, -4) : d;
  const tail = head === d ? '' : ` ${d.slice(-4)}`;
  return head.replace(/(\d{3})(?=\d)/g, '$1 ') + tail;
}

/** "+237 6 78 77 30 13", "+33 612 345 678". Anything unreadable is returned as it came. */
export function prettyPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return String(value ?? '');
  const { iso, national } = splitPhone(digits);
  if (!national) return `+${digits}`;
  return `+${BY_ISO[iso].dial} ${formatNational(iso, national)}`;
}

/** Example number for the placeholder. */
export const examplePhone = iso => (iso === 'CM' ? '6 78 77 30 13' : formatNational(iso, '123456789'.repeat(2).slice(0, Math.min(BY_ISO[iso]?.max || 9, 10))));
