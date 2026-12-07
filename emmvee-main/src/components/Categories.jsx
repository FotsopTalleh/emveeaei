import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { scroller, prefersReduced } from '../scroll';

gsap.registerPlugin(ScrollTrigger, useGSAP);

// [shop filter, label, photo]
const TILES = [
  ['tees', 'T-Shirts', '/images/fp/cats/tees.jpg'],
  ['hoodies', 'Hoodies', '/images/fp/cats/hoodies.jpg'],
  ['caps', 'Caps', '/images/fp/cats/caps.jpg'],
  ['active', 'Activewear', '/images/fp/cats/active.jpg']
];

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2.500 8h11M9.500 4l4 4-4 4" />
  </svg>
);

export const openCategory = cat => {
  window.dispatchEvent(new CustomEvent('emmvee:filter', { detail: { cat } }));
  scroller.to('#shop');
};

export default function Categories() {
  const root = useRef(null);
  useGSAP(
    () => {
      if (prefersReduced()) return;
      gsap.from('.cat', { y: 40, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: root.current, start: 'top 82%', once: true } });
    },
    { scope: root }
  );
  return (
    <section className="cats" ref={root} aria-label="Shop by category">
      <div className="cats-head">
        <h2>Shop by category</h2>
        <button onClick={() => openCategory('all')}>
          View all <Arrow />
        </button>
      </div>
      <div className="cats-grid">
        {TILES.map(([id, label, src]) => (
          <button className="cat" key={label} onClick={() => openCategory(id)}>
            <img src={src} alt="" loading="lazy" draggable="false" />
            <span className="cat-txt">
              <strong>{label}</strong>
              <small>
                Shop now <Arrow />
              </small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
