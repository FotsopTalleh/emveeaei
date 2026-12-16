/**
 * Store & checkout configuration.
 * Override any value via Vite environment variables (VITE_*) or edit the defaults here.
 */
const env = import.meta.env;

export const STORE_CONFIG = {
  brandName: 'EmmVee-Aei Clothing',
  collectionName: 'Footprints 2.0',
  currency: 'XAF',

  // Seller contact endpoints for the Untrusted (first-time buyer) direct order flow.
  // Replace these defaults with your real seller email & WhatsApp number (international format, digits only).
  sellerEmail: env.VITE_SELLER_EMAIL || 'emmveeaei@gmail.com',
  sellerWhatsApp: (env.VITE_SELLER_WHATSAPP || '237678773013').replace(/\D/g, ''),

  // Optional: server / Formspree / email API endpoint that accepts a POST JSON payload
  // { orderRef, subject, text, customer, items, total, currency }.
  // When empty, the browser opens a structured mailto: draft for the buyer to send directly.
  orderEmailEndpoint: env.VITE_ORDER_EMAIL_ENDPOINT || '',

  // Groundwork for the Trusted (online payment) checkout flow.
  // Pick a gateway later (e.g. NotchPay, CinetPay, Fapshi, Campay, Paystack, Stripe) and point
  // apiEndpoint at your backend session-init route (or set publicKey if using a client SDK).
  // The backend must recompute prices from product ids: never charge the total the browser sends.
  paymentGateway: {
    provider: env.VITE_PAYMENT_PROVIDER || 'unconfigured',
    apiEndpoint: env.VITE_PAYMENT_API_URL || '',
    publicKey: env.VITE_PAYMENT_PUBLIC_KEY || '',
    callbackUrl: typeof window !== 'undefined' ? `${window.location.origin}/?payment=callback` : ''
  },

  // Site address used in WhatsApp product enquiries. Defaults to wherever the site is served from.
  siteUrl: env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')
};

/**
 * How a "Confirm via Seller" buyer plans to pay once the seller has confirmed stock and delivery.
 * The seller sends the payment details on WhatsApp; nothing is charged on the site.
 */
export const PAY_ON_CONFIRM = [
  { id: 'mtn', label: 'MTN Mobile Money', hint: 'Seller sends the MoMo number on WhatsApp' },
  { id: 'orange', label: 'Orange Money', hint: 'Seller sends the Orange Money number on WhatsApp' },
  { id: 'cod', label: 'Cash on delivery', hint: 'Pay the rider when your order arrives', only: ['home'] }
];

/**
 * Delivery service.
 * - fee: a number in FCFA, 0 for free, or null when the seller quotes it after the order (shown as "To confirm").
 * - eta: short text such as '24–48 h'. Leave empty to hide it.
 * SET THE REAL FEES AND TIMES HERE before launch: the defaults quote nothing rather than guess.
 */
export const DELIVERY_METHODS = [
  { id: 'home', label: 'Home delivery', hint: 'A rider brings it to your door' },
  { id: 'agency', label: 'Travel agency', hint: 'Other towns: sent by bus, you collect at the agency' },
  // Shown only when a pickup point is set (VITE_PICKUP_POINT), e.g. "EmmVee studio, Molyko, Buea".
  { id: 'pickup', label: 'Pick up', hint: env.VITE_PICKUP_POINT || '', fee: 0 }
].filter(m => m.id !== 'pickup' || m.hint);

export const DELIVERY_ZONES = [
  { id: 'douala', label: 'Douala', fee: null, eta: '' },
  { id: 'yaounde', label: 'Yaoundé', fee: null, eta: '' },
  { id: 'buea', label: 'Buea', fee: null, eta: '' },
  { id: 'limbe', label: 'Limbe', fee: null, eta: '' },
  { id: 'bamenda', label: 'Bamenda', fee: null, eta: '' }
];

// Agency shipping: the bus company's fee is usually paid by the buyer on collection.
export const AGENCY_FEE = { fee: null, eta: '', note: 'Agency fee paid on collection' };

/** Fee and timing for a delivery choice. `fee` stays null when the seller has to quote it. */
export function deliveryQuote(method, zoneId) {
  if (method === 'pickup') return { fee: 0, eta: '', label: 'Pick up' };
  if (method === 'agency') return { ...AGENCY_FEE, label: 'Travel agency' };
  const zone = DELIVERY_ZONES.find(z => z.id === zoneId);
  if (!zone) return { fee: null, eta: '', label: 'Home delivery' };
  return { fee: zone.fee, eta: zone.eta, label: `Home delivery · ${zone.label}` };
}
