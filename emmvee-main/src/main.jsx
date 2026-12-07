import React from 'react';
import { createRoot } from 'react-dom/client';
import 'lenis/dist/lenis.css';
import './styles.css';
import App from './App';
import { CartProvider } from './cart';

createRoot(document.getElementById('root')).render(
  <CartProvider>
    <App />
  </CartProvider>
);
