import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { scroller, prefersReduced } from './scroll';
import Header, { BagFab } from './components/Header';
import HeroMain from './components/HeroMain';
import Categories from './components/Categories';
import Hero from './components/Hero';
import Marquee from './components/Marquee';
import FitRoom from './components/FitRoom';
import Shop from './components/Shop';
import Statement from './components/Statement';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import Gallery from './components/Gallery';
import Search from './components/Search';
import BottomNav from './components/BottomNav';
import InstallPrompt from './components/InstallPrompt';
import Deliveries from './components/Deliveries';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  // Lenis smooth scroll, driven by GSAP's ticker and kept in sync with ScrollTrigger.
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const lenis = new Lenis({ autoRaf: false });
    scroller.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const raf = time => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      scroller.lenis = null;
    };
  }, []);

  return (
    <>
      <Header />
      <main>
        <HeroMain />
        <Categories />
        <Hero />
        <Marquee />
        <FitRoom />
        <Shop />
        <Gallery />
        <Statement />
        <Deliveries />
      </main>
      <Footer />
      <BagFab />
      <BottomNav />
      <InstallPrompt />
      <Search />
      <CartDrawer />
      <CheckoutModal />
    </>
  );
}
