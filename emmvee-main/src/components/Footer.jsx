import { Logo } from './Header';
import { CATEGORIES } from '../data/products';
import { scroller } from '../scroll';
import { useInstallPrompt } from '../pwa';

export default function Footer() {
  const { canInstall, install } = useInstallPrompt();
  const go = href => e => {
    e.preventDefault();
    scroller.to(href);
  };
  return (
    <footer className="ftr">
      <div className="ftr-top">
        <div>
          <Logo />
          <p>EmmVee-Aei Clothing. Home of the Footprints collection: tees, hoodies, crewnecks, shorts, caps and activewear.</p>
        </div>
        <nav aria-label="Shop">
          <h4>Shop</h4>
          {CATEGORIES.map(c => (
            <a key={c.id} href="#shop" onClick={go('#shop')}>
              {c.label}
            </a>
          ))}
        </nav>
        <nav aria-label="Explore">
          <h4>Explore</h4>
          <a href="#fit" onClick={go('#fit')}>
            Fit Room
          </a>
          <a href="#gallery" onClick={go('#gallery')}>
            Gallery
          </a>
          <a href="#brand" onClick={go('#brand')}>
            The Brand
          </a>
          <a href="#deliveries" onClick={go('#deliveries')}>
            Deliveries
          </a>
          <a href="#top" onClick={go('#top')}>
            Back to top
          </a>
          {canInstall && (
            <button className="ftr-install" onClick={install}>
              Install the emmvee app
            </button>
          )}
        </nav>
      </div>
      <div className="ftr-word" aria-hidden="true">
        emmvee
      </div>
      <div className="ftr-base">
        © {new Date().getFullYear()} EmmVee-Aei Clothing. All rights reserved. <span>Product mockups based on templates by <a href="https://mockups-design.com" target="_blank" rel="noopener noreferrer">mockups-design.com</a>.</span>
      </div>
    </footer>
  );
}
