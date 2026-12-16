import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BY_ID, defaultTier, unitPrice } from './data/products';

const CartContext = createContext(null);
const KEY = 'emmvee-bag';
const ORDERS_KEY = 'emmvee-orders';
const MAX_ORDERS = 5;

const load = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(i => BY_ID[i.id]) : [];
  } catch {
    return [];
  }
};

// Orders this device has sent (reference, date, total), so the buyer can follow up on WhatsApp.
const loadOrders = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(o => o && o.ref).slice(0, MAX_ORDERS) : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [open, setOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [orders, setOrders] = useState(loadOrders);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch {
      /* storage unavailable */
    }
  }, [orders]);

  // Same reference sent twice (WhatsApp, then email) is one order: keep the latest copy.
  const recordOrder = useCallback(order => {
    setOrders(list => [order, ...list.filter(o => o.ref !== order.ref)].slice(0, MAX_ORDERS));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable: bag just won't persist */
    }
  }, [items]);

  const add = useCallback((id, c, size, qty = 1, tier) => {
    const chosenTier = tier || defaultTier(BY_ID[id]);
    setItems(list => {
      const i = list.findIndex(x => x.id === id && x.c === c && x.size === size && (x.tier || defaultTier(BY_ID[id])) === chosenTier);
      if (i < 0) return [...list, { id, c, size, tier: chosenTier, qty }];
      return list.map((x, n) => (n === i ? { ...x, qty: x.qty + qty } : x));
    });
  }, []);

  const setQty = useCallback((index, qty) => {
    setItems(list => (qty <= 0 ? list.filter((_, n) => n !== index) : list.map((x, n) => (n === index ? { ...x, qty } : x))));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const value = useMemo(
    () => ({
      items,
      add,
      setQty,
      clear,
      open,
      setOpen,
      checkoutOpen,
      setCheckoutOpen,
      searchOpen,
      setSearchOpen,
      menuOpen,
      setMenuOpen,
      orders,
      recordOrder,
      count: items.reduce((n, x) => n + x.qty, 0),
      total: items.reduce((n, x) => n + x.qty * unitPrice(BY_ID[x.id], x.tier), 0)
    }),
    [items, add, setQty, clear, open, checkoutOpen, searchOpen, menuOpen, orders, recordOrder]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
