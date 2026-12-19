import { PAY_ON_CONFIRM, STORE_CONFIG, deliveryQuote } from '../config/store';
import { BY_ID, COLORS, money, tierInfo, unitPrice } from '../data/products';
import { waLink } from '../whatsapp';
import { prettyPhone } from '../phone';

/**
 * Payment gateway groundwork for the Trusted online checkout flow.
 * Supported Cameroon & international gateway adapters can be plugged in here once chosen.
 */
export const ONLINE_PAYMENT_METHODS = [
  { id: 'mtn', label: 'MTN MoMo', hint: 'Mobile Money (XAF)' },
  { id: 'orange', label: 'Orange Money', hint: 'Mobile Money (XAF)' },
  { id: 'card', label: 'Bank Card', hint: 'Visa / Mastercard' }
];

export const GATEWAY_PROVIDERS = [
  { id: 'notchpay', name: 'NotchPay', supports: ['mtn', 'orange', 'card'] },
  { id: 'cinetpay', name: 'CinetPay', supports: ['mtn', 'orange', 'card'] },
  { id: 'fapshi', name: 'Fapshi', supports: ['mtn', 'orange'] },
  { id: 'paystack', name: 'Paystack / Stripe', supports: ['card'] }
];

export function buildOrderReference() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `EMV-${ymd}-${rand}`;
}

export function normalizeOrderItems(items) {
  return items.map(item => {
    const product = BY_ID[item.id];
    const tier = product?.qualities?.length > 1 ? tierInfo(product, item.tier)?.[1] : null;
    const price = unitPrice(product, item.tier);
    return {
      id: item.id,
      name: product?.name || item.id,
      color: COLORS[item.c]?.[0] || item.c,
      size: item.size,
      quality: tier || tierInfo(product, item.tier)?.[1] || 'Standard',
      qty: item.qty,
      unitPrice: price,
      lineTotal: price * item.qty
    };
  });
}

/** Delivery choice → what the buyer pays for it. `fee` stays null while the seller still has to quote it. */
export function summarizeDelivery(delivery = {}) {
  const quote = deliveryQuote(delivery.method, delivery.zone);
  const feeText = quote.fee === null ? quote.note || 'To confirm with seller' : quote.fee === 0 ? 'Free' : money(quote.fee);
  return { ...quote, feeText };
}

/** Items subtotal plus the delivery fee when it is known. */
export const orderTotal = (subtotal, delivery) => subtotal + (summarizeDelivery(delivery).fee || 0);

export function buildOrderPayload({ orderRef, flow, customer, items, total, paymentMethod, delivery }) {
  const shipping = summarizeDelivery(delivery);
  return {
    orderRef,
    flow, // 'trusted' | 'untrusted'
    currency: STORE_CONFIG.currency,
    subtotal: total,
    total: orderTotal(total, delivery),
    paymentMethod: flow === 'trusted' ? paymentMethod : `on-confirmation:${paymentMethod || 'unspecified'}`,
    delivery: {
      method: delivery?.method || '',
      zone: delivery?.zone || '',
      label: shipping.label,
      fee: shipping.fee,
      eta: shipping.eta || ''
    },
    customer: {
      fullName: customer.fullName.trim(),
      phone: customer.phone ? `+${customer.phone.replace(/\D/g, '')}` : '', // international format, +237…
      email: customer.email.trim(),
      city: customer.city.trim(),
      address: customer.address.trim(),
      notes: customer.notes.trim()
    },
    items: normalizeOrderItems(items),
    createdAt: new Date().toISOString()
  };
}

/**
 * Initiates an online payment session for Trusted checkout.
 * - When `STORE_CONFIG.paymentGateway.apiEndpoint` is configured, POSTs the order payload and
 *   redirects if the backend returns a `checkoutUrl` / `authorization_url` / `payment_url`.
 * - Until a gateway backend is wired up, returns a structured `unconfigured` result with the
 *   prepared payload so the UI can explain next steps honestly and never fake a charge.
 */
export async function initiateOnlinePayment(payload) {
  const { apiEndpoint, provider, callbackUrl } = STORE_CONFIG.paymentGateway;

  if (!apiEndpoint) {
    return {
      status: 'unconfigured',
      provider,
      payload,
      message: 'Online payment gateway is not connected yet. Your order payload is prepared and ready once a provider (NotchPay, CinetPay, Fapshi, or Card) is linked.'
    };
  }

  const res = await fetch(apiEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, provider, callbackUrl })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Payment gateway responded with ${res.status}`);
  }

  const data = await res.json();
  const redirectUrl = data.checkoutUrl || data.authorization_url || data.payment_url || data.url;
  return {
    status: redirectUrl ? 'redirect' : 'created',
    redirectUrl,
    reference: data.reference || payload.orderRef,
    data
  };
}

/**
 * Formats a structured order summary for both Email and WhatsApp (Untrusted / First-time buyer flow).
 */
export function formatStructuredOrder({ orderRef, customer, items, total, delivery, paymentMethod }) {
  const lines = normalizeOrderItems(items);
  const shipping = summarizeDelivery(delivery);
  const grand = orderTotal(total, delivery);
  const payLabel = PAY_ON_CONFIRM.find(m => m.id === paymentMethod)?.label;
  const itemLines = lines.map((line, idx) => {
    const detailParts = [line.color, `Size ${line.size}`, line.quality].filter(Boolean).join(' · ');
    return `${idx + 1}. ${line.qty}x ${line.name} (${detailParts}), ${money(line.unitPrice)} each = ${money(line.lineTotal)}`;
  });

  const subject = `[EmmVee Order ${orderRef}] ${customer.fullName.trim()} · ${money(grand)}`;

  const sections = [
    `NEW ORDER: ${STORE_CONFIG.brandName} (${STORE_CONFIG.collectionName})`,
    `Order Reference: ${orderRef}`,
    `Checkout Type: First-Time Buyer / Direct Confirmation (Pay after seller confirmation)`,
    '',
    '--- BUYER INFORMATION ---',
    `Full Name: ${customer.fullName.trim()}`,
    `Phone / WhatsApp: ${prettyPhone(customer.phone)}`,
    customer.email.trim() ? `Email: ${customer.email.trim()}` : null,
    customer.city.trim() ? `City / Town: ${customer.city.trim()}` : null,
    delivery?.method === 'pickup' ? null : `${delivery?.method === 'agency' ? 'Agency / collection point' : 'Delivery Address'}: ${customer.address.trim()}`,
    customer.notes.trim() ? `Notes: ${customer.notes.trim()}` : null,
    '',
    '--- DELIVERY ---',
    `Method: ${shipping.label}`,
    `Delivery fee: ${shipping.feeText}`,
    shipping.eta ? `Estimated time: ${shipping.eta}` : null,
    '',
    '--- PAYMENT ---',
    `I will pay with: ${payLabel || 'To agree with seller'}`,
    '',
    '--- ITEMS TO BUY ---',
    ...itemLines,
    '',
    `Items subtotal: ${money(total)}`,
    shipping.fee ? `Delivery: ${money(shipping.fee)}` : null,
    `ORDER TOTAL: ${money(grand)}${shipping.fee === null ? (delivery?.method === 'agency' ? ' + agency fee on collection' : ' + delivery (to confirm)') : ''}`,
    '-------------------------',
    'Please confirm availability and delivery details with me.'
  ].filter(line => line !== null);

  const text = sections.join('\n');
  const mailtoUrl = `mailto:${encodeURIComponent(STORE_CONFIG.sellerEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  const whatsappUrl = waLink(text);

  return { subject, text, mailtoUrl, whatsappUrl };
}

/**
 * Sends the structured order email via an optional configured endpoint (e.g. Formspree / backend API),
 * or falls back cleanly to opening the buyer's structured `mailto:` draft.
 */
export async function submitUntrustedEmailOrder({ orderRef, customer, items, total, delivery, paymentMethod }) {
  const formatted = formatStructuredOrder({ orderRef, customer, items, total, delivery, paymentMethod });
  const endpoint = STORE_CONFIG.orderEmailEndpoint;

  if (!endpoint) {
    return { mode: 'mailto', ...formatted };
  }

  const payload = {
    ...buildOrderPayload({ orderRef, flow: 'untrusted', customer, items, total, delivery, paymentMethod }),
    subject: formatted.subject,
    message: formatted.text,
    to: STORE_CONFIG.sellerEmail
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error(`Could not send email automatically (${res.status}). Use the Email Draft option instead.`);
  }

  return { mode: 'api', ...formatted };
}
