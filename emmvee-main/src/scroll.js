// Shared handle on the Lenis instance so any component can scroll to a section.
export const scroller = {
  lenis: null,
  to(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) return;
    if (this.lenis) this.lenis.scrollTo(el, { duration: 1.2 });
    else el.scrollIntoView({ behavior: 'smooth' });
  },
  lock(on) {
    if (this.lenis) on ? this.lenis.stop() : this.lenis.start();
    document.documentElement.style.overflow = on ? 'hidden' : '';
  }
};

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
