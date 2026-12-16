import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import SplitText from './reactbits/SplitText';
import { LOOKBOOK, photoAlt, photoRatio, photoSrc } from '../data/photos';
import { BY_ID, COLORS } from '../data/products';
import { prefersReduced, scroller } from '../scroll';
import { openProduct } from './Shop';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const FIRST = 12; // photos shown before "Show more"

/** Full-screen photo with prev / next, swipe, and "shop this look" links to the pieces in it. */
function Lightbox({ index, onIndex, onClose }) {
  const item = LOOKBOOK[index];
  const panel = useRef(null);
  const swipe = useRef(null);
  const step = useCallback(d => onIndex((index + d + LOOKBOOK.length) % LOOKBOOK.length), [index, onIndex]);

  useEffect(() => {
    scroller.lock(true, 'gallery');
    panel.current?.focus();
    return () => scroller.lock(false, 'gallery');
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  const shop = (id, c) => {
    onClose();
    window.setTimeout(() => openProduct(id, c), 0);
  };

  return (
    <div className="lbx" data-lenis-prevent>
      <div className="lbx-veil" onClick={onClose} />
      <div className="lbx-panel" ref={panel} role="dialog" aria-modal="true" aria-label="Photo" tabIndex={-1}>
        <figure
          className="lbx-fig"
          onPointerDown={e => {
            swipe.current = e.clientX;
          }}
          onPointerUp={e => {
            if (swipe.current === null) return;
            const dx = e.clientX - swipe.current;
            swipe.current = null;
            if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
          }}
        >
          <img key={item.name} src={photoSrc(item.name, 'lg')} alt={photoAlt(item.name)} draggable="false" />
        </figure>
        <div className="lbx-side">
          <span className="kicker">
            {String(index + 1).padStart(2, '0')} / {String(LOOKBOOK.length).padStart(2, '0')}
          </span>
          <p className="lbx-cap">{photoAlt(item.name)}</p>
          {item.shop.length > 0 && (
            <div className="lbx-shop">
              <span>Shop this look</span>
              {item.shop.map(({ id, c }) => (
                <button key={`${id}-${c}`} onClick={() => shop(id, c)}>
                  <i style={{ background: COLORS[c]?.[1] }} />
                  {BY_ID[id]?.name}
                  <small>→</small>
                </button>
              ))}
            </div>
          )}
          <div className="lbx-nav">
            <button onClick={() => step(-1)} aria-label="Previous photo">
              ←
            </button>
            <button onClick={() => step(1)} aria-label="Next photo">
              →
            </button>
          </div>
        </div>
        <button className="lbx-close" onClick={onClose} aria-label="Close photo">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3 3 10 10M13 3 3 13" />
          </svg>
        </button>
      </div>
    </div>
  );
}

/** Gallery of real Footprints photos, studio and street. Tap one to see it large and shop the pieces in it. */
export default function Gallery() {
  const root = useRef(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const list = all ? LOOKBOOK : LOOKBOOK.slice(0, FIRST);

  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.fromTo(
        '.gal-item',
        { opacity: 0, y: 30, force3D: false },
        { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.05, force3D: false, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.gal-grid', start: 'top 85%', once: true } }
      );
    },
    { scope: root }
  );

  return (
    <section className="gal" id="gallery" ref={root}>
      <div className="gal-head">
        <div>
          <span className="kicker">Gallery</span>
          <SplitText text="Worn, not just made." tag="h2" className="sec-h" textAlign="left" delay={35} duration={0.9} />
        </div>
        <p>Real Footprints pieces, in the studio and out in the world. Tap a photo to see it large and shop what's in it.</p>
      </div>

      <div className="gal-grid">
        {list.map((item, i) => (
          <button key={item.name} className="gal-item" style={{ aspectRatio: `1 / ${photoRatio(item.name)}` }} onClick={() => setOpen(i)} aria-label={`Open photo: ${photoAlt(item.name)}`}>
            <img src={photoSrc(item.name)} alt="" loading="lazy" draggable="false" />
            {item.shop.length > 0 && <span className="gal-tag">Shop the look</span>}
          </button>
        ))}
      </div>

      {!all && LOOKBOOK.length > FIRST && (
        <button className="gal-more" onClick={() => setAll(true)}>
          Show all {LOOKBOOK.length} photos
        </button>
      )}

      {open !== null && <Lightbox index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}
