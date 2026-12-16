import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCart } from '../cart';
import { prefersReduced, scroller } from '../scroll';
import { BagIcon } from './Header';
import { HangerIcon, MenuIcon, SearchIcon } from './icons';

/**
 * App-style bottom navigation (phones, and the installed app on any screen): Fit Room, Search, Bag, Menu.
 * These replace the header icons on those screens. One slim floating bar that slides away while you scroll
 * down through the page and comes back as soon as you scroll up, so it never crowds the content.
 */
export default function BottomNav() {
  const { count, open, setOpen, searchOpen, setSearchOpen, menuOpen, setMenuOpen } = useCart();
  const [tucked, setTucked] = useState(false);
  const [inFit, setInFit] = useState(false);
  const badge = useRef(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!prefersReduced() && badge.current) gsap.fromTo(badge.current, { scale: 1.8 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' });
  }, [count]);

  // Slide away on the way down, back on the way up; always shown near the top and at the very bottom.
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      // A jump to a section (menu link, Fit Room, Shop now) isn't the visitor scrolling: keep the bar.
      if (Date.now() < scroller.jumping) {
        last = y;
        return;
      }
      const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 40;
      if (y < 120 || atEnd) setTucked(false);
      else if (y > last + 6) setTucked(true);
      else if (y < last - 6) setTucked(false);
      last = y;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  // Light up "Fit Room" while that section fills the screen.
  useEffect(() => {
    const fit = document.getElementById('fit');
    if (!fit || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setInFit(e.isIntersecting), { rootMargin: '-45% 0px -45% 0px' });
    io.observe(fit);
    return () => io.disconnect();
  }, []);

  const only = which => {
    setSearchOpen(which === 'search');
    setOpen(which === 'bag');
    setMenuOpen(which === 'menu');
  };

  const current = searchOpen ? 'search' : open ? 'bag' : menuOpen ? 'menu' : inFit ? 'fit' : '';
  const overlay = searchOpen || open || menuOpen;

  const items = [
    {
      id: 'fit',
      label: 'Fit Room',
      icon: <HangerIcon />,
      act: () => {
        only(null);
        setTucked(false);
        window.setTimeout(() => scroller.to('#fit'), 0);
      }
    },
    { id: 'search', label: 'Search', icon: <SearchIcon />, act: () => only(searchOpen ? null : 'search'), expanded: searchOpen },
    { id: 'bag', label: 'Bag', icon: <BagIcon />, act: () => only('bag'), aria: `Bag, ${count} item${count === 1 ? '' : 's'}` },
    { id: 'menu', label: 'Menu', icon: <MenuIcon />, act: () => only(menuOpen ? null : 'menu'), expanded: menuOpen }
  ];

  return (
    <nav className={`bnav${tucked && !overlay ? ' tucked' : ''}${menuOpen ? ' on-dark' : ''}`} aria-label="App navigation">
      {items.map(it => (
        <button
          key={it.id}
          className={`bnav-btn${current === it.id ? ' on' : ''}`}
          onClick={it.act}
          aria-label={it.aria || it.label}
          aria-expanded={it.expanded}
          aria-current={current === it.id ? 'page' : undefined}
        >
          <span className="bnav-ico">
            {it.icon}
            {it.id === 'bag' && count > 0 && <b ref={badge}>{count}</b>}
          </span>
          <span className="bnav-label">{it.label}</span>
        </button>
      ))}
    </nav>
  );
}
