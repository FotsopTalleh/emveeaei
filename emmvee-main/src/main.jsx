import React from 'react';
import { createRoot } from 'react-dom/client';
import 'lenis/dist/lenis.css';
import './styles.css';
import App from './App';
import { CartProvider } from './cart';
import { registerServiceWorker } from './pwa';

const root = createRoot(document.getElementById('root'));
if (/^\/rider\/?$/.test(window.location.pathname)) {
  // Riders get their own small app (loaded separately, so shoppers never download it).
  import('./rider/RiderApp').then(({ default: RiderApp }) => root.render(<RiderApp />));
} else {
  root.render(
    <CartProvider>
      <App />
    </CartProvider>
  );
}

registerServiceWorker();
