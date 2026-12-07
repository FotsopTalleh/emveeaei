import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Magnet from './reactbits/Magnet';
import { scroller, prefersReduced } from '../scroll';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const IMAGES = Array.from({ length: 10 }, (_, i) => `/images/fp/look/${String(i + 1).padStart(2, '0')}.jpg`);
const COUNT = IMAGES.length * 2; // two copies so the row loops seamlessly
const PITCH = 196;
const LOOP = COUNT * PITCH;
const SPEED = 50; // frame units per second, right to left

export default function Hero() {
  const hero = useRef(null);
  const car = useRef(null);

  // Curved, auto-scrolling, draggable image carousel.
  useEffect(() => {
    const root = hero.current;
    const row = car.current;
    const cards = Array.from(row.children);
    const reduce = prefersReduced();
    const s = { scroll: 0, vel: 0, drag: false, lastX: 0, lastT: 0, moved: 0, W: 0, band: 0, u: 1, R: 706, visible: true };

    const measure = () => {
      const phone = window.innerWidth <= 820;
      s.W = row.clientWidth;
      s.u = phone ? s.W / 640 : Math.min(window.innerWidth / 1440, root.clientHeight / 1080);
      s.R = phone ? 314 : 706;
      if (phone) root.style.removeProperty('--u');
      else root.style.setProperty('--u', `${s.u}px`);
      row.style.setProperty('--cu', `${s.u}px`);
      s.band = row.clientHeight;
    };

    // Each card is a fixed-size box; the curve comes from a GPU-composited 3D tilt + scale (no per-frame
    // layout, no clip-path repaints). Cards on the right turn their outer edge towards the viewer, like the
    // inside of a cylinder, so outer edges read taller than inner ones.
    const shown = new Array(COUNT).fill(null);
    const render = () => {
      const { u, R, W, band } = s;
      const P = 700 * u;
      for (let i = 0; i < COUNT; i++) {
        const el = cards[i];
        let t = (((i * PITCH - s.scroll) % LOOP) + LOOP) % LOOP;
        if (t >= LOOP / 2) t -= LOOP;
        const x = t * (1 + 0.083 * (t / R) ** 2);
        const d = Math.min(1.3, Math.abs(x) / R);
        const k = 1 + 0.3 * d * d;
        const vis = (Math.abs(x) - 110 * k) * u <= W / 2 + 4;
        if (vis !== shown[i]) {
          el.style.visibility = vis ? 'visible' : 'hidden';
          shown[i] = vis;
        }
        if (!vis) continue;
        const ry = -Math.sign(x) * d * 34;
        const tx = W / 2 + x * u - 85 * u;
        const ty = band / 2 - 12 * d * d * u - 140 * u;
        el.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) perspective(${P.toFixed(0)}px) rotateY(${ry.toFixed(2)}deg) scale(${k.toFixed(4)})`;
      }
    };

    const tick = (_time, delta) => {
      if (!s.visible) return;
      const dt = Math.min(delta, 100) / 1000;
      if (!s.drag) {
        s.scroll += ((reduce ? 0 : SPEED) + s.vel) * dt;
        s.vel *= 0.05 ** dt; // momentum decays ~95% per second
        if (Math.abs(s.vel) < 0.5) s.vel = 0;
      }
      render();
    };

    const down = e => {
      if (e.button) return;
      s.drag = true;
      s.vel = 0;
      s.moved = 0;
      s.lastX = e.clientX;
      s.lastT = performance.now();
      row.setPointerCapture(e.pointerId);
      row.classList.add('is-drag');
    };
    const move = e => {
      if (!s.drag) return;
      const now = performance.now();
      const dx = e.clientX - s.lastX;
      const dt = Math.max(1, now - s.lastT) / 1000;
      s.scroll -= dx / s.u;
      s.vel = s.vel * 0.6 + (-dx / s.u / dt) * 0.4;
      s.moved += Math.abs(dx);
      s.lastX = e.clientX;
      s.lastT = now;
    };
    const up = e => {
      if (!s.drag) return;
      s.drag = false;
      row.classList.remove('is-drag');
      if (performance.now() - s.lastT > 90) s.vel = 0;
      if (e.type === 'pointerup' && s.moved < 6) scroller.to('#shop');
    };

    const io = new IntersectionObserver(([entry]) => (s.visible = entry.isIntersecting));
    io.observe(row);
    measure();
    render();
    gsap.ticker.add(tick);
    window.addEventListener('resize', measure);
    row.addEventListener('pointerdown', down);
    row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', up);
    row.addEventListener('pointercancel', up);
    return () => {
      io.disconnect();
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', measure);
      row.removeEventListener('pointerdown', down);
      row.removeEventListener('pointermove', move);
      row.removeEventListener('pointerup', up);
      row.removeEventListener('pointercancel', up);
    };
  }, []);

  // One-time entrance sequence.
  useGSAP(
    () => {
      if (prefersReduced()) return;
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: hero.current, start: 'top 65%', once: true } });
      tl.from('.hero-badge', { scale: 0.7, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.15)
        .from('.hero-h .hl > span', { yPercent: 60, opacity: 0, filter: 'blur(14px)', duration: 0.9, stagger: 0.12 }, 0.28)
        .from('.hero-sub', { y: 18, opacity: 0, duration: 0.7 }, 0.62)
        .from('.hero-car', { y: 90, opacity: 0, duration: 1.1 }, 0.55)
        .from('.hero-cta', { scale: 0.6, opacity: 0, duration: 0.7, ease: 'back.out(1.8)' }, 1)
        .from('.hero-doodles path', { strokeDashoffset: 1, duration: 0.8, stagger: 0.1, ease: 'power2.inOut' }, 1.1)
        .from('.note', { opacity: 0, duration: 0.6, stagger: 0.15 }, 1.25)
        .from('.hero-meta', { opacity: 0, duration: 0.8 }, 1.3);
    },
    { scope: hero }
  );

  return (
    <section className="hero" id="look" ref={hero}>
      <div className="hero-frame">
        <div className="hero-badge">
          <i /> The lookbook
        </div>
        <h2 className="hero-h">
          <span className="hl">
            <span>Every Step</span>
          </span>
          <span className="hl l2">
            <span>Leaves a Mark.</span>
          </span>
        </h2>
        <p className="hero-sub">
          The Footprints collection, shot in the studio and out on the road. <br />
          Hoodies, varsity jackets, box-logo tees and caps, worn the way <br />
          they were meant to be worn.
        </p>

        <svg className="hero-doodles" viewBox="0 0 1440 1080" aria-hidden="true">
          <path pathLength="1" d="M263 409 L281 377" />
          <path pathLength="1" d="M283 409 L301 377" />
          <path pathLength="1" d="M1270 396 C1312 442 1274 498 1198 512" />
          <path pathLength="1" d="M1216 497 L1196 512 L1217 525" />
          <path pathLength="1" d="M566 966 C586 980 606 972 618 952" />
          <path pathLength="1" d="M604 951 L619 950 L620 965" />
        </svg>
        <div className="note n1">
          Celebrate
          <br />
          every step
        </div>
        <div className="note n2">Start here</div>

        <div className="hero-cta">
          <Magnet padding={60} magnetStrength={3}>
            <a
              className="cta-ring"
              href="#shop"
              onClick={e => {
                e.preventDefault();
                scroller.to('#shop');
              }}
            >
              <span className="cta-btn">Shop the Drop</span>
            </a>
          </Magnet>
        </div>
      </div>

      <div className="hero-meta left" aria-hidden="true">
        <i /> Drag the photos
      </div>
      <div className="hero-meta right" aria-hidden="true">
        Footprints <b>/</b> Lookbook
      </div>

      <div className="hero-car" ref={car} aria-label="Lookbook photos. Drag to browse." role="group">
        {Array.from({ length: COUNT }, (_, i) => (
          <div className="hc" key={i}>
            <img src={IMAGES[i % IMAGES.length]} alt="" draggable="false" decoding="async" />
            <span className="hc-tag" aria-hidden="true">
              <svg viewBox="0 0 16 16">
                <path d="M8 3v10M3 8h10" />
              </svg>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
