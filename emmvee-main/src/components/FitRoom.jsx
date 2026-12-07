import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Mannequin, Thumb } from './Garment';
import { BY_ID, CATEGORIES, COLORS, PRODUCTS, defaultSize, itemsOf, money, optionalSlot, slotOf } from '../data/products';
import { useCart } from '../cart';
import { prefersReduced } from '../scroll';

gsap.registerPlugin(ScrollTrigger);

// Cards on the arc: whole copies of the category's pieces (at least ~9) so the arc loops seamlessly.
const cardsFor = n => n * Math.max(2, Math.ceil(9 / n));
const MAX_CARDS = 12;
const INITIAL = { cap: { id: 'snapback', c: 'black' }, top: { id: 'celebrate-hoodie', c: 'black' }, outer: null, bottom: { id: 'fleece-shorts', c: 'black' } };
const HIDDEN = 'inset(0% 0% 100% 0%)';
const mod = (n, m) => ((n % m) + m) % m;
// Only touch the DOM when a style actually changes (rewriting identical values every frame still costs).
const setStyle = (el, prop, v) => {
  const k = `_${prop}`;
  if (el[k] !== v) {
    el.style[prop] = v;
    el[k] = v;
  }
};

/** Text that rolls up when it changes. */
function Roll({ text, className = '' }) {
  const [pair, setPair] = useState({ cur: text, prev: null, k: 0 });
  if (pair.cur !== text) setPair({ cur: text, prev: pair.cur, k: pair.k + 1 });
  return (
    <span className={`roll ${className}`}>
      {pair.prev !== null && (
        <span key={`p${pair.k}`} className="roll-out" aria-hidden="true">
          {pair.prev}
        </span>
      )}
      <span key={`c${pair.k}`} className={pair.k ? 'roll-in' : ''}>
        {pair.cur}
      </span>
    </span>
  );
}

export default function FitRoom() {
  const { add, setOpen } = useCart();
  const root = useRef(null);
  const stage = useRef(null);
  const cardEls = useRef([]);
  const ghost = useRef(null);
  const room = useRef(null);
  const cursor = useRef(null);
  const tabsEl = useRef(null);
  const pill = useRef(null);
  const nextEl = useRef(null);
  const gridEl = useRef(null);
  const scanEl = useRef(null);
  const scanTl = useRef(null);
  const lastScan = useRef('');
  const live = useRef({});
  const st = useRef({ per: 5, cards: 10, pos: 0, target: 0, drag: false, settled: '', cat: 0, intro: 0, started: false, inView: false, sx: 0, sy: 0, tx: 0, ty: 0, cx: 0, cy: 0, mx: 0, my: 0 });

  const [cat, setCat] = useState(0);
  const [sel, setSel] = useState(0);
  const [outfit, setOutfit] = useState(INITIAL);
  const [shown, setShown] = useState(null);
  const [next, setNext] = useState(null);
  const [scanId, setScanId] = useState(0);
  const [colorPick, setColorPick] = useState({});
  const [sizes, setSizes] = useState({});
  const [started, setStarted] = useState(false);
  const [added, setAdded] = useState('');

  const category = CATEGORIES[cat];
  const items = itemsOf(category.id);
  const PER = items.length;
  const CARDS = cardsFor(PER);
  st.current.per = PER;
  st.current.cards = CARDS;
  const item = items[sel];
  const color = colorPick[item.id] ?? item.colors[0];
  const size = sizes[category.id] ?? defaultSize(category.id);
  const slot = slotOf(item);
  const worn = outfit[slot]?.id === item.id;
  live.current = { colorPick, outfit, cat };

  /* ---------- outfit changes ---------- */

  const wear = useCallback((catIdx, idx) => {
    const c = CATEGORIES[catIdx];
    const p = itemsOf(c.id)[idx];
    const col = live.current.colorPick[p.id] ?? p.colors[0];
    setSel(idx);
    // The varsity jacket is buttoned and would hide a newly picked top, so picking a top takes the jacket off.
    setOutfit(o => ({ ...o, ...(slotOf(p) === 'top' ? { outer: null } : {}), [slotOf(p)]: { id: p.id, c: col } }));
  }, []);

  const goTab = useCallback((n, toIdx, apply = true) => {
    const s = st.current;
    const c = CATEGORIES[n];
    const list = itemsOf(c.id);
    const wornIdx = list.findIndex(p => p.id === live.current.outfit[slotOf(p)]?.id);
    const idx = toIdx ?? Math.max(0, wornIdx);
    const base = Math.round(s.target);
    s.target = base - mod(base, list.length) + idx;
    s.per = list.length;
    s.cards = cardsFor(list.length);
    s.cat = n;
    s.settled = `${n}:${idx}`;
    setCat(n);
    setSel(idx);
    if (apply) wear(n, idx); // picking a tab dresses the mannequin straight away
  }, [wear]);

  const step = useCallback(d => {
    const s = st.current;
    s.target = Math.round(s.target) + d;
    const idx = mod(s.target, s.per);
    s.settled = `${s.cat}:${idx}`;
    wear(s.cat, idx);
  }, [wear]);

  const pickColor = c => {
    setColorPick(m => ({ ...m, [item.id]: c }));
    setOutfit(o => ({ ...o, [slot]: { id: item.id, c } }));
  };

  const takeOff = () => setOutfit(o => ({ ...o, [slot]: null }));

  const reset = () => {
    setColorPick({});
    live.current.outfit = INITIAL;
    setOutfit(INITIAL);
    goTab(0, 0, false);
  };

  const shuffle = () => {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const entry = p => ({ id: p.id, c: pick(p.colors) });
    const look = {
      top: entry(pick(PRODUCTS.filter(p => slotOf(p) === 'top' && p.cat !== 'active'))),
      bottom: entry(pick(itemsOf('bottoms'))),
      cap: Math.random() < 0.65 ? entry(pick(itemsOf('caps'))) : null,
      outer: null
    };
    setColorPick(m => {
      const n = { ...m };
      Object.values(look).forEach(e => e && (n[e.id] = e.c));
      return n;
    });
    live.current.outfit = look;
    setOutfit(look);
    // Re-centre the arc on whatever is now worn in the open category, without re-applying it.
    const idx = Math.max(0, items.findIndex(p => p.id === look[slotOf(p)]?.id));
    goTab(cat, idx, false);
  };

  const flash = label => {
    setAdded(label);
    window.setTimeout(() => setAdded(''), 1400);
  };

  const addItem = () => {
    add(item.id, color, size);
    flash('item');
  };

  const addLook = () => {
    Object.values(outfit).forEach(e => {
      if (!e) return;
      const c = BY_ID[e.id].cat;
      add(e.id, e.c, sizes[c] ?? defaultSize(c));
    });
    flash('look');
    setOpen(true);
  };

  /* ---------- try-on scan ---------- */

  useEffect(() => {
    if (!started) return;
    const json = JSON.stringify(outfit);
    if (json === lastScan.current) return;
    lastScan.current = json;
    if (prefersReduced()) {
      setShown(outfit);
      return;
    }
    setNext(outfit);
    setScanId(n => n + 1);
  }, [outfit, started]);

  useLayoutEffect(() => {
    if (!scanId) return;
    const target = next;
    const ease = 'power2.inOut';
    scanTl.current?.kill();
    scanTl.current = gsap
      .timeline({ onComplete: () => setShown(target) })
      .fromTo(nextEl.current, { clipPath: HIDDEN }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.95, ease }, 0)
      .fromTo(nextEl.current, { scale: 1.012 }, { scale: 1, duration: 1.1, ease: 'power2.out' }, 0)
      .fromTo(gridEl.current, { clipPath: HIDDEN }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.546, ease: 'none' }, 0)
      .to(gridEl.current, { clipPath: 'inset(100% 0% 0% 0%)', duration: 0.546, ease: 'none' }, 0.546)
      .fromTo(scanEl.current, { top: '0%', scaleX: 0.2, opacity: 0 }, { top: '6%', scaleX: 1, opacity: 1, duration: 0.076, ease: 'none' }, 0)
      .to(scanEl.current, { top: '94%', duration: 0.8, ease }, 0.076)
      .to(scanEl.current, { top: '100%', scaleX: 0.2, opacity: 0, duration: 0.076, ease: 'none' }, 0.876);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId]);

  // Once the new outfit is the base layer, hide the overlay again.
  useLayoutEffect(() => {
    if (nextEl.current) gsap.set(nextEl.current, { clipPath: HIDDEN });
    if (gridEl.current) gsap.set(gridEl.current, { clipPath: HIDDEN });
  }, [shown]);

  /* ---------- tab pill ---------- */

  useLayoutEffect(() => {
    const place = () => {
      const btn = tabsEl.current?.querySelectorAll('button')[cat];
      if (!btn || !pill.current) return;
      pill.current.style.width = `${btn.offsetWidth}px`;
      pill.current.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    place();
    document.fonts?.ready.then(place);
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [cat]);

  /* ---------- "Try on" from the shop grid ---------- */

  useEffect(() => {
    const on = e => {
      const p = BY_ID[e.detail?.id];
      if (!p) return;
      const n = CATEGORIES.findIndex(c => c.id === p.cat);
      const idx = itemsOf(p.cat).findIndex(x => x.id === p.id);
      if (e.detail.c) {
        live.current.colorPick = { ...live.current.colorPick, [p.id]: e.detail.c };
        setColorPick(m => ({ ...m, [p.id]: e.detail.c }));
      }
      goTab(n, idx);
    };
    window.addEventListener('emmvee:tryon', on);
    return () => window.removeEventListener('emmvee:tryon', on);
  }, [goTab]);

  /* ---------- arc, parallax, cursor, input ---------- */

  useEffect(() => {
    const el = root.current;
    const stg = stage.current;
    const s = st.current;
    const reduce = prefersReduced();
    const seeds = Array.from({ length: MAX_CARDS }, (_, i) => i * 1.7);
    let W = el.clientWidth;
    let H = el.clientHeight;
    let phone = W < 768;
    let drag = null;
    let wheelAcc = 0;
    let wheelAt = 0;

    const measure = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      phone = W < 768;
      const cw = phone ? Math.min(W * 0.3, 170) : Math.min(W * 0.148, H * 0.33);
      el.style.setProperty('--CW', `${cw}px`);
    };
    const xs = () => (phone ? [0, 0.36, 0.5, 0.56, 0.6, 0.62] : [0, 0.215, 0.345, 0.432, 0.49, 0.52]);
    const xAt = a => {
      const t = xs();
      const i = Math.min(4, Math.floor(a));
      return (t[i] + (t[i + 1] - t[i]) * Math.min(1, a - i)) * W;
    };

    const frame = time => {
      if (!s.inView) return;
      if (!s.drag) s.pos += (s.target - s.pos) * (reduce ? 1 : 0.2);
      s.sx += (s.tx - s.sx) * 0.06;
      s.sy += (s.ty - s.sy) * 0.06;
      if (s.started && s.intro < 1) s.intro = reduce ? 1 : Math.min(1, s.intro + 0.012);
      const ie = 1 - (1 - s.intro) ** 3;

      const N = s.cards;
      const HALF = N / 2;
      for (let i = 0; i < MAX_CARDS; i++) {
        const card = cardEls.current[i];
        if (!card) continue;
        if (i >= N) {
          card.style.visibility = 'hidden';
          continue;
        }
        const u = mod(i - s.pos + HALF, N) - HALF;
        const a = Math.abs(u);
        const sg = Math.sign(u) || 1;
        let sc;
        let z;
        let ry;
        let op = 1;
        let blur = 0;
        if (a < 1) {
          sc = 0.55 + 0.45 * a;
          z = -260 * (1 - a);
          op = a;
          ry = -sg * 16 * a;
        } else {
          sc = 1 / (1 + 0.3 * (a - 1) ** 1.15);
          z = -110 * (a - 1);
          ry = -sg * (16 + 9 * Math.min(2, a - 1));
          blur = Math.max(0, a - 1.6) * 2.4;
        }
        if (a > 3.4) op = Math.max(0, 1 - (a - 3.4) / 0.8);
        op *= ie;
        if (op < 0.01) {
          card.style.visibility = 'hidden';
          continue;
        }
        const bob = reduce ? 0 : Math.sin(time * 1.1 + seeds[i]) * H * 0.006 * Math.min(1, a);
        const x = sg * xAt(a) * ie;
        const y = bob - (1 - sc) * H * 0.04;
        ry += s.sx * 10;
        // far cards fade a little instead of blurring: a per-frame blur forces a repaint of every card
        if (blur > 0.05) op *= Math.max(0.55, 1 - blur * 0.06);
        if (card.style.visibility !== 'visible') card.style.visibility = 'visible';
        setStyle(card, 'opacity', op.toFixed(3));
        setStyle(card, 'zIndex', String(a < 1 ? 1 : Math.round(100 - 10 * a)));
        setStyle(card, 'transform', `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) perspective(1300px) translateZ(${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${(-s.sy * 6).toFixed(2)}deg) scale(${(sc * (0.6 + 0.4 * ie)).toFixed(4)})`);
      }

      if (room.current) setStyle(room.current, 'transform', `translate3d(${(-s.sx * 22).toFixed(0)}px,${(-s.sy * 14).toFixed(0)}px,0) scale(${(1.08 - 0.03 * ie).toFixed(3)})`);
      if (ghost.current) {
        setStyle(ghost.current, 'transform', `translate3d(calc(-50% - ${(s.sx * 40).toFixed(0)}px),${(-s.sy * 16).toFixed(0)}px,0)`);
        const letters = ghost.current.children;
        for (let i = 0; i < letters.length; i++) {
          setStyle(letters[i], 'transform', `translateY(${((1 - ie) * (60 + 30 * i)).toFixed(0)}px)`);
          setStyle(letters[i], 'opacity', ie.toFixed(2));
        }
      }
      if (cursor.current) {
        s.cx += (s.mx - s.cx) * 0.22;
        s.cy += (s.my - s.cy) * 0.22;
        cursor.current.style.transform = `translate3d(${s.cx.toFixed(1)}px,${s.cy.toFixed(1)}px,0)`;
      }

      // Settled on a new piece: try it on.
      if (s.started && !s.drag && Math.abs(s.target - s.pos) < 0.02) {
        const idx = mod(Math.round(s.target), s.per);
        const key = `${s.cat}:${idx}`;
        if (key !== s.settled) {
          s.settled = key;
          wear(s.cat, idx);
        }
      }
    };

    const setCursor = mode => {
      if (cursor.current) cursor.current.dataset.mode = mode;
    };

    const onMove = e => {
      const r = el.getBoundingClientRect();
      s.mx = e.clientX - r.left;
      s.my = e.clientY - r.top;
      s.tx = s.mx / r.width - 0.5;
      s.ty = s.my / r.height - 0.5;
      if (drag) {
        const now = performance.now();
        const dx = e.clientX - drag.x0;
        s.pos = drag.p0 - dx / (xs()[1] * W);
        drag.v = (e.clientX - drag.lx) / Math.max(1, now - drag.lt);
        drag.lx = e.clientX;
        drag.lt = now;
        drag.moved = Math.max(drag.moved, Math.abs(dx));
        return;
      }
      if (e.target.closest('button, a')) setCursor('btn');
      else if (e.target.closest('.fr-card')) setCursor('try');
      else if (e.target.closest('.fr-stage')) setCursor('drag');
      else setCursor('');
    };
    const onEnter = () => cursor.current?.classList.add('on');
    const onLeave = () => {
      cursor.current?.classList.remove('on');
      s.tx = 0;
      s.ty = 0;
    };

    const onDown = e => {
      if (e.button) return;
      const cardEl = e.target.closest('.fr-card');
      drag = { x0: e.clientX, p0: s.pos, lx: e.clientX, lt: performance.now(), v: 0, moved: 0, card: cardEl ? +cardEl.dataset.i : -1 };
      s.drag = true;
      stg.setPointerCapture(e.pointerId);
      setCursor('drag');
      cursor.current?.classList.add('down');
    };
    const onUp = e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      s.drag = false;
      cursor.current?.classList.remove('down');
      if (e.type === 'pointerup' && d.moved < 6) {
        if (d.card >= 0) {
          const centre = Math.round(d.p0);
          const off = Math.round(mod(d.card - centre + s.cards / 2, s.cards) - s.cards / 2);
          s.target = centre + off;
          // One click picks the piece: it goes on immediately while the rail turns.
          const idx = mod(s.target, s.per);
          s.settled = `${s.cat}:${idx}`;
          wear(s.cat, idx);
        } else {
          s.target = Math.round(d.p0);
        }
        return;
      }
      const flick = performance.now() - d.lt > 90 ? 0 : d.v;
      s.target = Math.round(s.pos - flick * 3.2);
    };

    // Only sideways wheel/trackpad swipes move the arc; vertical scroll stays with the page.
    const onWheel = e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      wheelAcc += e.deltaX;
      const now = performance.now();
      if (Math.abs(wheelAcc) > 60 && now - wheelAt > 260) {
        step(Math.sign(wheelAcc));
        wheelAcc = 0;
        wheelAt = now;
      }
    };
    const onKey = e => {
      if (!s.inView || e.target.closest?.('input, textarea, select')) return;
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    };

    const io = new IntersectionObserver(([entry]) => (s.inView = entry.isIntersecting));
    io.observe(el);
    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top 60%',
      once: true,
      onEnter: () => {
        s.started = true;
        setStarted(true);
      }
    });

    measure();
    gsap.ticker.add(frame);
    window.addEventListener('resize', measure);
    window.addEventListener('keydown', onKey);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('wheel', onWheel, { passive: false });
    stg.addEventListener('pointerdown', onDown);
    stg.addEventListener('pointerup', onUp);
    stg.addEventListener('pointercancel', onUp);
    return () => {
      io.disconnect();
      trigger.kill();
      gsap.ticker.remove(frame);
      window.removeEventListener('resize', measure);
      window.removeEventListener('keydown', onKey);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('wheel', onWheel);
      stg.removeEventListener('pointerdown', onDown);
      stg.removeEventListener('pointerup', onUp);
      stg.removeEventListener('pointercancel', onUp);
    };
  }, [wear, step]);

  return (
    <section className="fit" id="fit" ref={root} aria-label="Fit Room">
      <div className="fit-room" ref={room} />
      <div className="fit-ghost" ref={ghost} aria-hidden="true">
        <span>F</span>
        <span>I</span>
        <span>T</span>
      </div>

      <div className="fit-cap">
        <span className="kicker">Fit Room</span>
        <h2>See it on before you buy it.</h2>
        <p>Pick a category and tap a piece to put it on. Mix caps, tees, hoodies and shorts into one Footprints look.</p>
      </div>

      <div className="fr-tabs glass" ref={tabsEl} role="tablist" aria-label="Categories">
        <span className="fr-pill" ref={pill} />
        {CATEGORIES.map((c, n) => (
          <button key={c.id} role="tab" aria-selected={n === cat} className={n === cat ? 'on' : ''} onClick={() => n !== cat && goTab(n)}>
            {c.short || c.label}
          </button>
        ))}
      </div>

      <div className="fr-rail glass">
        <button onClick={shuffle} aria-label="Shuffle a random look" title="Shuffle look">
          <svg viewBox="0 0 24 24">
            <path d="M3 7h3.5c2 0 3.4 1 4.5 2.8l2 3.4c1.100 1.800 2.500 2.800 4.500 2.800H21M21 16l-3-3M21 16l-3 3M3 17h3.500c1.300 0 2.400-.5 3.300-1.400M21 8h-3.500c-1.300 0-2.400.5-3.300 1.400M21 8l-3-3M21 8l-3 3" />
          </svg>
        </button>
        <button onClick={reset} aria-label="Reset the look" title="Reset look">
          <svg viewBox="0 0 24 24">
            <path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v5h5" />
          </svg>
        </button>
        <button className={added === 'look' ? 'ok' : ''} onClick={addLook} aria-label="Add the full look to your bag" title="Add full look to bag">
          <svg viewBox="0 0 24 24">
            <path d="M5 8h14l-1 12H6L5 8ZM9 8V6.500a3 3 0 0 1 6 0V8M12 12v5M9.500 14.500h5" />
          </svg>
        </button>
      </div>

      <button className="fr-arrow prev glass" onClick={() => step(-1)} aria-label="Previous piece">
        <svg viewBox="0 0 16 16">
          <path d="M10 3 5 8l5 5" />
        </svg>
      </button>
      <button className="fr-arrow next glass" onClick={() => step(1)} aria-label="Next piece">
        <svg viewBox="0 0 16 16">
          <path d="m6 3 5 5-5 5" />
        </svg>
      </button>

      <div className="fr-stage" ref={stage}>
        <div className="fr-arc">
          {Array.from({ length: CARDS }, (_, i) => {
            const p = items[i % PER];
            return (
              <div className="fr-card glass" key={i} data-i={i} ref={n => (cardEls.current[i] = n)}>
                <Thumb id={p.id} c={colorPick[p.id]} className="g" />
                <span className="nm">{p.name}</span>
                <span className="pr">{money(p.price)}</span>
                <i className="sheen" />
              </div>
            );
          })}
        </div>
      </div>

      <div className="fr-model">
        {shown && (
          <div className="layer">
            <Mannequin outfit={shown} />
          </div>
        )}
        <div className="layer next" ref={nextEl}>
          {next && <Mannequin outfit={next} />}
        </div>
        <div className="grid" ref={gridEl} />
        <div className="scan" ref={scanEl} />
      </div>

      <div className="fr-buy glass">
        <div className="fr-thumb">
          <Thumb key={`${item.id}${color}`} id={item.id} c={color} />
        </div>
        <div className="fr-info">
          <Roll text={item.name} className="nm" />
          <Roll text={money(item.price)} className="pr" />
        </div>
        <div className="fr-opt">
          <span className="lab">Size</span>
          <div className="chips">
            {category.sizes.map(z => (
              <button key={z} className={z === size ? 'on' : ''} aria-pressed={z === size} onClick={() => setSizes(m => ({ ...m, [category.id]: z }))}>
                {z}
              </button>
            ))}
          </div>
        </div>
        <div className="fr-opt">
          <Roll text={`Colour · ${COLORS[color][0]}`} className="lab" />
          <div className="dots">
            {item.colors.map(c => (
              <button key={c} className={c === color ? 'on' : ''} style={{ background: COLORS[c][1] }} aria-label={COLORS[c][0]} aria-pressed={c === color} onClick={() => pickColor(c)} />
            ))}
          </div>
        </div>
        <div className="fr-act">
          <button className="fr-add" onClick={addItem}>
            {added === 'item' ? 'Added ✓' : 'Add to bag'}
          </button>
          {optionalSlot(slot) && worn && (
            <button className="fr-off" onClick={takeOff}>
              Take off
            </button>
          )}
        </div>
      </div>

    </section>
  );
}
