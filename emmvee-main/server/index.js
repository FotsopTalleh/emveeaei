// EmmVee deliveries API.
// Customers describe a delivery in the chat, pay first (Mobile Money through Fapshi, or a card through
// Notch Pay), and the paid job goes to the riders.
// A rider replies "OK" to take it (status: pending) and "Done" when delivered (status: done).
// Customers and riders follow the same job thread; both get push alerts when they allow them.
import http from 'node:http';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { fapshi, FINAL } from './fapshi.js';
import { notchpay } from './notchpay.js';
import { makePush } from './push.js';
import { NETWORK, networkOf } from './operator.js';
import { rules, quote, routePrice } from './pricing.js';
import * as priceChat from './price-chat.js';
import { makeMail } from './mail.js';

const env = process.env;
const here = file => fileURLToPath(new URL(file, import.meta.url));
const PORT = Number(env.PORT || 3071);
const SITE = (env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const MODE = ['sandbox', 'live'].includes(env.FAPSHI_MODE) && env.FAPSHI_API_USER && env.FAPSHI_API_KEY ? env.FAPSHI_MODE : 'test';
const pay = MODE === 'test' ? null : fapshi({ mode: MODE, apiUser: env.FAPSHI_API_USER, apiKey: env.FAPSHI_API_KEY });
// Direct pay (prompt on the customer's phone). Set FAPSHI_DIRECT=off to always use Fapshi's checkout page.
const DIRECT = env.FAPSHI_DIRECT !== 'off';
// Cards (Visa / Mastercard, debit or credit) go through Notch Pay: Fapshi takes Mobile Money only.
// Off (null) when Fapshi is live but Notch Pay has no keys yet, so customers never meet a fake card page.
const CARD_MODE =
  ['sandbox', 'live'].includes(env.NOTCHPAY_MODE) && env.NOTCHPAY_PUBLIC_KEY ? env.NOTCHPAY_MODE : MODE === 'test' ? 'test' : null;
const card = CARD_MODE === 'sandbox' || CARD_MODE === 'live' ? notchpay({ publicKey: env.NOTCHPAY_PUBLIC_KEY, hashKey: env.NOTCHPAY_HASH_KEY }) : null;
if (CARD_MODE === 'live' && /^pk_test[._]/.test(String(env.NOTCHPAY_PUBLIC_KEY)))
  console.warn('[card] NOTCHPAY_MODE=live but NOTCHPAY_PUBLIC_KEY is a sandbox key (pk_test.): card payments will not be real money');
const FAIL_TEST_NUMBERS = new Set(['670000001', '670000003', '650000001', '690000001', '690000003', '656000001']);
const push = makePush({ publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT || 'mailto:emmveeaei@gmail.com' });
const db = openDb(env.DB_PATH || here('./data/emmvee.db'));
const mail = makeMail(env);
// Records are deleted this many days after a delivery is done (once its receipt is emailed) or abandoned unpaid.
const KEEP_DAYS = Number(env.KEEP_DAYS || 30);

// ---------- small helpers ----------
const now = () => Date.now();
const sha = s => createHash('sha256').update(String(s)).digest('hex');
const secret = (bytes = 18) => randomBytes(bytes).toString('base64url');
const sameSecret = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 symbols, no 0/O/1/I
const newJobId = () => `D-${[...randomBytes(6)].map(b => ALPHA[b % 32]).join('')}`;
const fcfa = n => `${Number(n).toLocaleString('en-US').replace(/,/g, ' ')} FCFA`;
const pretty = p => {
  const all = String(p || '');
  if (/^237\d{9}$/.test(all)) {
    const d = all.slice(3);
    return `+237 ${d[0]} ${d.slice(1, 3)} ${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}`;
  }
  return /^\d{8,15}$/.test(all) ? `+${all}` : all; // a number from abroad, stored with its country code
};

// Prices live in prices.json (see pricing.js). It is re-read when the file changes, so edits need no restart.
const prices = () => rules();
const town = id => prices().zones.find(z => z.id === id)?.name || id;
const priceLines = j => (j.price_lines ? JSON.parse(j.price_lines) : null);
// The parts of a delivery that set its price, read from the request body.
const quoteInput = b => ({
  pickupZone: String(b.pickup?.zone || ''),
  pickupAddress: String(b.pickup?.address || '').slice(0, 200),
  dropoffZone: String(b.dropoff?.zone || ''),
  dropoffAddress: String(b.dropoff?.address || '').slice(0, 200),
  urgency: b.urgency === 'express' ? 'express' : 'normal',
  fragile: b.fragile === true,
  bulky: b.bulky === true
});

// Phone numbers are stored as digits with the country code and no "+".
// Cameroon: 9 digits starting with 6 (mobile) or 2 (landline), with or without 237 / +237 / 00237.
// Other countries (a sender abroad, picked in the site's country list): country code + number, 8 to 15
// digits in all (the international E.164 limit), first digit not 0.
function phone(v) {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (/^[62]\d{8}$/.test(d)) return `237${d}`; // typed without the country code: Cameroon
  if (d.startsWith('237')) return /^237[62]\d{8}$/.test(d) ? d : null;
  return /^[1-9]\d{7,14}$/.test(d) ? d : null;
}
// Mobile Money (Fapshi) only works on Cameroon numbers: their 9 local digits, or null.
const cameroonLocal = full => (full && /^237\d{9}$/.test(full) ? full.slice(3) : null);
const text = (v, max, min = 1) => {
  // eslint-disable-next-line no-control-regex
  const s = String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  return s.length >= min && s.length <= max ? s : null;
};

// In-memory rate limits: plenty for one small server.
const hits = new Map();
function limited(key, max, windowMs) {
  const t = now();
  const recent = (hits.get(key) || []).filter(x => t - x < windowMs);
  const over = recent.length >= max;
  if (!over) recent.push(t);
  hits.set(key, recent);
  return over;
}
setInterval(() => {
  const t = now();
  for (const [k, list] of hits) if (!list.some(x => t - x < 3_600_000)) hits.delete(k);
}, 600_000).unref();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const send = (res, status, data, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
};
async function readRaw(req, max = 16_384) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > max) throw new HttpError(413, 'Too much data.');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
async function readBody(req, max = 16_384) {
  const raw = (await readRaw(req, max)).toString('utf8');
  if (!raw) return {};
  try {
    if ((req.headers['content-type'] || '').includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Could not read the request.');
  }
}
const clientIp = req => req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown';

// ---------- data access ----------
const q = {
  job: db.prepare('SELECT * FROM jobs WHERE id = ?'),
  rider: db.prepare('SELECT * FROM riders WHERE id = ?'),
  riderByKey: db.prepare('SELECT * FROM riders WHERE key_hash = ? AND active = 1'),
  activeRiders: db.prepare('SELECT * FROM riders WHERE active = 1'),
  messages: db.prepare('SELECT id, sender, text, created_at AS at FROM messages WHERE job_id = ? AND id > ? ORDER BY id LIMIT 300'),
  lastMessage: db.prepare('SELECT id, sender, text, created_at AS at FROM messages WHERE job_id = ? ORDER BY id DESC LIMIT 1'),
  addMessage: db.prepare('INSERT INTO messages (job_id, sender, text, created_at) VALUES (?, ?, ?, ?)'),
  payment: db.prepare('SELECT * FROM payments WHERE external_id = ?'),
  paymentByTrans: db.prepare('SELECT * FROM payments WHERE trans_id = ?'),
  openPayment: db.prepare("SELECT * FROM payments WHERE job_id = ? AND status IN ('CREATED', 'PENDING') ORDER BY created_at DESC LIMIT 1"),
  openOfKind: db.prepare("SELECT * FROM payments WHERE job_id = ? AND kind = ? AND status IN ('CREATED', 'PENDING') ORDER BY created_at DESC LIMIT 1"),
  setPaymentStatus: db.prepare('UPDATE payments SET status = ? WHERE external_id = ?'),
  checkedPayment: db.prepare('UPDATE payments SET checked_at = ? WHERE external_id = ?')
};
const say = (jobId, sender, msg) => q.addMessage.run(jobId, sender, msg, now());

function jobView(j, { riderId = null, customer = false } = {}) {
  const rider = j.rider_id ? q.rider.get(j.rider_id) : null;
  // A rider only sees phone numbers once the job is theirs.
  const showPhones = customer || (riderId && j.rider_id === riderId);
  return {
    id: j.id,
    status: j.status,
    test: Boolean(j.test),
    item: j.item,
    pickup: { zone: j.pickup_zone, town: town(j.pickup_zone), address: j.pickup_address },
    dropoff: { zone: j.dropoff_zone, town: town(j.dropoff_zone), address: j.dropoff_address },
    sender: { name: j.sender_name, phone: showPhones ? j.sender_phone : null },
    recipient: { name: j.recipient_name, phone: showPhones ? j.recipient_phone : null },
    notes: j.notes,
    price: j.price,
    parcel: { urgency: j.urgency || 'normal', fragile: Boolean(j.fragile), bulky: Boolean(j.bulky) },
    pricing: { review: Boolean(j.price_review), lines: priceLines(j) },
    currency: 'XAF',
    rider: rider ? { name: rider.name, phone: customer && rider.phone ? rider.phone : null } : null,
    mine: riderId ? j.rider_id === riderId : undefined,
    createdAt: j.created_at,
    paidAt: j.paid_at,
    acceptedAt: j.accepted_at,
    doneAt: j.done_at
  };
}

function customerJob(req, id) {
  const j = q.job.get(id);
  const token = req.headers['x-job-token'];
  if (!j || !token || !sameSecret(sha(token), j.token_hash)) throw new HttpError(404, 'Delivery not found.');
  return j;
}
function riderFrom(req) {
  const key = req.headers['x-rider-key'];
  const r = key ? q.riderByKey.get(sha(key)) : null;
  if (!r) throw new HttpError(401, 'You are signed out. Sign in again with a code.');
  return r;
}

// ---------- rider sign-in with an email code ----------
// One address for the rider: /rider. The rider asks for a code; a 6-digit code goes to the business inbox
// (RIDER_LOGIN_EMAIL, else BUSINESS_EMAIL), the owner passes it on, and the rider types it in. The code only
// works on the phone that asked for it (a nonce it keeps), for 10 minutes, once, with 5 tries. Signing in
// gives that phone a new key and signs out any other phone (old private links stop working too).
const OTP_MINUTES = 10;
const OTP_TRIES = 5;
let otp = null; // { riderId, nonceHash, codeHash, expires, tries }
const loginRider = () => {
  const active = q.activeRiders.all();
  return active.length === 1 ? active[0] : null;
};
const maskEmail = e => String(e).replace(/^(.{2})[^@]*(@.*)$/, '$1•••$2');
const shortAgent = ua => {
  const s = String(ua || '');
  const os = /Android[^;)]*/.exec(s)?.[0] || /iPhone OS [\d_]+/.exec(s)?.[0]?.replace(/_/g, '.') || /Windows NT [\d.]+|Mac OS X [\d_]+/.exec(s)?.[0]?.replace(/_/g, '.') || 'unknown device';
  const browser = /SamsungBrowser|Firefox|Edg|OPR|Chrome|Safari/.exec(s)?.[0] || 'browser';
  return `${browser} on ${os}`;
};

async function pushTo(subJson, payload, forget) {
  const result = await push.send(subJson, payload);
  if (result === 'gone') forget();
}
function alertRiders(j) {
  for (const r of q.activeRiders.all()) {
    if (!r.push) continue;
    pushTo(
      r.push,
      { title: `New delivery · ${fcfa(j.price)}`, body: `${town(j.pickup_zone)} → ${town(j.dropoff_zone)}: ${j.item}`, url: `/rider#job=${j.id}`, tag: j.id, icon: '/brand/falcon-rider-192.png' },
      () => db.prepare('UPDATE riders SET push = NULL WHERE id = ?').run(r.id)
    );
  }
}
function alertRidersPriceCheck(jobId) {
  for (const r of q.activeRiders.all()) {
    if (!r.push) continue;
    pushTo(r.push, { title: `Price check · ${jobId}`, body: 'A delivery needs a price from you before the customer can pay.', url: '/rider#prices', tag: `price-${jobId}`, icon: '/brand/falcon-rider-192.png' }, () =>
      db.prepare('UPDATE riders SET push = NULL WHERE id = ?').run(r.id)
    );
  }
}
function alertCustomer(j, body) {
  if (!j.customer_push) return;
  pushTo(j.customer_push, { title: `Falcon Deliveries · ${j.id}`, body, url: `/?delivery=${j.id}`, tag: j.id, icon: '/brand/falcon-rider-192.png' }, () =>
    db.prepare('UPDATE jobs SET customer_push = NULL WHERE id = ?').run(j.id)
  );
}
function alertRider(j, body) {
  const r = j.rider_id ? q.rider.get(j.rider_id) : null;
  if (!r?.push) return;
  pushTo(r.push, { title: `${j.id} · customer`, body, url: `/rider#job=${j.id}`, tag: j.id, icon: '/brand/falcon-rider-192.png' }, () =>
    db.prepare('UPDATE riders SET push = NULL WHERE id = ?').run(r.id)
  );
}

// ---------- payments ----------
const PROVIDER = { fapshi: 'Fapshi', notchpay: 'Notch Pay' };

function markPaid(jobId, amount, test, provider = 'fapshi') {
  const j = q.job.get(jobId);
  const where = `refund it from the ${PROVIDER[provider] || provider} dashboard`;
  if (j && j.status !== 'unpaid') console.warn(`[extra-payment] ${jobId} was already ${j.status}: another ${amount} XAF came in, ${where}`);
  if (j && j.status === 'unpaid' && amount < j.price) console.warn(`[short-payment] ${jobId}: ${amount} XAF paid, ${j.price} due. Not marked paid; ${where}`);
  if (!j || j.status !== 'unpaid' || amount < j.price) return;
  const done = db.prepare("UPDATE jobs SET status = 'paid', paid_at = ?, test = ? WHERE id = ? AND status = 'unpaid'").run(now(), test ? 1 : 0, jobId);
  if (done.changes !== 1) return;
  say(jobId, 'system', `Payment received: ${fcfa(j.price)}. Your delivery has gone to our riders. You'll see their reply here.`);
  console.log(`[paid] ${jobId} ${j.price} ${provider} ${test ? 'TEST' : 'live'}`);
  alertRiders(j);
}

function applyPayment(p, status, amount) {
  if (!['CREATED', 'PENDING', ...FINAL].includes(status) || status === p.status) return;
  q.setPaymentStatus.run(status, p.external_id);
  if (status === 'SUCCESSFUL') return markPaid(p.job_id, Number(amount ?? p.amount), p.mode !== 'live', p.provider); // test page or sandbox: no real money
  const j = q.job.get(p.job_id);
  if (j?.status === 'unpaid' && (status === 'FAILED' || status === 'EXPIRED')) {
    let msg;
    if (p.kind === 'direct') msg = `The payment request to ${pretty(p.phone)} was declined or not approved. Check the number and your balance, then try again.`;
    else if (p.kind === 'card')
      msg =
        status === 'EXPIRED'
          ? 'The card payment page expired. Tap Pay by card to try again.'
          : "The card payment didn't go through. Try the card again, another card, or pay with Mobile Money.";
    else msg = status === 'EXPIRED' ? 'The payment link expired. Tap Pay to try again.' : "The payment didn't go through. Tap Pay to try again.";
    say(p.job_id, 'system', msg);
  }
}

// Fapshi does not retry webhooks, so the status is also checked when the customer looks, and every minute.
// Card payments are checked the same way with Notch Pay. The webhooks only trigger a check: they are never trusted.
async function refreshPayment(p, force = false) {
  const api = p.provider === 'notchpay' ? card : pay;
  if (!api || p.mode === 'test' || !p.trans_id || FINAL.includes(p.status)) return;
  if (!force && p.checked_at && now() - p.checked_at < 10_000) return; // Fapshi: max 6 checks a minute per transaction
  q.checkedPayment.run(now(), p.external_id);
  if (p.provider === 'notchpay') {
    const s = await card.status(p.trans_id);
    if (s.status === 'SUCCESSFUL' && ((s.currency && s.currency !== 'XAF') || (p.mode === 'live' && s.sandbox))) {
      console.warn(`[card] ${p.job_id}: ${s.sandbox ? 'sandbox payment on a live setup' : `paid in ${s.currency}`}, not marked paid. Check it on the Notch Pay dashboard`);
      return;
    }
    return applyPayment(q.payment.get(p.external_id), s.status, s.amount);
  }
  const s = await pay.paymentStatus(p.trans_id);
  applyPayment(q.payment.get(p.external_id), s.status, s.amount);
}

// Notch Pay handles cards only (Mobile Money goes through Fapshi), so its page is locked to the card channel
// ("card" in Notch Pay's channel list). The list also says whether cards are switched on for the account
// (`active`) and the smallest card payment (1 000 FCFA): while cards are off, the Pay by card button is
// hidden and card payments are refused, never sent to an unlocked page. Checked every 10 minutes while
// off (so it turns on soon after Notch Pay activates cards) and every hour while on.
// NOTCHPAY_CHANNEL: set it to lock to another channel id by hand, or `none` to open the page unlocked.
const cards = { id: null, active: false, min: 0, at: 0, note: 'not checked yet' };
async function cardState(force = false) {
  if (!card) return cards;
  if (!force && cards.at && now() - cards.at < (cards.active ? 3_600_000 : 600_000)) return cards;
  cards.at = now();
  const set = String(env.NOTCHPAY_CHANNEL || '').trim();
  let found = null;
  try {
    found = await card.cardChannel();
  } catch (e) {
    cards.note = `channel list failed: ${e.message}`;
    console.warn(`[card] ${cards.note}`);
    return cards; // keep the last known state
  }
  const was = cards.active;
  if (set) Object.assign(cards, { id: set.toLowerCase() === 'none' ? null : set, active: true, min: found?.min || 0 });
  else Object.assign(cards, { id: found?.id || null, active: Boolean(found?.active), min: found?.min || 0 });
  cards.note = set
    ? `set by hand: ${cards.id ? `locked to ${cards.id}` : 'unlocked'}`
    : !found
      ? 'no card channel listed by Notch Pay'
      : found.active
        ? `card channel ${found.id} is on (from ${fcfa(found.min)})`
        : `card channel ${found.id} is not switched on for this account yet: ask Notch Pay to activate card payments`;
  if (was !== cards.active || !cards.active) console.log(`[card] ${cards.note}`);
  return cards;
}
if (card) cardState().catch(() => {});
// A live site never takes sandbox card payments: they would mark real deliveries paid with test money.
const SANDBOX_ON_LIVE = MODE === 'live' && CARD_MODE === 'sandbox';
if (SANDBOX_ON_LIVE) console.warn('[card] Fapshi is live but Notch Pay is in sandbox: the card button stays hidden. Set NOTCHPAY_MODE=live with the live public key.');
const cardsOn = () => CARD_MODE === 'test' || (Boolean(card) && cards.active && !SANDBOX_ON_LIVE);
const CARDS_OFF = "Card payments aren't available right now. Pay with MTN MoMo or Orange Money.";

// Card payment on Notch Pay's page (Visa / Mastercard). An open card link is reused for 2 hours
// (Notch Pay expires its payments after 3), so tapping Pay by card twice can't charge twice.
async function startCard(j) {
  const open = q.openOfKind.get(j.id, 'card');
  if (open?.link && now() - open.created_at < 2 * 3_600_000) return open.link;
  const externalId = `${j.id}-${randomBytes(5).toString('hex')}`;
  const insert = db.prepare(
    "INSERT INTO payments (external_id, job_id, trans_id, amount, mode, status, link, created_at, kind, provider) VALUES (?, ?, ?, ?, ?, 'CREATED', ?, ?, 'card', 'notchpay')"
  );
  if (CARD_MODE === 'test') {
    const link = `${SITE}/api/test-pay/${externalId}`;
    insert.run(externalId, j.id, null, j.price, 'test', link, now());
    return link;
  }
  const order = {
    amount: j.price,
    reference: externalId,
    callback: `${SITE}/?delivery=${j.id}`,
    description: `Falcon Deliveries ${j.id}: ${town(j.pickup_zone)} to ${town(j.dropoff_zone)}`,
    name: j.sender_name,
    phone: `+${j.sender_phone}`
  };
  const st = await cardState();
  if (!st.active || SANDBOX_ON_LIVE) throw new HttpError(400, CARDS_OFF);
  if (st.min && j.price < st.min) throw new HttpError(400, `Card payments start at ${fcfa(st.min)}. Pay this one with MTN MoMo or Orange Money.`);
  let r;
  try {
    r = await card.initiate({ ...order, channel: st.id });
  } catch (e) {
    if (e.status !== 422 || !st.id) throw e;
    // Notch Pay refused the card channel: cards were switched off. Hide the button until the next check.
    console.warn(`[card] Notch Pay refused channel ${st.id} (${e.message}): card payments off until the next check`);
    Object.assign(cards, { active: false, at: now(), note: `channel ${st.id} refused by Notch Pay` });
    throw new HttpError(400, CARDS_OFF);
  }
  insert.run(externalId, j.id, r.reference || externalId, j.price, CARD_MODE, r.link, now());
  return r.link;
}

async function startPayment(j) {
  // Reuse a link that is still open, so tapping Pay twice can't charge twice.
  const open = q.openOfKind.get(j.id, 'link');
  if (open && open.link && now() - open.created_at < 23 * 3_600_000) return open.link;
  const externalId = `${j.id}-${secret(6)}`;
  const at = now();
  if (MODE === 'test') {
    const link = `${SITE}/api/test-pay/${externalId}`;
    db.prepare('INSERT INTO payments (external_id, job_id, amount, mode, status, link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(externalId, j.id, j.price, 'test', 'CREATED', link, at);
    return link;
  }
  const r = await pay.initiatePay({
    amount: j.price,
    redirectUrl: `${SITE}/?delivery=${j.id}`,
    userId: j.id,
    externalId,
    message: `Falcon Deliveries ${j.id}: ${town(j.pickup_zone)} to ${town(j.dropoff_zone)}`
  });
  db.prepare('INSERT INTO payments (external_id, job_id, trans_id, amount, mode, status, link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    externalId,
    j.id,
    r.transId,
    j.price,
    MODE,
    'CREATED',
    r.link,
    at
  );
  return r.link;
}

// Sends the payment prompt to the customer's phone. Returns null when direct pay isn't available,
// so the caller can fall back to Fapshi's checkout page.
async function startDirect(j, local9) {
  const network = networkOf(local9);
  const recent = db.prepare("SELECT * FROM payments WHERE job_id = ? AND kind = 'direct' AND status IN ('CREATED', 'PENDING') ORDER BY created_at DESC LIMIT 1").get(j.id);
  if (recent && now() - recent.created_at < 120_000) {
    if (recent.phone === `237${local9}`) return { waiting: true };
    throw new HttpError(409, `We're still waiting for the approval on ${pretty(recent.phone)}. Approve it there, or try another number in 2 minutes.`);
  }
  const externalId = `${j.id}-${secret(6)}`;
  let transId = null;
  if (MODE === 'test') {
    // No Fapshi: pretend the customer approves (or declines, for Fapshi's failure test numbers) after a few seconds.
    setTimeout(() => {
      const p = q.payment.get(externalId);
      if (p) applyPayment(p, FAIL_TEST_NUMBERS.has(local9) ? 'FAILED' : 'SUCCESSFUL', p.amount);
    }, 6000).unref();
  } else {
    try {
      const r = await pay.directPay({ amount: j.price, phone: local9, name: j.sender_name, userId: j.id, externalId, message: `Falcon Deliveries ${j.id}` });
      transId = r.transId;
    } catch (e) {
      console.error('[direct]', j.id, e.message);
      if ([401, 403, 404].includes(e.status)) return null; // not switched on for this account: use the checkout page
      if (e.status && e.status < 500) throw new HttpError(400, `Fapshi couldn't send the request to ${pretty('237' + local9)}. Check the number, or pay on Fapshi's page.`);
      throw new HttpError(502, "We couldn't reach the payment service. Check your phone for a request before trying again.");
    }
  }
  db.prepare("INSERT INTO payments (external_id, job_id, trans_id, amount, mode, status, link, created_at, kind, phone) VALUES (?, ?, ?, ?, ?, 'PENDING', NULL, ?, 'direct', ?)").run(
    externalId,
    j.id,
    transId,
    j.price,
    MODE,
    now(),
    `237${local9}`
  );
  say(j.id, 'system', `We sent a payment request of ${fcfa(j.price)} to ${pretty('237' + local9)}${network ? ` (${NETWORK[network]})` : ''}. Approve it on your phone with your PIN.`);
  return { waiting: true };
}

setInterval(async () => {
  if (!pay && !card) return;
  const due = db
    .prepare("SELECT p.* FROM payments p JOIN jobs j ON j.id = p.job_id WHERE p.status IN ('CREATED', 'PENDING') AND p.mode != 'test' AND p.trans_id IS NOT NULL AND p.created_at > ? AND j.status = 'unpaid'")
    .all(now() - 25 * 3_600_000);
  for (const p of due) await refreshPayment(p).catch(e => console.error('[reconcile]', p.external_id, e.message));
}, 60_000).unref();

// ---------- rider replies ----------
const OK_WORDS = new Set(['ok', 'okay', 'oki', 'k', 'yes', 'oui', 'accept', 'accepted', "i'll take it"]);
const DONE_WORDS = new Set(['done', 'delivered', 'finished', 'fini', 'livré', 'livre']);
const keyword = s => s.toLowerCase().replace(/[.!\s]+$/g, '').trim();

function riderSays(r, j, msg) {
  const word = keyword(msg);
  if (j.status === 'paid' && !j.rider_id) {
    if (!OK_WORDS.has(word)) throw new HttpError(409, 'Reply OK to take this job first.');
    const took = db.prepare("UPDATE jobs SET status = 'pending', rider_id = ?, accepted_at = ? WHERE id = ? AND status = 'paid' AND rider_id IS NULL").run(r.id, now(), j.id);
    if (took.changes !== 1) throw new HttpError(409, 'Another rider already took this job.');
    say(j.id, 'rider', msg);
    say(j.id, 'system', `${r.name} took the job. Status: Pending.`);
    alertCustomer(j, `${r.name} replied "${msg}". Your delivery is pending: the rider is on it.`);
    return;
  }
  if (j.rider_id !== r.id) throw new HttpError(403, 'This job belongs to another rider.');
  if (j.status === 'done') throw new HttpError(409, 'This job is already done.');
  if (j.status !== 'pending') throw new HttpError(409, 'This job is not open.');
  say(j.id, 'rider', msg);
  if (DONE_WORDS.has(word)) {
    db.prepare("UPDATE jobs SET status = 'done', done_at = ? WHERE id = ? AND status = 'pending'").run(now(), j.id);
    say(j.id, 'system', 'Delivered. Status: Done.');
    alertCustomer(j, `${r.name}: "${msg}". Your delivery is done.`);
    sendReceipts();
  } else {
    alertCustomer(j, `${r.name}: ${msg}`);
  }
}

// ---------- completion receipts and clean-up ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const when = t => (t ? new Date(t).toLocaleString('en-GB', { timeZone: 'Africa/Douala', dateStyle: 'medium', timeStyle: 'short' }) : '-');

function receipt(j) {
  const rider = j.rider_id ? q.rider.get(j.rider_id) : null;
  const paid = db.prepare("SELECT * FROM payments WHERE job_id = ? AND status = 'SUCCESSFUL' ORDER BY created_at DESC LIMIT 1").get(j.id);
  const chat = db.prepare('SELECT sender, text, created_at FROM messages WHERE job_id = ? ORDER BY id').all(j.id);
  const extras = [j.urgency === 'express' && 'express', j.fragile && 'fragile', j.bulky && 'bulky'].filter(Boolean).join(', ') || 'none';
  const rows = [
    ['Delivery', j.id],
    ['Item', j.item],
    ['Price', fcfa(j.price)],
    ['Payment', paid ? `${paid.mode}${paid.mode === 'live' ? '' : ' (no real money)'} · ${paid.kind}${paid.phone ? ` · ${pretty(paid.phone)}` : ''}${paid.trans_id ? ` · ${PROVIDER[paid.provider] || paid.provider} ${paid.trans_id}` : ''}` : j.test ? 'test' : '-'],
    ['Extras', extras],
    ['From', `${town(j.pickup_zone)}: ${j.pickup_address}`],
    ['To', `${town(j.dropoff_zone)}: ${j.dropoff_address}`],
    ['Sender', `${j.sender_name} · ${pretty(j.sender_phone)}`],
    ['Recipient', `${j.recipient_name} · ${pretty(j.recipient_phone)}`],
    ['Notes', j.notes || '-'],
    ['Rider', rider ? `${rider.name}${rider.phone ? ` · ${pretty(rider.phone)}` : ''}` : '-'],
    ['Created', when(j.created_at)],
    ['Paid', when(j.paid_at)],
    ['Taken', when(j.accepted_at)],
    ['Delivered', when(j.done_at)]
  ];
  const tag = j.test ? 'TEST · ' : '';
  const subject = `${tag}Delivery done · ${j.id} · ${fcfa(j.price)}`;
  const text =
    `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nChat\n${chat.map(m => `[${when(m.created_at)}] ${m.sender}: ${m.text}`).join('\n')}\n\n` +
    `This record is deleted from the Falcon Deliveries server ${KEEP_DAYS} days after delivery. Keep this email as the record.`;
  const html =
    `<div style="font:14px/1.5 system-ui,sans-serif;color:#111;max-width:640px"><h2 style="margin:0 0 12px">${esc(tag)}Delivery done · ${esc(j.id)}</h2>` +
    `<table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:3px 14px 3px 0;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join('')}</table>` +
    `<h3 style="margin:20px 0 6px">Chat</h3>${chat.map(m => `<p style="margin:2px 0"><span style="color:#666">${esc(when(m.created_at))} · ${esc(m.sender)}:</span> ${esc(m.text)}</p>`).join('')}` +
    `<p style="color:#666;margin-top:20px">This record is deleted from the Falcon Deliveries server ${KEEP_DAYS} days after delivery. Keep this email as the record.</p></div>`;
  return { subject, text, html };
}

// Emails every done delivery that has no receipt yet. Runs on each Done and every 10 minutes, so a failed send is retried.
let sending = false;
async function sendReceipts() {
  if (sending || !mail.enabled) return;
  sending = true;
  try {
    for (const j of db.prepare("SELECT * FROM jobs WHERE status = 'done' AND emailed_at IS NULL ORDER BY done_at LIMIT 20").all()) {
      try {
        await mail.send(receipt(j));
        db.prepare('UPDATE jobs SET emailed_at = ? WHERE id = ?').run(now(), j.id);
        console.log(`[emailed] ${j.id} to ${mail.to}`);
      } catch (e) {
        console.error('[email]', j.id, e.message);
        break; // mail server trouble: try again on the next round
      }
    }
  } finally {
    sending = false;
  }
}

// Deletes done deliveries (already emailed) and abandoned unpaid or cancelled ones after KEEP_DAYS.
// Paid or pending deliveries are never deleted. A done delivery without a receipt is kept until its email goes out.
function purge() {
  const cut = now() - KEEP_DAYS * 86_400_000;
  const ids = db
    .prepare("SELECT id FROM jobs WHERE (status = 'done' AND emailed_at IS NOT NULL AND done_at < ?) OR (status IN ('unpaid', 'cancelled') AND created_at < ?)")
    .all(cut, cut)
    .map(r => r.id);
  if (!ids.length) return;
  db.exec('BEGIN');
  try {
    for (const id of ids) {
      db.prepare('DELETE FROM messages WHERE job_id = ?').run(id);
      db.prepare('DELETE FROM payments WHERE job_id = ?').run(id);
      db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  console.log(`[purge] deleted ${ids.length} deliveries older than ${KEEP_DAYS} days`);
}
setInterval(() => sendReceipts().catch(e => console.error('[email]', e.message)), 600_000).unref();
setInterval(() => {
  try {
    purge();
  } catch (e) {
    console.error('[purge]', e.message);
  }
}, 3_600_000).unref();

// ---------- test payment page (only while Fapshi / Notch Pay are not connected) ----------
const testPage = (p, j) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Test payment · Falcon Deliveries</title><link rel="icon" type="image/png" href="/icons/favicon-64-v3.png"><style>
body{margin:0;font:16px/1.5 system-ui,-apple-system,sans-serif;background:#f3f3f1;color:#0a0a0a;display:grid;place-items:center;min-height:100vh}
main{background:#fff;border-radius:20px;padding:28px;max-width:360px;width:calc(100% - 32px);box-shadow:0 20px 50px -20px rgba(0,0,0,.3)}
.tag{display:inline-block;background:#fff4cc;color:#6b5200;font-weight:600;font-size:12px;letter-spacing:.08em;text-transform:uppercase;padding:4px 10px;border-radius:99px}
h1{font-size:28px;margin:14px 0 4px}p{color:#6a6a6a;margin:0 0 20px}
button{display:block;width:100%;height:52px;border:0;border-radius:14px;font:600 16px system-ui;margin-top:10px;cursor:pointer}
.ok{background:#0a0a0a;color:#fff}.no{background:#eee;color:#0a0a0a}</style></head><body><main>
<span class="tag">Test payment · no real money</span>
<h1>${fcfa(p.amount)}</h1><p>Delivery ${j.id}. ${
  p.kind === 'card'
    ? "Notch Pay isn't connected yet, so this page stands in for the card checkout (Visa / Mastercard)."
    : "Fapshi isn't connected yet, so this page stands in for the Mobile Money checkout."
}</p>
<form method="post"><input type="hidden" name="outcome" value="SUCCESSFUL"><button class="ok">Pay ${fcfa(p.amount)} (test)</button></form>
<form method="post"><input type="hidden" name="outcome" value="FAILED"><button class="no">Make the payment fail</button></form>
</main></body></html>`;

// ---------- routes ----------
async function route(req, res) {
  const url = new URL(req.url, 'http://x');
  const path = url.pathname.replace(/\/+$/, '');
  const m = (method, pattern) => {
    if (req.method !== method) return null;
    const r = path.match(pattern);
    return r ? r.slice(1) : null;
  };
  let a;

  if (m('GET', /^\/api\/health$/)) return send(res, 200, { ok: true, payments: MODE, cards: CARD_MODE || 'off', ...(card ? { cardsOn: cardsOn(), cardPage: SANDBOX_ON_LIVE ? 'hidden: sandbox key on a live site (set the live key)' : cards.note } : {}) });

  if (m('GET', /^\/api\/deliveries\/config$/)) {
    const P = prices();
    const routes = {};
    for (const f of P.zones) for (const t of P.zones) routes[`${f.id}>${t.id}`] = routePrice(P, f.id, t.id);
    if (card) cardState().catch(() => {}); // refreshes in the background when due; this answer uses the last check
    return send(res, 200, { zones: P.zones, routes, payments: MODE, direct: DIRECT, card: cardsOn(), cardMode: CARD_MODE, cardMin: card ? cards.min : 0, pushKey: push.publicKey, currency: 'XAF' });
  }

  // Price preview for the chat: nothing is saved.
  if (m('POST', /^\/api\/deliveries\/quote$/)) {
    const b = await readBody(req);
    const d = quoteInput(b);
    const qt = quote(prices(), d);
    if (!qt.covered) throw new HttpError(400, "We don't cover that route yet.");
    return send(res, 200, { total: qt.total, review: qt.review, lines: qt.lines, reasons: qt.reasons, currency: 'XAF' });
  }

  if (m('POST', /^\/api\/deliveries$/)) {
    if (limited(`new:${clientIp(req)}`, 12, 3_600_000)) throw new HttpError(429, 'Too many new deliveries from this connection. Try again later.');
    const b = await readBody(req);
    const job = {
      item: text(b.item, 200, 2),
      pickupZone: String(b.pickup?.zone || ''),
      pickupAddress: text(b.pickup?.address, 200, 3),
      dropoffZone: String(b.dropoff?.zone || ''),
      dropoffAddress: text(b.dropoff?.address, 200, 3),
      senderName: text(b.sender?.name, 60),
      senderPhone: phone(b.sender?.phone),
      recipientName: text(b.recipient?.name, 60),
      recipientPhone: phone(b.recipient?.phone),
      notes: b.notes ? text(b.notes, 300) : ''
    };
    const missing = Object.entries(job).find(([, v]) => v === null || v === undefined);
    if (missing) throw new HttpError(400, `Please check this detail: ${missing[0].replace(/([A-Z])/g, ' $1').toLowerCase()}.`);
    const qi = quoteInput(b);
    const qt = quote(prices(), qi);
    if (!qt.covered) throw new HttpError(400, "We don't cover that route yet.");
    const price = qt.total ?? 0; // no total yet: the rider confirms it, and payment waits
    const id = newJobId();
    const token = secret();
    db.prepare(
      `INSERT INTO jobs (id, token_hash, status, item, pickup_zone, pickup_address, dropoff_zone, dropoff_address,
        sender_name, sender_phone, recipient_name, recipient_phone, notes, price, created_at,
        urgency, fragile, bulky, price_review, price_lines)
       VALUES (?, ?, 'unpaid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, sha(token), job.item, job.pickupZone, job.pickupAddress, job.dropoffZone, job.dropoffAddress, job.senderName, job.senderPhone, job.recipientName, job.recipientPhone, job.notes, price, now(), qi.urgency, qi.fragile ? 1 : 0, qi.bulky ? 1 : 0, qt.review ? 1 : 0, JSON.stringify(qt.lines));
    if (qt.review) {
      say(id, 'system', `Delivery ${id} created. We need to confirm the price before you pay: ${qt.reasons.join(' ')} A Falcon rider will come back here with the amount.`);
      alertRidersPriceCheck(id);
    } else {
      say(id, 'system', `Delivery ${id} created. Pay ${fcfa(price)} to send it to a rider.`);
    }
    console.log(`[new] ${id} ${job.pickupZone}>${job.dropoffZone} ${price}${qt.review ? ' REVIEW' : ''}`);
    return send(res, 201, { id, token, job: jobView(q.job.get(id), { customer: true }) });
  }

  if ((a = m('GET', /^\/api\/deliveries\/(D-[A-Z0-9]{6})$/))) {
    let j = customerJob(req, a[0]);
    if (j.status === 'unpaid') {
      const open = q.openPayment.get(j.id);
      if (open) await refreshPayment(open).catch(e => console.error('[status]', j.id, e.message));
      j = q.job.get(j.id);
    }
    const since = Number(url.searchParams.get('since')) || 0;
    const open = q.openPayment.get(j.id);
    const payment = open ? { kind: open.kind, phone: open.phone, network: open.phone ? networkOf(open.phone.slice(3)) : null, at: open.created_at } : null;
    return send(res, 200, { job: jobView(j, { customer: true }), messages: q.messages.all(j.id, since), payment });
  }

  if ((a = m('POST', /^\/api\/deliveries\/(D-[A-Z0-9]{6})\/pay$/))) {
    const j = customerJob(req, a[0]);
    if (j.status !== 'unpaid') throw new HttpError(409, 'This delivery is already paid.');
    if (j.price_review) throw new HttpError(409, 'We are confirming the price with you. The amount will show here before you pay.');
    if (limited(`pay:${j.id}`, 10, 3_600_000)) throw new HttpError(429, 'Too many payment attempts. Wait a few minutes.');
    const b = await readBody(req);
    if (b.method === 'card') {
      if (!CARD_MODE) throw new HttpError(400, "Card payments aren't switched on yet. Pay with MTN MoMo or Orange Money.");
      try {
        return send(res, 200, { link: await startCard(j), mode: CARD_MODE, method: 'card' });
      } catch (e) {
        if (e instanceof HttpError) throw e; // cards off, or below the card minimum: say so as it is
        console.error('[card]', j.id, e.message);
        throw new HttpError(502, "We couldn't reach the card payment service. Try again in a moment, or pay with Mobile Money.");
      }
    }
    if (b.phone && DIRECT) {
      const full = phone(b.phone);
      const local9 = cameroonLocal(full);
      if (!local9 || !local9.startsWith('6')) throw new HttpError(400, 'Enter a 9-digit MTN or Orange number, like 6 78 77 30 13.');
      const net = networkOf(local9);
      if (net === 'nexttel' || net === 'camtel') throw new HttpError(400, `That's a ${NETWORK[net]} number. Fapshi only takes MTN MoMo and Orange Money.`);
      const direct = await startDirect(j, local9);
      if (direct) return send(res, 200, { mode: 'direct', network: net });
    }
    try {
      return send(res, 200, { link: await startPayment(j), mode: MODE });
    } catch (e) {
      console.error('[pay]', j.id, e.message);
      throw new HttpError(502, "We couldn't reach the payment service. Try again in a moment.");
    }
  }

  if ((a = m('POST', /^\/api\/deliveries\/(D-[A-Z0-9]{6})\/messages$/))) {
    const j = customerJob(req, a[0]);
    if (!['paid', 'pending'].includes(j.status)) throw new HttpError(409, j.status === 'unpaid' ? 'Pay first, then you can chat with your rider.' : 'This delivery is closed.');
    if (limited(`msg:${j.id}`, 30, 60_000)) throw new HttpError(429, 'Slow down a little.');
    const msg = text((await readBody(req)).text, 500);
    if (!msg) throw new HttpError(400, 'Write a message first.');
    say(j.id, 'customer', msg);
    alertRider(j, msg);
    return send(res, 201, { ok: true });
  }

  if ((a = m('POST', /^\/api\/deliveries\/(D-[A-Z0-9]{6})\/push$/))) {
    const j = customerJob(req, a[0]);
    const sub = (await readBody(req)).subscription;
    if (!sub?.endpoint) throw new HttpError(400, 'Missing subscription.');
    db.prepare('UPDATE jobs SET customer_push = ? WHERE id = ?').run(JSON.stringify(sub), j.id);
    return send(res, 200, { ok: true });
  }

  if ((a = m('POST', /^\/api\/deliveries\/(D-[A-Z0-9]{6})\/cancel$/))) {
    const j = customerJob(req, a[0]);
    if (j.status !== 'unpaid') throw new HttpError(409, 'Paid deliveries can only be cancelled by Falcon Deliveries. Message your rider.');
    db.prepare("UPDATE jobs SET status = 'cancelled' WHERE id = ? AND status = 'unpaid'").run(j.id);
    say(j.id, 'system', 'Delivery cancelled.');
    return send(res, 200, { ok: true });
  }

  // Fapshi calls this on SUCCESSFUL, FAILED and EXPIRED. The status is always re-checked with Fapshi.
  if (m('POST', /^\/api\/fapshi\/webhook$/)) {
    if (env.FAPSHI_WEBHOOK_SECRET && !sameSecret(req.headers['x-wh-secret'] || '', env.FAPSHI_WEBHOOK_SECRET)) throw new HttpError(401, 'Bad secret.');
    const b = await readBody(req, 65_536);
    send(res, 200, { ok: true });
    const p = b.transId ? q.paymentByTrans.get(String(b.transId)) : null;
    if (p) await refreshPayment(p, true).catch(e => console.error('[webhook]', b.transId, e.message));
    return undefined;
  }

  // Notch Pay calls this when a card payment changes (payment.complete, payment.failed, ...).
  // The signature is checked when NOTCHPAY_HASH_KEY is set; the status is always re-checked with Notch Pay.
  if (m('POST', /^\/api\/notchpay\/webhook$/)) {
    const raw = await readRaw(req, 65_536);
    if (!card) throw new HttpError(404, 'Not found.');
    if (env.NOTCHPAY_HASH_KEY && !card.signed(raw, req.headers['x-notch-signature'])) throw new HttpError(401, 'Bad signature.');
    let b;
    try {
      b = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new HttpError(400, 'Could not read the request.');
    }
    send(res, 200, { ok: true });
    const d = b?.data || {};
    const p = (d.reference && q.paymentByTrans.get(String(d.reference))) || (d.trxref && q.payment.get(String(d.trxref))) || null;
    if (p?.provider === 'notchpay') await refreshPayment(p, true).catch(e => console.error('[card webhook]', p.external_id, e.message));
    return undefined;
  }

  if ((a = m('GET', /^\/api\/test-pay\/([A-Za-z0-9_-]+)$/)) || (a = m('POST', /^\/api\/test-pay\/([A-Za-z0-9_-]+)$/))) {
    const p = q.payment.get(a[0]);
    // Only while that payment's provider is still in test mode: once keys are set, test links stop working.
    if (!p || p.mode !== 'test' || (p.provider === 'notchpay' ? CARD_MODE : MODE) !== 'test') throw new HttpError(404, 'Not found.');
    const j = q.job.get(p.job_id);
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(testPage(p, j));
    }
    const { outcome } = await readBody(req);
    if (!FINAL.includes(p.status)) applyPayment(p, outcome === 'SUCCESSFUL' ? 'SUCCESSFUL' : 'FAILED', p.amount);
    res.writeHead(303, { location: `${SITE}/?delivery=${j.id}` });
    return res.end();
  }

  // ----- rider sign-in -----
  if (m('POST', /^\/api\/rider\/login\/request$/)) {
    const ip = clientIp(req);
    if (limited(`otp-req:${ip}`, 3, 600_000) || limited('otp-req', 12, 3_600_000)) throw new HttpError(429, 'Too many codes asked for. Wait a few minutes.');
    const r = loginRider();
    if (!r) throw new HttpError(503, 'Rider sign-in is not set up yet. Ask Falcon Deliveries.');
    if (!mail.enabled) throw new HttpError(503, "Codes can't be sent yet: the server's email isn't set up. Ask Falcon Deliveries.");
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const nonce = secret(24);
    otp = { riderId: r.id, nonceHash: sha(nonce), codeHash: sha(`${nonce}:${code}`), expires: now() + OTP_MINUTES * 60_000, tries: 0 };
    const pretty6 = `${code.slice(0, 3)} ${code.slice(3)}`;
    const lines = [
      `Someone is signing in to the Falcon Rider app as ${r.name}.`,
      '',
      `Code: ${pretty6}`,
      '',
      `Give it to ${r.name} only if they asked for it just now. It works once, on the phone that asked, for ${OTP_MINUTES} minutes.`,
      'Signing in on a new phone signs out any other phone.',
      '',
      `Asked at ${when(now())} from ${shortAgent(req.headers['user-agent'])} (IP ${ip}).`,
      "If this wasn't them, ignore this email: nothing happens without the code."
    ];
    try {
      await mail.send({
        to: env.RIDER_LOGIN_EMAIL || undefined,
        subject: `Falcon Rider sign-in code: ${pretty6}`,
        text: lines.join('\n'),
        html: `<div style="font:15px/1.5 system-ui,sans-serif;color:#111;max-width:520px">${lines
          .map(l => (l.startsWith('Code: ') ? `<p style="font:700 30px/1.2 system-ui,sans-serif;letter-spacing:.12em;margin:14px 0">${esc(pretty6)}</p>` : l ? `<p style="margin:6px 0">${esc(l)}</p>` : ''))
          .join('')}</div>`
      });
    } catch (e) {
      otp = null;
      console.error('[otp] email failed:', e.message);
      throw new HttpError(502, "The code couldn't be sent. Try again in a minute.");
    }
    console.log(`[otp] code sent for ${r.name} to ${mail.to}`);
    return send(res, 200, { nonce, to: maskEmail(env.RIDER_LOGIN_EMAIL || mail.to), minutes: OTP_MINUTES });
  }

  if (m('POST', /^\/api\/rider\/login\/verify$/)) {
    if (limited(`otp-try:${clientIp(req)}`, 12, 600_000)) throw new HttpError(429, 'Too many tries. Wait a few minutes.');
    const b = await readBody(req);
    const nonce = String(b.nonce || '');
    const code = String(b.code || '').replace(/\D/g, '');
    if (!otp || !nonce || !sameSecret(sha(nonce), otp.nonceHash)) throw new HttpError(400, 'Ask for a new code on this phone.');
    if (now() > otp.expires) {
      otp = null;
      throw new HttpError(400, 'That code has expired. Ask for a new one.');
    }
    if (code.length !== 6 || !sameSecret(sha(`${nonce}:${code}`), otp.codeHash)) {
      otp.tries += 1;
      const left = OTP_TRIES - otp.tries;
      if (left <= 0) otp = null;
      throw new HttpError(400, left > 0 ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong codes. Ask for a new one.');
    }
    const r = q.rider.get(otp.riderId);
    otp = null;
    if (!r || !r.active) throw new HttpError(403, 'This rider account is paused. Ask Falcon Deliveries.');
    const key = secret(24);
    db.prepare('UPDATE riders SET key_hash = ?, push = NULL WHERE id = ?').run(sha(key), r.id); // signs out any other phone
    console.log(`[otp] ${r.name} signed in (other phones signed out)`);
    return send(res, 200, { key, name: r.name });
  }

  // ----- rider -----
  if (m('GET', /^\/api\/rider\/me$/)) {
    const r = riderFrom(req);
    return send(res, 200, { name: r.name, pushKey: push.publicKey, alerts: Boolean(r.push) });
  }

  if (m('GET', /^\/api\/rider\/jobs$/)) {
    const r = riderFrom(req);
    const card = j => ({ ...jobView(j, { riderId: r.id }), last: q.lastMessage.get(j.id) || null });
    const open = db.prepare("SELECT * FROM jobs WHERE status = 'paid' AND rider_id IS NULL ORDER BY paid_at").all();
    const review = db.prepare('SELECT * FROM jobs WHERE status = \'unpaid\' AND price_review = 1 ORDER BY created_at').all();
    const mine = db.prepare("SELECT * FROM jobs WHERE status = 'pending' AND rider_id = ? ORDER BY accepted_at DESC").all(r.id);
    const done = db.prepare("SELECT * FROM jobs WHERE status = 'done' AND rider_id = ? ORDER BY done_at DESC LIMIT 30").all(r.id);
    return send(res, 200, { open: open.map(card), mine: mine.map(card), done: done.map(card), review: review.map(card) });
  }

  if ((a = m('GET', /^\/api\/rider\/jobs\/(D-[A-Z0-9]{6})$/))) {
    const r = riderFrom(req);
    const j = q.job.get(a[0]);
    const visible = j && ((j.status === 'paid' && !j.rider_id) || j.rider_id === r.id);
    if (!visible) throw new HttpError(404, j?.rider_id ? 'Another rider took this job.' : 'Job not found.');
    const since = Number(url.searchParams.get('since')) || 0;
    return send(res, 200, { job: jobView(j, { riderId: r.id }), messages: q.messages.all(j.id, since) });
  }

  if ((a = m('POST', /^\/api\/rider\/jobs\/(D-[A-Z0-9]{6})\/messages$/))) {
    const r = riderFrom(req);
    if (limited(`rider:${r.id}`, 40, 60_000)) throw new HttpError(429, 'Slow down a little.');
    const j = q.job.get(a[0]);
    if (!j || !['paid', 'pending', 'done'].includes(j.status)) throw new HttpError(404, 'Job not found.');
    const msg = text((await readBody(req)).text, 500);
    if (!msg) throw new HttpError(400, 'Write a message first.');
    riderSays(r, j, msg);
    return send(res, 201, { job: jobView(q.job.get(j.id), { riderId: r.id }) });
  }

  // A rider confirms the price of a delivery that needed a price check. Customer sees it in the chat, then pays.
  if ((a = m('POST', /^\/api\/rider\/jobs\/(D-[A-Z0-9]{6})\/price$/))) {
    const r = riderFrom(req);
    const j = q.job.get(a[0]);
    if (!j || j.status !== 'unpaid' || !j.price_review) throw new HttpError(404, 'No price check for this delivery.');
    const b = await readBody(req);
    const amount = Number(b.price);
    if (!Number.isInteger(amount) || amount < 100 || amount > 1_000_000) throw new HttpError(400, 'Enter the price in FCFA, at least 100.');
    const note = text(b.note, 200, 0) || 'Confirmed by Falcon Deliveries';
    const lines = [{ kind: 'confirmed', label: note, amount }];
    db.prepare('UPDATE jobs SET price = ?, price_review = 0, price_lines = ?, price_by = ? WHERE id = ?').run(amount, JSON.stringify(lines), r.id, j.id);
    say(j.id, 'system', `Price confirmed: ${fcfa(amount)}. Pay to send it to a rider.`);
    alertCustomer(j, `Price confirmed: ${fcfa(amount)}. Tap to pay.`);
    return send(res, 200, { job: jobView(q.job.get(j.id), { riderId: r.id }) });
  }

  if (m('GET', /^\/api\/rider\/prices\/chat$/)) {
    const r = riderFrom(req);
    const since = Number(url.searchParams.get('since')) || 0;
    const rows = priceChat.openThread(db, r.id);
    return send(res, 200, { messages: rows.filter(x => x.id > since) });
  }

  if (m('POST', /^\/api\/rider\/prices\/chat$/)) {
    const r = riderFrom(req);
    if (limited(`pricechat:${r.id}`, 60, 60_000)) throw new HttpError(429, 'Slow down a little.');
    const msg = text((await readBody(req)).text, 500);
    if (!msg) throw new HttpError(400, 'Write a message first.');
    priceChat.openThread(db, r.id);
    return send(res, 200, { messages: priceChat.turn(db, r.id, msg) });
  }

  if (m('POST', /^\/api\/rider\/push$/)) {
    const r = riderFrom(req);
    const sub = (await readBody(req)).subscription;
    db.prepare('UPDATE riders SET push = ? WHERE id = ?').run(sub?.endpoint ? JSON.stringify(sub) : null, r.id);
    return send(res, 200, { ok: true, alerts: Boolean(sub?.endpoint) });
  }

  throw new HttpError(404, 'Not found.');
}

const server = http.createServer((req, res) => {
  route(req, res).catch(e => {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error('[error]', req.method, req.url, e);
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Something went wrong on our side. Try again.' : e.message });
  });
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`emmvee-api on 127.0.0.1:${PORT}, payments: ${MODE}, cards: ${CARD_MODE || 'off (set NOTCHPAY_* in .env)'}, push: ${push.enabled ? 'on' : 'off'}, email: ${mail.enabled ? `on (to ${mail.to})` : 'off (set SMTP_* in .env)'}`);
  try {
    purge();
  } catch (e) {
    console.error('[purge]', e.message);
  }
  sendReceipts().catch(e => console.error('[email]', e.message));
});
