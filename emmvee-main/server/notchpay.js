// Notch Pay: card payments (Visa / Mastercard, debit or credit) on Notch Pay's hosted page.
// Fapshi takes Mobile Money only, so cards go through Notch Pay. Docs: https://developer.notchpay.co
import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.notchpay.co'; // the same host serves sandbox (pk_test. keys) and live

// Notch Pay statuses mapped to the ones the payments table uses (Fapshi's).
const STATUS = {
  complete: 'SUCCESSFUL',
  failed: 'FAILED',
  canceled: 'FAILED',
  rejected: 'FAILED',
  abandoned: 'FAILED',
  expired: 'EXPIRED',
  pending: 'PENDING',
  processing: 'PENDING',
  incomplete: 'PENDING'
};
export const notchStatus = s => STATUS[String(s || '').toLowerCase()] || null;

const CARD = /card|visa|master/i;
const SLUG = /^[a-z][a-z0-9._-]*$/i;

/**
 * publicKey: from business.notchpay.co > Settings > API Keys (pk_test.… in sandbox).
 * hashKey: the webhook hash key from the same page, used to check webhook signatures.
 * Notch Pay only takes cards here (Mobile Money goes through Fapshi), so its page is locked to the card
 * channel: see cardChannel().
 */
export function notchpay({ publicKey, hashKey }) {
  const call = async (method, path, body) => {
    const res = await fetch(API + path, {
      method,
      headers: { authorization: publicKey, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(`Notch Pay ${res.status}: ${data.message || 'error'}`);
      err.status = res.status;
      throw err;
    }
    return data;
  };
  return {
    /**
     * The card channel, from GET /channels: { id, active, min } or null when none is listed.
     * Checked live against Notch Pay (sandbox key): the card channel is listed for every country ("*"),
     * so the list is read without a country filter; `active` is false until Notch Pay switches cards on
     * for the account, and `min_amount` is the smallest card payment (1 000 FCFA).
     */
    async cardChannel() {
      const r = await call('GET', '/channels');
      const list = [r.items, r.data, r.channels, r.data?.items, r].find(Array.isArray) || [];
      for (const c of list) {
        if (!c || typeof c !== 'object') continue;
        const words = [c.id, c.slug, c.code, c.channel, c.name, c.type, c.category].filter(v => typeof v === 'string').join(' ');
        if (!CARD.test(words)) continue;
        const id = [c.id, c.slug, c.code, c.channel].find(v => typeof v === 'string' && SLUG.test(v));
        if (id) return { id, active: c.active === true || c.active === 1, min: Number(c.min_amount) || 0 };
      }
      return null;
    },
    /** Starts a hosted payment. Returns { link, reference }: reference is Notch Pay's own (trx.…), used to verify. */
    async initiate({ amount, reference, callback, description, name, phone, channel }) {
      const r = await call('POST', '/payments', {
        amount,
        currency: 'XAF',
        reference,
        callback,
        description,
        customer: { name, phone },
        ...(channel ? { locked_channel: channel } : {})
      });
      if (!r.authorization_url) throw new Error('Notch Pay returned no payment link');
      return { link: r.authorization_url, reference: r.transaction?.reference || null };
    },
    /** { status: PENDING | SUCCESSFUL | FAILED | EXPIRED | null, amount, currency, sandbox } */
    async status(reference) {
      const t = (await call('GET', `/payments/${encodeURIComponent(reference)}`)).transaction || {};
      // Notch Pay sends sandbox as true when a payment is created and as 1 when it is read back.
      return { status: notchStatus(t.status), amount: Number(t.amount), currency: t.currency || null, sandbox: t.sandbox === true || Number(t.sandbox) === 1 };
    },
    /** Webhook check: x-notch-signature is the HMAC-SHA256 (hex) of the raw body with the hash key. */
    signed(raw, signature) {
      if (!hashKey) return false;
      const want = Buffer.from(createHmac('sha256', hashKey).update(raw).digest('hex'));
      const got = Buffer.from(String(signature || '').trim().toLowerCase());
      return got.length === want.length && timingSafeEqual(got, want);
    }
  };
}
