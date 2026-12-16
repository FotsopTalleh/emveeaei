import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCart } from '../cart';
import { scroller, prefersReduced } from '../scroll';
import { HangerIcon, MenuIcon, SearchIcon } from './icons';

export const Logo = () => (
  <span className="logo">
    <span className="logo-word">emmvee</span>
    <span className="logo-tag">Aei Clothing</span>
  </span>
);

const LINKS = [
  ['Home', '#top'],
  ['Shop', '#shop'],
  ['Fit Room', '#fit'],
  ['Lookbook', '#look'],
  ['Gallery', '#gallery'],
  ['The Brand', '#brand'],
  ['Deliveries', '#deliveries']
];

export const BagIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5.500 8.500h13l-.9 11.500H6.400L5.500 8.500ZM9 8.500V7a3 3 0 0 1 6 0v1.500" />
  </svg>
);

/** Top of the page: announcement strip + navbar. Scrolls away with the page (not sticky). */
export default function Header() {
  // The menu opens from here on desktop and from the bottom nav on phones, so its state is shared.
  const { count, setOpen, setSearchOpen, menuOpen: menu, setMenuOpen: setMenu } = useCart();
  const badge = useRef(null);
  const overlay = useRef(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!prefersReduced() && badge.current) gsap.fromTo(badge.current, { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' });
  }, [count]);

  useEffect(() => {
    scroller.lock(menu, 'menu');
    if (menu && overlay.current && !prefersReduced()) {
      gsap.fromTo(overlay.current, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power3.inOut' });
      gsap.fromTo(overlay.current.querySelectorAll('nav a'), { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06, delay: 0.25 });
    }
    const onKey = e => e.key === 'Escape' && setMenu(false);
    if (menu) window.addEventListener('keydown', onKey);
    return () => {
      scroller.lock(false, 'menu');
      window.removeEventListener('keydown', onKey);
    };
  }, [menu, setMenu]);

  const go = href => e => {
    e.preventDefault();
    setMenu(false);
    window.setTimeout(() => scroller.to(href), 0);
  };

  return (
    <div className="top">
      <div className="ann">
        <span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 2.500h5.500l6 6-5 5-6-6V2.500Z" />
            <circle cx="5" cy="5.500" r=".9" />
          </svg>
          The Footprints collection is live
        </span>
        <span className="ann-2">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.500l1.600 4.900L14.500 8l-4.900 1.600L8 14.500 6.400 9.600 1.500 8l4.900-1.600z" />
          </svg>
          Try every piece on in the Fit Room
        </span>
      </div>

      <header className="hdr">
        <a className="hdr-logo" href="#top" onClick={go('#top')} aria-label="emmvee home">
          <Logo />
        </a>

        <nav className="hdr-nav" aria-label="Main">
          {LINKS.map(([label, href], i) => (
            <a key={href} href={href} className={i === 0 ? 'on' : ''} onClick={go(href)}>
              {label}
            </a>
          ))}
        </nav>

        <div className="hdr-r">
          <a className="hdr-ico" href="#fit" onClick={go('#fit')} aria-label="Open the Fit Room" title="Fit Room">
            <HangerIcon />
          </a>
          <button className="hdr-ico hdr-search" onClick={() => setSearchOpen(true)} aria-label="Search the shop" title="Search">
            <SearchIcon />
          </button>
          <button className="hdr-ico" onClick={() => setOpen(true)} aria-label={`Open bag, ${count} items`}>
            <BagIcon />
            <b ref={badge}>{count}</b>
          </button>
          <button className="hdr-ico hdr-menu" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}>
            <MenuIcon />
          </button>
        </div>
      </header>

      {menu && (
        <div className="menu" ref={overlay} data-lenis-prevent>
          <div className="menu-top">
            <Logo />
            <button onClick={() => setMenu(false)} aria-label="Close menu">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m3 3 10 10M13 3 3 13" />
              </svg>
            </button>
          </div>
          <nav aria-label="Menu">
            {LINKS.map(([label, href], i) => (
              <div className="menu-row" key={href}>
                <a href={href} onClick={go(href)}>
                  <small>0{i + 1}</small>
                  {label}
                </a>
              </div>
            ))}
          </nav>
        </div>
      )}
    </div>
  );
}

/** Small bag button that appears once the navbar has scrolled away and the bag has something in it. */
export function BagFab() {
  const { count, setOpen } = useCart();
  const [away, setAway] = useState(false);
  useEffect(() => {
    const on = () => setAway(window.scrollY > 180);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <button className={`fab${away && count > 0 ? ' on' : ''}`} onClick={() => setOpen(true)} aria-label={`Open bag, ${count} items`} tabIndex={away && count > 0 ? 0 : -1}>
      <BagIcon />
      <b>{count}</b>
    </button>
  );
}
