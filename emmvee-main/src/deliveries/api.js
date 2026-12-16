// Talks to the deliveries API (server/index.js) and keeps this phone's deliveries in localStorage.
async function call(path, { method = 'GET', body, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    });
  } catch {
    throw new Error("Can't reach emmvee right now. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong. Try again.');
    err.status = res.status;
    throw err;
  }
  return data;
}

const job = token => ({ 'x-job-token': token });
export const deliveriesApi = {
  config: () => call('/deliveries/config'),
  create: body => call('/deliveries', { method: 'POST', body }),
  get: (id, token, since = 0) => call(`/deliveries/${id}?since=${since}`, { headers: job(token) }),
  // With { phone }: payment prompt straight on that phone (direct pay); without: Fapshi's checkout page.
  pay: (id, token, body) => call(`/deliveries/${id}/pay`, { method: 'POST', headers: job(token), body: body || {} }),
  say: (id, token, text) => call(`/deliveries/${id}/messages`, { method: 'POST', headers: job(token), body: { text } }),
  push: (id, token, subscription) => call(`/deliveries/${id}/push`, { method: 'POST', headers: job(token), body: { subscription } }),
  cancel: (id, token) => call(`/deliveries/${id}/cancel`, { method: 'POST', headers: job(token) }),
  // Price preview while the customer types. Nothing is saved.
  quote: body => call('/deliveries/quote', { method: 'POST', body })
};

const rider = key => ({ 'x-rider-key': key });
export const riderApi = {
  me: key => call('/rider/me', { headers: rider(key) }),
  jobs: key => call('/rider/jobs', { headers: rider(key) }),
  job: (key, id, since = 0) => call(`/rider/jobs/${id}?since=${since}`, { headers: rider(key) }),
  say: (key, id, text) => call(`/rider/jobs/${id}/messages`, { method: 'POST', headers: rider(key), body: { text } }),
  push: (key, subscription) => call('/rider/push', { method: 'POST', headers: rider(key), body: { subscription } }),
  // Confirms the price of a delivery that needed a price check (amount in FCFA).
  confirmPrice: (key, id, price, note) => call(`/rider/jobs/${id}/price`, { method: 'POST', headers: rider(key), body: { price, note } }),
  priceChat: key => call('/rider/prices/chat', { headers: rider(key) }),
  priceSay: (key, text) => call('/rider/prices/chat', { method: 'POST', headers: rider(key), body: { text } })
};

// ---------- this phone's deliveries ----------
const LIST = 'emmvee-deliveries';
const PROFILE = 'emmvee-sender';
const read = (key, fallback) => {
  try {
    return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
};
export const myDeliveries = () => read(LIST, []);
export const rememberDelivery = d => write(LIST, [d, ...myDeliveries().filter(x => x.id !== d.id)].slice(0, 20));
export const updateDelivery = (id, patch) => write(LIST, myDeliveries().map(d => (d.id === id ? { ...d, ...patch } : d)));
export const forgetDelivery = id => write(LIST, myDeliveries().filter(d => d.id !== id));
export const deliveryToken = id => myDeliveries().find(d => d.id === id)?.token;
export const savedSender = () => read(PROFILE, { name: '', phone: '' });
export const saveSender = s => write(PROFILE, s);

// ---------- formatting ----------
export const fcfa = n => `${Math.round(Number(n) || 0).toLocaleString('en-US').replace(/,/g, ' ')} FCFA`;
export const prettyPhone = p => {
  const d = String(p || '').replace(/\D/g, '').replace(/^237/, '');
  return d.length === 9 ? `+237 ${d[0]} ${d.slice(1, 3)} ${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}` : p;
};
export const validPhone = p => /^(?:\+?237|00237)?[62]\d{8}$/.test(String(p || '').replace(/[\s.-]/g, ''));
export const timeAgo = at => {
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
export const clock = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const STATUS = {
  unpaid: { label: 'Waiting for payment', short: 'Unpaid' },
  paid: { label: 'Paid · finding a rider', short: 'Paid' },
  pending: { label: 'Pending · rider on it', short: 'Pending' },
  done: { label: 'Done · delivered', short: 'Done' },
  cancelled: { label: 'Cancelled', short: 'Cancelled' }
};

// ---------- push notifications ----------
const keyBytes = base64 => {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};
export const canPush = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** Asks permission and returns a push subscription (JSON), or null when not possible / refused. */
export async function subscribePush(publicKey) {
  if (!canPush() || !publicKey) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  if ((await Notification.requestPermission()) !== 'granted') return null;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  return sub.toJSON();
}
