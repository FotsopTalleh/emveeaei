// Fapshi payment aggregator (MTN Mobile Money, Orange Money). Docs: https://docs.fapshi.com
const BASE = { sandbox: 'https://sandbox.fapshi.com', live: 'https://live.fapshi.com' };
export const FINAL = ['SUCCESSFUL', 'FAILED', 'EXPIRED'];

export function fapshi({ mode, apiUser, apiKey }) {
  const base = BASE[mode];
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { apiuser: apiUser, apikey: apiKey, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(`Fapshi ${res.status}: ${data.message || 'error'}`);
      err.status = res.status;
      throw err;
    }
    return data;
  };
  return {
    // Hosted checkout link (valid 24 h): returns { link, transId, dateInitiated }
    initiatePay: body => call('POST', '/initiate-pay', body),
    // Payment prompt straight on the customer's phone: returns { transId }. Live needs activation by Fapshi.
    directPay: body => call('POST', '/direct-pay', body),
    // { status: CREATED | PENDING | SUCCESSFUL | FAILED | EXPIRED, amount, ... }
    paymentStatus: transId => call('GET', `/payment-status/${encodeURIComponent(transId)}`)
  };
}
