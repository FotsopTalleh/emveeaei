// Delivery pricing. Rules live in prices.json (zones, places, surcharges) and are re-read when the file changes.
//
// Price of a delivery:
//   1. Each end (pickup, drop-off) gets a place price: a named place can override its zone's standard price,
//      "zone" means the zone's standard price, "check" means a person must confirm it.
//   2. The delivery base is the higher of the two ends, because the rider starts at the base and must reach
//      the far end. Zones are never added together, so one factor is never charged twice.
//   3. Surcharges (express, fragile, bulky, weather) are added on top. A surcharge with no amount yet
//      makes the delivery need a price check, so nothing is guessed.
//   4. Anything that cannot be located (address matches no known place) needs a price check.
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DEFAULT_FILE = fileURLToPath(new URL('./prices.json', import.meta.url));
let cache = { mtime: 0, data: null, file: null };

export function rules(file = process.env.PRICES_FILE || DEFAULT_FILE) {
  const mtime = statSync(file).mtimeMs;
  if (cache.file !== file || mtime !== cache.mtime) cache = { mtime, data: JSON.parse(readFileSync(file, 'utf8')), file };
  return cache.data;
}

// Lowercase, no accents, punctuation as spaces, so "Clerk's Quarters" and "clerks quarters" match alike.
export const norm = s =>
  ` ${String(s ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

const hasPhrase = (text, phrase) => text.includes(norm(phrase));

export const zoneOf = (P, id) => P.zones.find(z => z.id === id) || null;

/** Where an address sits: the named place it matches (within the chosen zone) and that place's price. */
export function locate(P, zoneId, address) {
  const zone = zoneOf(P, zoneId);
  if (!zone) return null;
  const t = norm(address);
  const hits = P.places.filter(p => p.zone === zoneId && p.match.some(m => hasPhrase(t, m)));
  // The longest matching phrase wins, so "Wotolo" beats a general "Bonduma" entry.
  const best = hits.sort((a, b) => Math.max(...b.match.map(m => norm(m).length)) - Math.max(...a.match.map(m => norm(m).length)))[0];
  if (!best) return { zone: zone.id, zoneName: zone.name, place: null, label: zone.name, price: 'check', why: 'Address not on the price list yet' };
  const price = best.price === 'zone' ? zone.price : best.price;
  return { zone: zone.id, zoneName: zone.name, place: best.name, label: best.name, price, why: best.why || '' };
}

/** Full quote for a delivery. Pure: same inputs and same prices.json give the same answer. */
export function quote(P, d) {
  const pickup = locate(P, d.pickupZone, d.pickupAddress);
  const dropoff = locate(P, d.dropoffZone, d.dropoffAddress);
  if (!pickup || !dropoff) return { covered: false, total: null, review: false, lines: [], reasons: [] };

  const lines = [];
  const reasons = [];
  const ends = [pickup, dropoff];
  for (const e of ends) {
    if (e.price === 'check') reasons.push(`The price for "${e.label}" (${e.zoneName}) is confirmed by Falcon Deliveries before you pay.`);
  }

  const numbers = ends.map(e => e.price).filter(p => Number.isInteger(p));
  let base = null;
  if (numbers.length === 2) {
    base = Math.max(...numbers);
    const far = numbers[0] >= numbers[1] ? pickup : dropoff;
    lines.push({ kind: 'base', label: far === dropoff ? `Delivery to ${dropoff.label}` : `Delivery from ${pickup.label}`, amount: base });
  }

  const S = P.surcharges || {};
  const wanted = [
    ['express', d.urgency === 'express', S.express],
    ['fragile', Boolean(d.fragile), S.fragile],
    ['bulky', Boolean(d.bulky), S.bulky],
    ['weather', Boolean(S.weather?.active), S.weather]
  ];
  for (const [kind, on, rule] of wanted) {
    if (!on || !rule) continue;
    if (Number.isInteger(rule.amount)) lines.push({ kind, label: rule.label, amount: rule.amount });
    else reasons.push(`The extra for "${rule.label}" is confirmed by Falcon Deliveries before you pay.`);
  }

  const review = reasons.length > 0 || base === null;
  const total = base === null ? null : lines.reduce((sum, l) => sum + l.amount, 0);
  return { covered: true, total, review, lines, reasons, pickup, dropoff };
}

/** Standard zone-to-zone price for the zone picker, before addresses are known. */
export function routePrice(P, from, to) {
  const a = zoneOf(P, from);
  const b = zoneOf(P, to);
  return a && b ? Math.max(a.price, b.price) : null;
}

/** Every place whose name or phrase appears in free text, for the rider's price chat. */
export function findPlaces(P, text) {
  const t = norm(text);
  return P.places
    .map(p => {
      const m = p.match.filter(x => hasPhrase(t, x)).sort((a, b) => norm(b).length - norm(a).length)[0];
      return m ? { place: p, phrase: m } : null;
    })
    .filter(Boolean);
}
