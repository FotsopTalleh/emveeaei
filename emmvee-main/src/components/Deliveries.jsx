import { useCallback, useEffect, useState } from 'react';
import DeliveryChat from './DeliveryChat';
import { STATUS, fcfa, myDeliveries, timeAgo } from '../deliveries/api';

/** Open the deliveries chat from anywhere: a new delivery (no id) or an existing one. */
export const openDelivery = (id = null) => window.dispatchEvent(new CustomEvent('emmvee:delivery', { detail: { id } }));

const STEPS = [
  ['Tell the assistant', 'What it is, where from, where to and who receives it.'],
  ['Pay first', 'MTN Mobile Money or Orange Money. The price is fixed before you pay.'],
  ['Rider says OK', 'Your delivery turns Pending: a rider is on it. Chat with them here.'],
  ['Rider says Done', 'Delivered. The status changes on your phone right away. Records are deleted 30 days later.']
];

/** Section 07: deliveries for anything, not only emmvee pieces. Pay first, then track it in the chat. */
export default function Deliveries() {
  const [open, setOpen] = useState(false); // false, or { id }
  const [mine, setMine] = useState(() => myDeliveries());

  useEffect(() => {
    const onOpen = e => setOpen({ id: e.detail?.id || null });
    window.addEventListener('emmvee:delivery', onOpen);
    // Back from the payment page (or a notification): /?delivery=D-XXXXXX opens that delivery.
    const params = new URLSearchParams(window.location.search);
    const id = params.get('delivery');
    if (id && /^D-[A-Z0-9]{6}$/.test(id)) {
      setOpen({ id });
      // Fapshi adds transId & status, Notch Pay reference, trxref & status: never trusted, the server checks with them
      ['delivery', 'transId', 'status', 'reference', 'trxref', 'notchpay_trxref'].forEach(k => params.delete(k));
      const rest = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
    }
    return () => window.removeEventListener('emmvee:delivery', onOpen);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setMine(myDeliveries());
  }, []);

  return (
    <section className="dlv" id="deliveries">
      <div className="dlv-copy">
        <span className="kicker">07 · Deliveries</span>
        <img className="dlv-logo" src="/brand/falcon-logo-light-v2.webp" alt="Falcon Deliveries: Sharp sharp, time no dey" width="1100" height="298" loading="lazy" />
        <h2 className="sec-h">We deliver more than clothes.</h2>
        <p>
          Falcon Deliveries moves parcels, documents, food, shopping, our pieces or yours. Tell the delivery assistant what to move, pay first with Mobile Money, and
          follow your rider in the chat until it's done.
        </p>
        <button className="btn dlv-go" onClick={() => openDelivery()}>
          Start a delivery
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 8h12M9 3l5 5-5 5" />
          </svg>
        </button>

        {mine.length > 0 && (
          <div className="dlv-mine">
            <h3>Your deliveries</h3>
            <ul>
              {mine.slice(0, 5).map(d => (
                <li key={d.id}>
                  <button onClick={() => openDelivery(d.id)}>
                    <span>
                      <strong>{d.route}</strong>
                      <small>
                        {d.id} · {timeAgo(d.at)} · {d.price ? fcfa(d.price) : 'price to confirm'}
                      </small>
                    </span>
                    <em className={`dlv-st st-${d.status}`}>{STATUS[d.status]?.short || d.status}</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <ol className="dlv-steps">
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <span>0{i + 1}</span>
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>

      {open && <DeliveryChat key={open.id || 'new'} jobId={open.id} onClose={close} />}
    </section>
  );
}
