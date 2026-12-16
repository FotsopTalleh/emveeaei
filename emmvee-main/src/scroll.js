// Shared handle on the Lenis instance so any component can scroll to a section.
export const scroller = {
  lenis: null,
  // Who is holding the page still (menu, bag, product, checkout, search, gallery). The page only scrolls
  // again once every holder has let go, so one overlay closing can't unlock the page under another.
  holds: new Set(),
  // Until this time the page is moving on its own (a jump to a section), not because the visitor scrolled.
  jumping: 0,
  to(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) return;
    this.jumping = Date.now() + 1500;
    if (this.lenis) this.lenis.scrollTo(el, { duration: 1.2 });
    else el.scrollIntoView({ behavior: 'smooth' });
  },
  lock(on, who = 'page') {
    if (on) this.holds.add(who);
    else this.holds.delete(who);
    const locked = this.holds.size > 0;
    if (this.lenis) locked ? this.lenis.stop() : this.lenis.start();
    document.documentElement.style.overflow = locked ? 'hidden' : '';
  }
};

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
