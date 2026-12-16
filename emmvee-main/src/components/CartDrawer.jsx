import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Thumb } from './Garment';
import { BY_ID, COLORS, money, tierInfo, unitPrice } from '../data/products';
import { useCart } from '../cart';
import { scroller, prefersReduced } from '../scroll';
import { orderFollowUp, waLink } from '../whatsapp';

/** Orders sent from this device, each with a one-tap WhatsApp follow-up. */
function RecentOrders({ orders }) {
  if (!orders.length) return null;
  return (
    <details className="bag-orders">
      <summary>
        Recent orders <span>{orders.length}</span>
      </summary>
      <ul>
        {orders.map(o => (
          <li key={o.ref}>
            <div>
              <strong>{o.ref}</strong>
              <span>
                {new Date(o.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {o.count} item{o.count === 1 ? '' : 's'} · {money(o.total)}
                {o.feeKnown === false ? ' + delivery' : ''}
              </span>
            </div>
            <a href={waLink(orderFollowUp(o))} target="_blank" rel="noopener noreferrer">
              Track on WhatsApp
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function CartDrawer() {
  const { items, setQty, open, setOpen, setCheckoutOpen, count, total, orders } = useCart();
  const panel = useRef(null);
  const veil = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (!mounted) return undefined;
    const d = prefersReduced() ? 0 : 0.5;
    if (open) {
      scroller.lock(true, 'bag');
      gsap.fromTo(veil.current, { opacity: 0 }, { opacity: 1, duration: d * 0.8 });
      gsap.fromTo(panel.current, { xPercent: 100 }, { xPercent: 0, duration: d, ease: 'power3.out' });
      panel.current.focus();
    } else {
      gsap.to(veil.current, { opacity: 0, duration: d * 0.8 });
      gsap.to(panel.current, {
        xPercent: 100,
        duration: d * 0.8,
        ease: 'power3.in',
        onComplete: () => {
          scroller.lock(false, 'bag');
          setMounted(false);
        }
      });
    }
    return undefined;
  }, [open, mounted]);

  useEffect(() => {
    const onKey = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  if (!mounted) return null;

  const proceedToCheckout = () => {
    setOpen(false);
    window.setTimeout(() => setCheckoutOpen(true), 120);
  };

  return (
    <div className="bag" data-lenis-prevent>
      <div className="bag-veil" ref={veil} onClick={() => setOpen(false)} />
      <aside className="bag-panel" ref={panel} role="dialog" aria-modal="true" aria-label="Your bag" tabIndex={-1}>
        <div className="bag-head">
          <h2>
            Your bag <span>{count}</span>
          </h2>
          <button onClick={() => setOpen(false)} aria-label="Close bag">
            <svg viewBox="0 0 16 16">
              <path d="m3 3 10 10M13 3 3 13" />
            </svg>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="bag-empty">
            <p>Your bag is empty.</p>
            <button
              className="bag-cta"
              onClick={() => {
                setOpen(false);
                scroller.to('#shop');
              }}
            >
              Shop the drop
            </button>
            <RecentOrders orders={orders} />
          </div>
        ) : (
          <>
            <ul className="bag-list">
              {items.map((x, i) => {
                const p = BY_ID[x.id];
                const tier = p.qualities?.length > 1 ? tierInfo(p, x.tier)?.[1] : null;
                const price = unitPrice(p, x.tier);
                return (
                  <li key={`${x.id}-${x.c}-${x.size}-${x.tier || ''}`}>
                    <div className="bag-thumb">
                      <Thumb id={x.id} c={x.c} />
                    </div>
                    <div className="bag-info">
                      <strong>{p.name}</strong>
                      <span>
                        {COLORS[x.c][0]} · {x.size}
                        {tier ? ` · ${tier}` : ''}
                      </span>
                      <div className="qty">
                        <button onClick={() => setQty(i, x.qty - 1)} aria-label={`Remove one ${p.name}`}>
                          −
                        </button>
                        <b>{x.qty}</b>
                        <button onClick={() => setQty(i, x.qty + 1)} aria-label={`Add one ${p.name}`}>
                          +
                        </button>
                      </div>
                    </div>
                    <div className="bag-side">
                      <b>{money(price * x.qty)}</b>
                      <button onClick={() => setQty(i, 0)}>Remove</button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="bag-foot">
              <div className="bag-total">
                <span>Subtotal</span>
                <b>{money(total)}</b>
              </div>
              <button className="bag-cta" onClick={proceedToCheckout}>
                Checkout
              </button>
              <RecentOrders orders={orders} />
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
