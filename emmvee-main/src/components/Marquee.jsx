import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { prefersReduced } from '../scroll';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const WORDS = ['Celebrate', 'Every', 'Step'];

/** Big black band of type. It drifts on its own and speeds up / reverses with the scroll. */
export default function Marquee() {
  const root = useRef(null);

  useGSAP(
    () => {
      if (prefersReduced()) return;
      const loop = gsap.to('.mq-track', { xPercent: -50, duration: 26, ease: 'none', repeat: -1 });
      // One speed tween at a time: scroll speeds the band up, then it eases back to its normal drift.
      let settle = null;
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top bottom',
        end: 'bottom top',
        onUpdate: self => {
          const boost = gsap.utils.clamp(-6, 6, self.getVelocity() / 260);
          const v = Math.abs(boost) > 1 ? boost : self.direction;
          gsap.to(loop, { timeScale: v, duration: 0.3, overwrite: true });
          settle?.kill();
          settle = gsap.delayedCall(0.35, () => gsap.to(loop, { timeScale: self.direction, duration: 1.2, overwrite: true }));
        }
      });
      return () => settle?.kill();
    },
    { scope: root }
  );

  return (
    <div className="mq" ref={root} aria-hidden="true">
      <div className="mq-track">
        {[0, 1, 2, 3].map(k =>
          WORDS.map((w, i) => (
            <span key={`${k}${w}`} className={i === 1 ? 'out' : ''}>
              {w}
              <i />
            </span>
          ))
        )}
      </div>
    </div>
  );
}
