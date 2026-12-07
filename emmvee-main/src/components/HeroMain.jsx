import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { scroller, prefersReduced } from '../scroll';

gsap.registerPlugin(useGSAP);

const SLIDES = ['/images/fp/hero/01.jpg', '/images/fp/hero/02.jpg', '/images/fp/hero/03.jpg'];
const SIDE = ['Tees', 'Hoodies', 'Caps'];
const FACTS = [
  ['The Footprints collection', 'Tees, hoodies, shorts & caps', 'M9 4.500c1.700 0 2.700 2 2.700 4.600S10.600 15 9 15s-2.600-3.300-2.600-5.900S7.300 4.500 9 4.500Z M16 9c1.400 0 2.300 1.700 2.300 3.900S17.400 18 16 18s-2.300-2.900-2.300-5.100S14.600 9 16 9Z'],
  ['Try before you buy', 'Every piece, in the Fit Room', 'M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900z'],
  ['Made as sets', 'Tops and bottoms that match', 'M12 4l8 4-8 4-8-4 8-4Z M4 12l8 4 8-4 M4 16l8 4 8-4'],
  ['16 pieces', 'Across five categories', 'M4.500 4.500h6v6h-6z M13.500 4.500h6v6h-6z M4.500 13.500h6v6h-6z M13.500 13.500h6v6h-6z']
];

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2.500 8h11M9.500 4l4 4-4 4" />
  </svg>
);

export default function HeroMain() {
  const root = useRef(null);
  const imgs = useRef([]);
  const prev = useRef(0);
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(true);

  const move = useCallback(d => {
    setAuto(false);
    setIdx(i => (i + d + SLIDES.length) % SLIDES.length);
  }, []);

  // Autoplay until the visitor takes over.
  useEffect(() => {
    if (!auto || prefersReduced()) return undefined;
    const t = window.setInterval(() => setIdx(i => (i + 1) % SLIDES.length), 6000);
    return () => window.clearInterval(t);
  }, [auto]);

  // Slide change: the new photo wipes in over the old one.
  useEffect(() => {
    const from = prev.current;
    if (from === idx) return;
    prev.current = idx;
    const next = imgs.current[idx];
    const old = imgs.current[from];
    if (prefersReduced()) {
      gsap.set(old, { opacity: 0 });
      gsap.set(next, { opacity: 1, clipPath: 'none' });
      return;
    }
    gsap.set(imgs.current, { zIndex: 0 });
    gsap.set(old, { zIndex: 1 });
    gsap.set(next, { zIndex: 2, opacity: 1 });
    gsap.fromTo(next, { clipPath: 'inset(0% 0% 0% 100%)', scale: 1.12 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.2, ease: 'power3.inOut', overwrite: true, onComplete: () => gsap.set(old, { opacity: 0 }) });
  }, [idx]);

  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('.hm-media', { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.3, ease: 'power3.inOut' }, 0)
        .from('.hm-media img', { scale: 1.18, duration: 1.8 }, 0)
        .from('.hm-kicker', { y: 16, opacity: 0, duration: 0.7 }, 0.25)
        .from('.hm-h .ln > span', { yPercent: 108, duration: 1, stagger: 0.12 }, 0.35)
        .from('.hm-rule', { scaleX: 0, duration: 0.7 }, 0.8)
        .from('.hm-p', { y: 16, opacity: 0, duration: 0.7 }, 0.85)
        .from('.hm-btns > *', { y: 18, opacity: 0, duration: 0.6, stagger: 0.1 }, 1)
        .from('.hm-spin', { scale: 0.4, opacity: 0, duration: 0.9, ease: 'back.out(1.6)' }, 1.05)
        .from('.hm-side > *, .hm-count, .hm-arrows', { opacity: 0, duration: 0.7, stagger: 0.06 }, 1.1)
        .from('.hm-strip > div', { y: 16, opacity: 0, duration: 0.6, stagger: 0.08 }, 1.15);
    },
    { scope: root }
  );

  const go = href => e => {
    e.preventDefault();
    scroller.to(href);
  };

  return (
    <div ref={root} id="top">
      <section className="hm">
        <div className="hm-media" aria-hidden="true">
          {SLIDES.map((src, i) => (
            <img key={src} src={src} alt="" ref={n => (imgs.current[i] = n)} style={{ opacity: i === 0 ? 1 : 0 }} draggable="false" />
          ))}
        </div>

        <div className="hm-side">
          {SIDE.map(s => (
            <a key={s} href="#shop" onClick={go('#shop')}>
              {s}
            </a>
          ))}
        </div>

        <div className="hm-copy">
          <span className="hm-kicker">EmmVee-Aei · The Footprints collection</span>
          <h1 className="hm-h">
            <span className="ln">
              <span>Celebrate</span>
            </span>
            <span className="ln">
              <span>
                <em>Every</em> Step.
              </span>
            </span>
          </h1>
          <i className="hm-rule" />
          <p className="hm-p">Hoodies, box-logo tees, crewnecks, shorts and caps from the Footprints collection, made to be worn as full sets.</p>
          <div className="hm-btns">
            <a className="btn btn-dark" href="#shop" onClick={go('#shop')}>
              Shop now <Arrow />
            </a>
            <a className="btn btn-line" href="#fit" onClick={go('#fit')}>
              Try it on
            </a>
          </div>
        </div>

        <a className="hm-spin" href="#fit" onClick={go('#fit')} aria-label="Open the Fit Room">
          <svg className="ring" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <path id="hm-ring" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" />
            </defs>
            <text>
              <textPath href="#hm-ring" textLength="282">
                TRY IT ON — THE FIT ROOM — TRY IT ON — THE FIT ROOM —
              </textPath>
            </text>
          </svg>
          <span className="dot">
            <Arrow />
          </span>
        </a>

        <div className="hm-count" aria-live="polite">
          <span className="num">
            <b key={idx} className="roll-in">
              0{idx + 1}
            </b>
          </span>
          <small>/ 0{SLIDES.length}</small>
        </div>
        <div className="hm-arrows">
          <button onClick={() => move(-1)} aria-label="Previous photo">
            <Arrow />
          </button>
          <button className="next" onClick={() => move(1)} aria-label="Next photo">
            <Arrow />
          </button>
        </div>
      </section>

      <div className="hm-strip">
        {FACTS.map(([t, d, icon]) => (
          <div key={t}>
            <span className="ic" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d={icon} />
              </svg>
            </span>
            <span>
              <strong>{t}</strong>
              <small>{d}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
