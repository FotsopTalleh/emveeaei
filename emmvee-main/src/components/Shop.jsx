import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import SplitText from './reactbits/SplitText';
import { Thumb } from './Garment';
import { BagIcon } from './Header';
import { BY_ID, CATEGORIES, CAT_BY_ID, COLORS, DETAILS, PRODUCTS, defaultSize, defaultTier, money, unitPrice } from '../data/products';
import { photoAlt, photoSrc, photosFor } from '../data/photos';
import { useCart } from '../cart';
import { scroller, prefersReduced } from '../scroll';
import { openWhatsApp, productEnquiry } from '../whatsapp';
import { WhatsAppIcon } from './icons';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const tryOn = (id, c) => {
  window.dispatchEvent(new CustomEvent('emmvee:tryon', { detail: { id, c } }));
  scroller.to('#fit');
};

/** Open a product's view from anywhere on the page (search, gallery "shop the look"). */
export const openProduct = (id, c) => window.dispatchEvent(new CustomEvent('emmvee:product', { detail: { id, c } }));

function ProductCard({ p, onOpen }) {
  const [c, setC] = useState(p.colors[0]);
  const worn = photosFor(p.id, c)[0];
  return (
    <article className="pc">
      <div className="pc-tile">
        <button className="pc-open" onClick={() => onOpen(p, c)} aria-label={`View ${p.name}`}>
          <Thumb id={p.id} c={c} />
          {worn && <img className="pc-photo" src={photoSrc(worn.name)} alt="" loading="lazy" draggable="false" />}
        </button>
        <span className="pc-tag">New</span>
        <button className="pc-try" onClick={() => tryOn(p.id, c)}>
          Try on
        </button>
      </div>
      <div className="pc-row">
        <h3>
          <button onClick={() => onOpen(p, c)}>{p.name}</button>
        </h3>
        <div className="dots" role="group" aria-label="Colour">
          {p.colors.map(k => (
            <button key={k} className={k === c ? 'on' : ''} style={{ background: COLORS[k][1] }} aria-label={COLORS[k][0]} aria-pressed={k === c} onClick={() => setC(k)} />
          ))}
        </div>
      </div>
      <span className="pc-price">{money(p.price)}</span>
    </article>
  );
}

/** Product view: gallery of colourways, sizes, add to bag. */
function ProductView({ p, start, onClose }) {
  const { add, setOpen, items } = useCart();
  const cat = CAT_BY_ID[p.cat];
  const info = DETAILS[p.cat];
  const [c, setC] = useState(start);
  const [size, setSize] = useState(defaultSize(p.cat));
  const [tier, setTier] = useState(defaultTier(p));
  const [shot, setShot] = useState(null); // null = product mockup, otherwise a worn photo's name
  const [justAdded, setJustAdded] = useState(false);
  const photos = photosFor(p.id, c);
  const current = photos.find(x => x.name === shot);
  const activePrice = unitPrice(p, tier);
  const panel = useRef(null);
  const veil = useRef(null);

  useEffect(() => {
    scroller.lock(true, 'product');
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    if (!prefersReduced()) {
      gsap.fromTo(veil.current, { opacity: 0 }, { opacity: 1, duration: 0.35 });
      gsap.fromTo(panel.current, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' });
    }
    panel.current?.focus();
    return () => {
      scroller.lock(false, 'product');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Is this exact piece (colour, size, quality) already in the bag? Then the button says so and opens
  // the bag, instead of flipping back to "Add to bag" and inviting a second, accidental copy.
  const inBag = items.find(x => x.id === p.id && x.c === c && x.size === size && (x.tier || defaultTier(p)) === tier);
  const addToBag = () => {
    add(p.id, c, size, 1, tier);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };
  const viewBag = () => {
    onClose();
    setOpen(true);
  };

  return (
    <div className="pv" data-lenis-prevent>
      <div className="pv-veil" ref={veil} onClick={onClose} />
      <div className="pv-panel" ref={panel} role="dialog" aria-modal="true" aria-label={p.name} tabIndex={-1}>
        <button className="pv-close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3 3 10 10M13 3 3 13" />
          </svg>
        </button>

        <div className="pv-gallery">
          <div className="pv-thumbs">
            {p.colors.map(k => (
              <button
                key={k}
                className={k === c && !current ? 'on' : ''}
                onClick={() => {
                  setC(k);
                  setShot(null);
                }}
                aria-label={`${COLORS[k][0]} colourway`}
                aria-pressed={k === c && !current}
              >
                <Thumb id={p.id} c={k} />
              </button>
            ))}
            {photos.length > 0 && <span className="pv-thumbs-rule" aria-hidden="true" />}
            {photos.map(x => (
              <button
                key={x.name}
                className={`pv-shot${x.name === shot ? ' on' : ''}`}
                onClick={() => {
                  setShot(x.name);
                  if (p.colors.includes(x.c)) setC(x.c);
                }}
                aria-label={`Photo: ${photoAlt(x.name)}`}
                aria-pressed={x.name === shot}
              >
                <img src={photoSrc(x.name)} alt="" loading="lazy" draggable="false" />
              </button>
            ))}
          </div>
          <div className={`pv-stage${current ? ' is-photo' : ''}`}>
            {current ? (
              <>
                <img key={current.name} className="pv-photo" src={photoSrc(current.name, 'lg')} alt={photoAlt(current.name)} draggable="false" />
                <span className="pv-photo-tag">Worn · {COLORS[current.c]?.[0]}</span>
              </>
            ) : (
              <Thumb key={c} id={p.id} c={c} />
            )}
          </div>
        </div>

        <div className="pv-info">
          <span className="pv-tag">New arrival</span>
          <h2>{p.name}</h2>
          <div className="pv-price">{money(activePrice)}</div>
          <p className="pv-desc">{info.desc}</p>

          <div className="pv-opt">
            <span>
              Colour: <b>{COLORS[c][0]}</b>
            </span>
            <div className="pv-dots">
              {p.colors.map(k => (
                <button key={k} className={k === c ? 'on' : ''} style={{ background: COLORS[k][1] }} aria-label={COLORS[k][0]} aria-pressed={k === c} onClick={() => setC(k)} />
              ))}
            </div>
          </div>
          <div className="pv-opt">
            <span>
              Size: <b>{size}</b>
            </span>
            <div className="pv-sizes">
              {cat.sizes.map(z => (
                <button key={z} className={z === size ? 'on' : ''} aria-pressed={z === size} onClick={() => setSize(z)}>
                  {z}
                </button>
              ))}
            </div>
          </div>
          {p.qualities && p.qualities.length > 1 && (
            <div className="pv-opt">
              <span>
                Quality / Style: <b>{p.qualities.find(q => q[0] === tier)?.[1]}</b>
              </span>
              <div className="pv-sizes">
                {p.qualities.map(([code, label, price]) => (
                  <button key={code} className={code === tier ? 'on' : ''} aria-pressed={code === tier} onClick={() => setTier(code)}>
                    {label} · {money(price)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pv-act">
            {inBag ? (
              <button className={`pv-add pv-in${justAdded ? ' pop' : ''}`} onClick={viewBag} aria-live="polite">
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 8.5 6.5 12 13 4.5" />
                </svg>
                {justAdded ? 'Added to bag' : 'In your bag'} · View bag
              </button>
            ) : (
              <button className="pv-add" onClick={addToBag}>
                <BagIcon /> Add to bag
              </button>
            )}
            <button
              className="pv-try"
              onClick={() => {
                onClose();
                window.setTimeout(() => tryOn(p.id, c), 0);
              }}
            >
              Try it on
            </button>
          </div>
          {inBag && (
            <p className="pv-qty">
              {inBag.qty} in your bag
              <button onClick={addToBag}>Add another</button>
            </p>
          )}
          <button className="pv-wa" onClick={() => openWhatsApp(productEnquiry(p, { c, size, tier }))}>
            <WhatsAppIcon /> Ask about this piece on WhatsApp
          </button>

          <div className="pv-details">
            <h3>Details</h3>
            <ul>
              {info.points.map(t => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Shop() {
  const root = useRef(null);
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState(null);
  const list = filter === 'all' ? PRODUCTS : PRODUCTS.filter(p => p.cat === filter);

  // Category tiles elsewhere on the page can set the filter.
  useEffect(() => {
    const on = e => setFilter(e.detail?.cat || 'all');
    window.addEventListener('emmvee:filter', on);
    return () => window.removeEventListener('emmvee:filter', on);
  }, []);

  // Search results and the gallery open a product view directly.
  useEffect(() => {
    const on = e => {
      const p = BY_ID[e.detail?.id];
      if (!p) return;
      setView({ p, c: p.colors.includes(e.detail.c) ? e.detail.c : p.colors[0] });
    };
    window.addEventListener('emmvee:product', on);
    return () => window.removeEventListener('emmvee:product', on);
  }, []);

  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.fromTo(
        '.pc',
        // force3D: false keeps the waiting cards off the GPU (48 extra layers slowed scrolling above);
        // clearProps hands them back to normal flow once they're in.
        { opacity: 0, y: 28, force3D: false },
        { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.04, force3D: false, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.shop-grid', start: 'top 88%', once: true } }
      );
    },
    { scope: root, dependencies: [filter], revertOnUpdate: true }
  );

  return (
    <section className="shop" id="shop" ref={root}>
      <div className="shop-head">
        <div>
          <span className="kicker">Drop 01</span>
          <SplitText text="New arrivals" tag="h2" className="sec-h" textAlign="left" delay={35} duration={0.9} />
        </div>
        <div className="shop-filters" role="group" aria-label="Filter by category">
          {[{ id: 'all', label: 'All' }, ...CATEGORIES].map(c => (
            <button key={c.id} className={c.id === filter ? 'on' : ''} aria-pressed={c.id === filter} onClick={() => setFilter(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="shop-grid">
        {list.map(p => (
          <ProductCard key={p.id} p={p} onOpen={(prod, c) => setView({ p: prod, c })} />
        ))}
      </div>
      {view && <ProductView key={view.p.id} p={view.p} start={view.c} onClose={() => setView(null)} />}
    </section>
  );
}
