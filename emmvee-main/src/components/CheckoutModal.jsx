import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCart } from '../cart';
import { DELIVERY_METHODS, DELIVERY_ZONES, PAY_ON_CONFIRM, STORE_CONFIG } from '../config/store';
import { BY_ID, COLORS, money, tierInfo, unitPrice } from '../data/products';
import {
  GATEWAY_PROVIDERS,
  ONLINE_PAYMENT_METHODS,
  buildOrderPayload,
  buildOrderReference,
  formatStructuredOrder,
  initiateOnlinePayment,
  orderTotal,
  submitUntrustedEmailOrder,
  summarizeDelivery
} from '../payments/gateway';
import { prefersReduced, scroller } from '../scroll';
import { openWhatsApp, orderMessage } from '../whatsapp';
import { WhatsAppIcon } from './icons';
import { Thumb } from './Garment';
import PhoneField from './PhoneField';
import { phoneProblem, validPhone } from '../phone';

const EMPTY_CUSTOMER = {
  fullName: '',
  phone: '',
  email: '',
  city: '',
  address: '',
  notes: ''
};

const EMPTY_DELIVERY = { method: DELIVERY_METHODS[0]?.id || 'home', zone: '' };

export default function CheckoutModal() {
  const { items, total, count, checkoutOpen, setCheckoutOpen, setOpen, clear, recordOrder } = useCart();
  const [flow, setFlow] = useState('trusted'); // 'trusted' | 'untrusted'
  const [paymentMethod, setPaymentMethod] = useState('mtn');
  const [payLater, setPayLater] = useState(PAY_ON_CONFIRM[0].id);
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [delivery, setDelivery] = useState(EMPTY_DELIVERY);
  const [errors, setErrors] = useState({});
  const [orderRef, setOrderRef] = useState(() => buildOrderReference());
  const [busy, setBusy] = useState(false);
  const [gatewayState, setGatewayState] = useState(null);
  const [untrustedState, setUntrustedState] = useState({ email: false, whatsapp: false, copied: false, apiNote: '' });
  const [showPreview, setShowPreview] = useState(true);

  const veil = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!checkoutOpen) return undefined;
    setOrderRef(buildOrderReference());
    setGatewayState(null);
    setUntrustedState({ email: false, whatsapp: false, copied: false, apiNote: '' });
    scroller.lock(true, 'checkout');
    const onKey = e => e.key === 'Escape' && setCheckoutOpen(false);
    window.addEventListener('keydown', onKey);
    if (!prefersReduced() && veil.current && panel.current) {
      gsap.fromTo(veil.current, { opacity: 0 }, { opacity: 1, duration: 0.3 });
      gsap.fromTo(panel.current, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
    }
    panel.current?.focus();
    return () => {
      scroller.lock(false, 'checkout');
      window.removeEventListener('keydown', onKey);
    };
  }, [checkoutOpen, setCheckoutOpen]);

  // Home delivery picks the city from the zone list; agency and pickup buyers type their town.
  const zone = DELIVERY_ZONES.find(z => z.id === delivery.zone);
  const buyer = useMemo(
    () => ({ ...customer, city: delivery.method === 'home' ? zone?.label || '' : customer.city }),
    [customer, delivery.method, zone]
  );
  const shipping = summarizeDelivery(delivery);
  const grand = orderTotal(total, delivery);
  const payOptions = PAY_ON_CONFIRM.filter(m => !m.only || m.only.includes(delivery.method));

  // Cash on delivery only exists for home delivery: fall back when the buyer switches method.
  useEffect(() => {
    if (!payOptions.some(m => m.id === payLater)) setPayLater(payOptions[0]?.id);
  }, [payOptions, payLater]);

  const structured = useMemo(
    () => formatStructuredOrder({ orderRef, customer: buyer, items, total, delivery, paymentMethod: payLater }),
    [orderRef, buyer, items, total, delivery, payLater]
  );

  if (!checkoutOpen) return null;

  const updateField = (key, value) => {
    setCustomer(prev => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
  };

  const updateDelivery = patch => {
    setDelivery(prev => ({ ...prev, ...patch }));
    setErrors(prev => ({ ...prev, zone: '', city: '', address: '' }));
  };

  const validateCustomer = () => {
    const next = {};
    const email = customer.email.trim();
    if (!customer.fullName.trim()) next.fullName = 'Enter your full name';
    if (!customer.phone) next.phone = 'Enter your phone or WhatsApp number';
    else if (!validPhone(customer.phone)) next.phone = phoneProblem(customer.phone);
    if (flow === 'trusted' && !email) next.email = 'Online payment needs an email for the receipt';
    else if (email && !/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address';
    if (delivery.method === 'home' && !zone) next.zone = 'Choose your city';
    if (delivery.method !== 'home' && delivery.method !== 'pickup' && !customer.city.trim()) next.city = 'Enter your town';
    if (delivery.method === 'home' && !customer.address.trim()) next.address = 'Enter your neighbourhood, street or landmark';
    if (delivery.method === 'agency' && !customer.address.trim()) next.address = 'Enter the agency you collect from';
    setErrors(next);
    // The form is long: bring the first missing field into view, or the button seems to do nothing.
    if (Object.keys(next).length)
      window.setTimeout(() => {
        const err = panel.current?.querySelector('.co-err');
        const field = err?.closest('label') || err?.parentElement;
        field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        field?.querySelector('input, textarea')?.focus({ preventScroll: true });
      }, 0);
    return Object.keys(next).length === 0;
  };

  // Remember the order on this device so the buyer can follow it up from the bag.
  const remember = via =>
    recordOrder({ ref: orderRef, at: new Date().toISOString(), total: grand, count, via, delivery: shipping.label, feeKnown: shipping.fee !== null });

  const handleTrustedPay = async e => {
    e.preventDefault();
    if (!validateCustomer()) return;
    setBusy(true);
    setGatewayState(null);
    try {
      const payload = buildOrderPayload({ orderRef, flow: 'trusted', customer: buyer, items, total, paymentMethod, delivery });
      const result = await initiateOnlinePayment(payload);
      if (result.status === 'redirect' && result.redirectUrl) {
        remember('online');
        window.location.assign(result.redirectUrl);
        return;
      }
      if (result.status === 'created') remember('online');
      setGatewayState(result);
    } catch (err) {
      setGatewayState({ status: 'error', message: err.message || 'Unable to start payment session.' });
    } finally {
      setBusy(false);
    }
  };

  // WhatsApp opens straight away with the order typed in, like "Ask about this piece": details that
  // aren't filled in yet are left out and the seller sorts them out in the chat.
  const handleWhatsAppOrder = () => {
    openWhatsApp(orderMessage({ orderRef, customer: buyer, items, total, delivery, shipping, paymentMethod: payLater }));
    remember('whatsapp');
    setUntrustedState(prev => ({ ...prev, whatsapp: true }));
  };

  const handleEmailOrder = async () => {
    if (!validateCustomer()) return;
    setBusy(true);
    try {
      const res = await submitUntrustedEmailOrder({ orderRef, customer: buyer, items, total, delivery, paymentMethod: payLater });
      remember('email');
      if (res.mode === 'mailto') {
        window.location.href = res.mailtoUrl;
        setUntrustedState(prev => ({
          ...prev,
          email: true,
          apiNote: `Opened your email draft to ${STORE_CONFIG.sellerEmail}. If no email app opened, copy the order below or send via WhatsApp.`
        }));
      } else {
        setUntrustedState(prev => ({
          ...prev,
          email: true,
          apiNote: `Structured order email sent to ${STORE_CONFIG.sellerEmail}.`
        }));
      }
    } catch (err) {
      setUntrustedState(prev => ({ ...prev, apiNote: err.message }));
    } finally {
      setBusy(false);
    }
  };

  const handleCopyOrder = async () => {
    if (!validateCustomer()) return;
    try {
      await navigator.clipboard.writeText(structured.text);
      setUntrustedState(prev => ({ ...prev, copied: true }));
      window.setTimeout(() => setUntrustedState(prev => ({ ...prev, copied: false })), 2000);
    } catch {
      setUntrustedState(prev => ({ ...prev, apiNote: 'Clipboard unavailable in this browser. Select and copy the summary below.' }));
    }
  };

  const backToBag = () => {
    setCheckoutOpen(false);
    window.setTimeout(() => setOpen(true), 80);
  };

  const finishOrder = () => {
    clear();
    setCustomer(prev => ({ ...prev, notes: '' }));
    setCheckoutOpen(false);
  };

  const sent = untrustedState.whatsapp || untrustedState.email || gatewayState?.status === 'created';

  return (
    <div className="co" data-lenis-prevent>
      <div className="co-veil" ref={veil} onClick={() => setCheckoutOpen(false)} />
      <div className="co-panel" ref={panel} role="dialog" aria-modal="true" aria-label="Checkout" tabIndex={-1}>
        <div className="co-head">
          <div>
            <span className="kicker">Checkout · {orderRef}</span>
            <h2>Complete your order</h2>
          </div>
          <div className="co-head-act">
            <button type="button" className="co-back" onClick={backToBag}>
              Edit bag
            </button>
            <button type="button" className="co-close" onClick={() => setCheckoutOpen(false)} aria-label="Close checkout">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m3 3 10 10M13 3 3 13" />
              </svg>
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="co-empty">
            <p>Your bag is empty. Add items before checking out.</p>
            <button type="button" className="bag-cta" onClick={() => setCheckoutOpen(false)}>
              Back to shop
            </button>
          </div>
        ) : (
          <div className="co-body">
            <div className="co-main">
              <div className="co-section">
                <span className="co-label">1. Choose checkout flow</span>
                <div className="co-flows" role="radiogroup" aria-label="Checkout flow">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={flow === 'trusted'}
                    className={`co-flow${flow === 'trusted' ? ' on' : ''}`}
                    onClick={() => setFlow('trusted')}
                  >
                    <div className="co-flow-top">
                      <strong>Pay Online</strong>
                      <span>Trusted</span>
                    </div>
                    <p>Already trust us? Pay instantly online with MTN MoMo, Orange Money or a bank card.</p>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={flow === 'untrusted'}
                    className={`co-flow${flow === 'untrusted' ? ' on' : ''}`}
                    onClick={() => setFlow('untrusted')}
                  >
                    <div className="co-flow-top">
                      <strong>Confirm via Seller</strong>
                      <span>First-time buyer</span>
                    </div>
                    <p>First time buying? Send your order on WhatsApp or email first. Pay with Mobile Money or cash once the seller confirms.</p>
                  </button>
                </div>
              </div>

              <div className="co-section">
                <span className="co-label">2. Your details</span>
                <div className="co-grid">
                  <label className="co-field">
                    <span>Full name *</span>
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Jean Paul Mbarga"
                      value={customer.fullName}
                      onChange={e => updateField('fullName', e.target.value)}
                    />
                    {errors.fullName && <small className="co-err">{errors.fullName}</small>}
                  </label>

                  {/* A div, not a label: clicking a label would open the country list. */}
                  <div className="co-field">
                    <span>Phone / WhatsApp *</span>
                    <PhoneField
                      value={customer.phone}
                      onChange={v => updateField('phone', v)}
                      label="Phone / WhatsApp"
                      invalid={Boolean(errors.phone)}
                    />
                    {errors.phone && <small className="co-err">{errors.phone}</small>}
                  </div>

                  <label className="co-field full">
                    <span>Email address {flow === 'trusted' ? '*' : '(optional)'}</span>
                    <input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={customer.email}
                      onChange={e => updateField('email', e.target.value)}
                    />
                    {errors.email && <small className="co-err">{errors.email}</small>}
                  </label>
                </div>
              </div>

              <div className="co-section">
                <span className="co-label">3. Delivery</span>
                <div className="co-methods co-ship" role="radiogroup" aria-label="Delivery method">
                  {DELIVERY_METHODS.map(m => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={delivery.method === m.id}
                      key={m.id}
                      className={`co-method${delivery.method === m.id ? ' on' : ''}`}
                      onClick={() => updateDelivery({ method: m.id })}
                    >
                      <strong>{m.label}</strong>
                      <span>{m.hint}</span>
                    </button>
                  ))}
                </div>

                {delivery.method === 'home' && (
                  <div className="co-zones-wrap">
                    <span className="co-sub">Your city *</span>
                    <div className="co-zones" role="radiogroup" aria-label="Delivery city">
                      {DELIVERY_ZONES.map(z => (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={delivery.zone === z.id}
                          key={z.id}
                          className={`co-zone${delivery.zone === z.id ? ' on' : ''}`}
                          onClick={() => updateDelivery({ zone: z.id })}
                        >
                          {z.label}
                          <small>{z.fee === null ? 'Fee to confirm' : z.fee === 0 ? 'Free' : money(z.fee)}</small>
                        </button>
                      ))}
                    </div>
                    {errors.zone && <small className="co-err">{errors.zone}</small>}
                    <p className="co-hint">
                      Another town?{' '}
                      <button type="button" className="co-inline" onClick={() => updateDelivery({ method: 'agency' })}>
                        Ship by travel agency
                      </button>
                    </p>
                  </div>
                )}

                <div className="co-grid">
                  {delivery.method === 'agency' && (
                    <label className="co-field">
                      <span>Your town *</span>
                      <input
                        type="text"
                        autoComplete="address-level2"
                        placeholder="e.g. Bafoussam, Kumba, Garoua"
                        value={customer.city}
                        onChange={e => updateField('city', e.target.value)}
                      />
                      {errors.city && <small className="co-err">{errors.city}</small>}
                    </label>
                  )}

                  {delivery.method !== 'pickup' && (
                    <label className={`co-field${delivery.method === 'agency' ? '' : ' full'}`}>
                      <span>{delivery.method === 'agency' ? 'Agency to collect from *' : 'Neighbourhood / street / landmark *'}</span>
                      <input
                        type="text"
                        autoComplete={delivery.method === 'agency' ? 'off' : 'street-address'}
                        placeholder={delivery.method === 'agency' ? 'e.g. General Express, Musango' : 'Quarter, street, landmark'}
                        value={customer.address}
                        onChange={e => updateField('address', e.target.value)}
                      />
                      {errors.address && <small className="co-err">{errors.address}</small>}
                    </label>
                  )}

                  {delivery.method === 'pickup' && (
                    <p className="co-pickup full">
                      <b>Pick-up point:</b> {DELIVERY_METHODS.find(m => m.id === 'pickup')?.hint}. The seller confirms on WhatsApp when your order is ready.
                    </p>
                  )}

                  <label className="co-field full">
                    <span>Order note (optional)</span>
                    <textarea
                      rows={2}
                      placeholder="Preferred delivery day or time, sizing question, etc."
                      value={customer.notes}
                      onChange={e => updateField('notes', e.target.value)}
                    />
                  </label>
                </div>
              </div>

              {flow === 'trusted' ? (
                <form className="co-section" onSubmit={handleTrustedPay}>
                  <span className="co-label">4. Online payment</span>
                  <div className="co-methods">
                    {ONLINE_PAYMENT_METHODS.map(m => (
                      <button
                        type="button"
                        key={m.id}
                        aria-pressed={paymentMethod === m.id}
                        className={`co-method${paymentMethod === m.id ? ' on' : ''}`}
                        onClick={() => setPaymentMethod(m.id)}
                      >
                        <strong>{m.label}</strong>
                        <span>{m.hint}</span>
                      </button>
                    ))}
                  </div>

                  <div className="co-gw-note">
                    <b>Gateway status:</b>{' '}
                    {STORE_CONFIG.paymentGateway.apiEndpoint
                      ? `Connected (${STORE_CONFIG.paymentGateway.provider})`
                      : `Ready to connect (${GATEWAY_PROVIDERS.map(g => g.name).join(', ')})`}
                    {shipping.fee === null && delivery.method !== 'pickup' && (
                      <>
                        <br />
                        Delivery isn't charged online: {delivery.method === 'agency' ? 'the agency fee is paid on collection.' : 'the seller confirms the fee and you pay it on delivery.'}
                      </>
                    )}
                  </div>

                  <button type="submit" className="bag-cta co-submit" disabled={busy}>
                    {busy ? 'Starting payment…' : `Pay ${money(grand)} online`}
                  </button>

                  {gatewayState && (
                    <div className={`co-alert${gatewayState.status === 'error' ? ' err' : ''}`}>
                      <p>{gatewayState.message || `Payment session created (${gatewayState.reference}).`}</p>
                      {gatewayState.status === 'unconfigured' && (
                        <button type="button" className="co-switch" onClick={() => setFlow('untrusted')}>
                          Switch to Email &amp; WhatsApp confirmation →
                        </button>
                      )}
                    </div>
                  )}
                </form>
              ) : (
                <div className="co-section">
                  <span className="co-label">4. Payment after confirmation</span>
                  <div className="co-methods" role="radiogroup" aria-label="How you will pay">
                    {payOptions.map(m => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={payLater === m.id}
                        key={m.id}
                        className={`co-method${payLater === m.id ? ' on' : ''}`}
                        onClick={() => setPayLater(m.id)}
                      >
                        <strong>{m.label}</strong>
                        <span>{m.hint}</span>
                      </button>
                    ))}
                  </div>

                  <div className="co-label-row">
                    <span className="co-label">5. Send your order to the seller</span>
                    <button type="button" className="co-toggle" onClick={() => setShowPreview(v => !v)}>
                      {showPreview ? 'Hide preview' : 'Preview message'}
                    </button>
                  </div>

                  {showPreview && (
                    <pre className="co-preview" aria-label="Structured order message preview">
                      {structured.text}
                    </pre>
                  )}

                  <div className="co-actions">
                    <button type="button" className="bag-cta co-wa" onClick={handleWhatsAppOrder}>
                      <WhatsAppIcon /> Send order on WhatsApp
                    </button>
                    <button type="button" className="bag-cta co-mail" onClick={handleEmailOrder} disabled={busy}>
                      {busy ? 'Sending…' : 'Send via Email'}
                    </button>
                  </div>

                  <div className="co-subactions">
                    <button type="button" onClick={handleCopyOrder}>
                      {untrustedState.copied ? 'Copied order summary ✓' : 'Copy structured order'}
                    </button>
                    <span>
                      Seller: {STORE_CONFIG.sellerEmail} · WhatsApp +{STORE_CONFIG.sellerWhatsApp}
                    </span>
                  </div>

                  {(untrustedState.whatsapp || untrustedState.email || untrustedState.apiNote) && (
                    <div className="co-alert ok">
                      {untrustedState.whatsapp && <p>WhatsApp opened with your order ({orderRef}) to +{STORE_CONFIG.sellerWhatsApp}. Tap send in WhatsApp to deliver it.</p>}
                      {untrustedState.email && <p>Email order prepared ({orderRef}).</p>}
                      {untrustedState.apiNote && <p>{untrustedState.apiNote}</p>}
                    </div>
                  )}
                </div>
              )}

              {sent && (
                <div className="co-done">
                  <div>
                    <strong>Order {orderRef} saved on this device</strong>
                    <p>Follow it up any time from your bag. Sent it? You can empty the bag now.</p>
                  </div>
                  <button type="button" className="bag-cta" onClick={finishOrder}>
                    Done, empty my bag
                  </button>
                </div>
              )}
            </div>

            <aside className="co-summary">
              <span className="co-label">Order summary</span>
              <ul className="co-items">
                {items.map(x => {
                  const p = BY_ID[x.id];
                  const tier = p.qualities?.length > 1 ? tierInfo(p, x.tier)?.[1] : null;
                  const price = unitPrice(p, x.tier);
                  return (
                    <li key={`${x.id}-${x.c}-${x.size}-${x.tier || ''}`}>
                      <div className="co-item-thumb">
                        <Thumb id={x.id} c={x.c} />
                      </div>
                      <div className="co-item-info">
                        <strong>{p.name}</strong>
                        <span>
                          {COLORS[x.c][0]} · {x.size}
                          {tier ? ` · ${tier}` : ''} · Qty {x.qty}
                        </span>
                      </div>
                      <b>{money(price * x.qty)}</b>
                    </li>
                  );
                })}
              </ul>
              <div className="co-totals">
                <div>
                  <span>Flow</span>
                  <span>{flow === 'trusted' ? 'Pay online' : 'Email / WhatsApp'}</span>
                </div>
                <div>
                  <span>Subtotal</span>
                  <span>{money(total)}</span>
                </div>
                <div>
                  <span>{shipping.label}</span>
                  <span>{shipping.feeText}</span>
                </div>
                {shipping.eta && (
                  <div>
                    <span>Estimated delivery</span>
                    <span>{shipping.eta}</span>
                  </div>
                )}
                <div className="grand">
                  <span>Total</span>
                  <b>{money(grand)}</b>
                </div>
                {shipping.fee === null && delivery.method !== 'pickup' && (
                  <p className="co-fee-note">{delivery.method === 'agency' ? '+ agency fee, paid on collection' : '+ delivery fee, confirmed by the seller'}</p>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
