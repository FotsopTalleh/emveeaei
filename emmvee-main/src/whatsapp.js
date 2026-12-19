import { PAY_ON_CONFIRM, STORE_CONFIG } from './config/store';
import { prettyPhone } from './phone';
import { BY_ID, COLORS, money, tierInfo, unitPrice } from './data/products';

/**
 * WhatsApp messaging: every message the site sends to the seller is written here, so orders,
 * product questions and order follow-ups all reach the seller in the same structured shape.
 * Links use wa.me, which opens the WhatsApp app on phones and WhatsApp Web on computers.
 */
export const waLink = text => `https://wa.me/${STORE_CONFIG.sellerWhatsApp}?text=${encodeURIComponent(text)}`;

export const openWhatsApp = text => window.open(waLink(text), '_blank', 'noopener,noreferrer');

/** "Is this in stock?" message from the product view. */
export function productEnquiry(p, { c, size, tier }) {
  const quality = p.qualities?.length > 1 ? tierInfo(p, tier)?.[1] : null;
  return [
    `Hello ${STORE_CONFIG.brandName}, I'm interested in this piece:`,
    '',
    `• ${p.name}`,
    `• Colour: ${COLORS[c]?.[0] || c}`,
    `• Size: ${size}`,
    quality ? `• Quality: ${quality}` : null,
    `• Price: ${money(unitPrice(p, tier))}`,
    '',
    'Is it available? How soon can it be delivered?',
    STORE_CONFIG.siteUrl ? `(Seen on ${STORE_CONFIG.siteUrl})` : null
  ]
    .filter(line => line !== null)
    .join('\n');
}

/** Follow-up on an order sent earlier (from the bag's "Recent orders"). */
export function orderFollowUp(order) {
  return [
    `Hello ${STORE_CONFIG.brandName}, I'm following up on my order ${order.ref}`,
    `(placed ${new Date(order.at).toLocaleDateString('en-GB')}, ${order.count} item${order.count === 1 ? '' : 's'}, ${money(order.total)}).`,
    '',
    'Could you tell me where it is and when it will be delivered?'
  ].join('\n');
}

/**
 * "I'd like to order" message for the Confirm via Seller checkout. Opens straight away: any detail the
 * buyer hasn't filled in is simply left out, and the seller sorts it out in the chat.
 */
export function orderMessage({ orderRef, customer = {}, items = [], total = 0, delivery = {}, shipping, paymentMethod }) {
  const lines = items.map(x => {
    const p = BY_ID[x.id];
    if (!p) return null;
    const quality = p.qualities?.length > 1 ? tierInfo(p, x.tier)?.[1] : null;
    const detail = [COLORS[x.c]?.[0] || x.c, x.size ? `Size ${x.size}` : null, quality].filter(Boolean).join(', ');
    return `• ${x.qty}x ${p.name}${detail ? ` (${detail})` : ''}: ${money(unitPrice(p, x.tier) * x.qty)}`;
  });
  const trim = v => String(v || '').trim();
  const where = [shipping?.label, trim(customer.city), trim(customer.address)].filter(Boolean).join(', ');
  const pay = PAY_ON_CONFIRM.find(m => m.id === paymentMethod)?.label;
  const fee = shipping && shipping.fee ? money(shipping.fee) : null;
  return [
    `Hello ${STORE_CONFIG.brandName}, I'd like to order:`,
    '',
    ...lines.filter(Boolean),
    '',
    `Total: ${money(total + (shipping?.fee || 0))}${fee ? ` (with ${fee} delivery)` : ' + delivery'}`,
    where ? `Delivery: ${where}` : null,
    pay ? `I'll pay with: ${pay}, once you confirm` : null,
    trim(customer.fullName) ? `Name: ${trim(customer.fullName)}` : null,
    trim(customer.phone) ? `Phone: ${prettyPhone(customer.phone)}` : null,
    trim(customer.notes) ? `Notes: ${trim(customer.notes)}` : null,
    orderRef ? `Order ref: ${orderRef}` : null,
    '',
    'Is everything available? When can it be delivered?',
    STORE_CONFIG.siteUrl ? `(Ordered on ${STORE_CONFIG.siteUrl})` : null
  ]
    .filter(line => line !== null)
    .join('\n');
}
