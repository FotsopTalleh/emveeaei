import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCart } from '../cart';
import { CATEGORIES, CAT_BY_ID, COLORS, PRODUCTS, money } from '../data/products';
import { prefersReduced, scroller } from '../scroll';
import { waLink } from '../whatsapp';
import { STORE_CONFIG } from '../config/store';
import { Thumb } from './Garment';
import { openProduct } from './Shop';
import { SearchIcon, WhatsAppIcon } from './icons';

const fold = s =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Extra words buyers type that aren't in the product names.
const SYNONYMS = {
  tees: 'tee tees t-shirt tshirt shirt top',
  hoodies: 'hoodie hoody sweater sweatshirt crewneck crew jumper pullover',
  bottoms: 'shorts short bottoms pants',
  caps: 'cap caps hat hats snapback bucket',
  active: 'gym training workout sport activewear tank leggings'
};

const INDEX = PRODUCTS.map(p => ({
  p,
  text: fold([p.name, CAT_BY_ID[p.cat]?.label, SYNONYMS[p.cat], ...p.colors.map(c => COLORS[c][0]), ...(p.qualities || []).map(q => q[1])].join(' '))
}));

/** Search overlay: filters the catalogue as you type; a result opens the product view. */
export default function Search() {
  const { searchOpen, setSearchOpen } = useCart();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const input = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!searchOpen) return undefined;
    scroller.lock(true, 'search');
    const onKey = e => e.key === 'Escape' && setSearchOpen(false);
    window.addEventListener('keydown', onKey);
    if (!prefersReduced() && panel.current) gsap.fromTo(panel.current, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out' });
    window.setTimeout(() => input.current?.focus(), 60);
    return () => {
      scroller.lock(false, 'search');
      window.removeEventListener('keydown', onKey);
    };
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    return INDEX.filter(({ p, text }) => (cat === 'all' || p.cat === cat) && words.every(w => text.includes(w))).map(({ p }) => {
      // If the buyer typed a colour, open the product in that colour.
      const c = p.colors.find(k => words.some(w => fold(COLORS[k][0]).startsWith(w))) || p.colors[0];
      return { p, c };
    });
  }, [q, cat]);

  if (!searchOpen) return null;

  const pick = ({ p, c }) => {
    setSearchOpen(false);
    window.setTimeout(() => openProduct(p.id, c), 0);
  };

  const askText = `Hello ${STORE_CONFIG.brandName}, do you have "${q.trim()}"? I couldn't find it on the site.`;

  return (
    <div className="srch" data-lenis-prevent>
      <div className="srch-veil" onClick={() => setSearchOpen(false)} />
      <div className="srch-panel" ref={panel} role="dialog" aria-modal="true" aria-label="Search the shop">
        <form
          className="srch-bar"
          role="search"
          onSubmit={e => {
            e.preventDefault();
            if (results[0]) pick(results[0]);
          }}
        >
          <SearchIcon />
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            placeholder="Search hoodies, caps, black, sky…"
            value={q}
            onChange={e => setQ(e.target.value)}
            aria-label="Search products"
          />
          <button type="button" className="srch-close" onClick={() => setSearchOpen(false)} aria-label="Close search">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m3 3 10 10M13 3 3 13" />
            </svg>
          </button>
        </form>

        <div className="srch-cats" role="group" aria-label="Category">
          {[{ id: 'all', label: 'All' }, ...CATEGORIES].map(c => (
            <button key={c.id} className={c.id === cat ? 'on' : ''} aria-pressed={c.id === cat} onClick={() => setCat(c.id)}>
              {c.short || c.label}
            </button>
          ))}
        </div>

        <p className="srch-count" aria-live="polite">
          {results.length} {results.length === 1 ? 'piece' : 'pieces'}
          {q.trim() ? ` for “${q.trim()}”` : ''}
        </p>

        {results.length > 0 ? (
          <ul className="srch-list">
            {results.map(r => (
              <li key={r.p.id}>
                <button onClick={() => pick(r)}>
                  <span className="srch-thumb">
                    <Thumb id={r.p.id} c={r.c} />
                  </span>
                  <span className="srch-info">
                    <strong>{r.p.name}</strong>
                    <span>
                      {CAT_BY_ID[r.p.cat]?.label} · {r.p.colors.map(k => COLORS[k][0]).join(', ')}
                    </span>
                  </span>
                  <b>{money(r.p.price)}</b>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="srch-empty">
            <p>Nothing matches “{q.trim()}” yet.</p>
            <a className="bag-cta srch-ask" href={waLink(askText)} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> Ask the seller on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
