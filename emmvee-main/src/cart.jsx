import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BY_ID } from './data/products';

const CartContext = createContext(null);
const KEY = 'emmvee-bag';

const load = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(i => BY_ID[i.id]) : [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable: bag just won't persist */
    }
  }, [items]);

  const add = useCallback((id, c, size, qty = 1) => {
    setItems(list => {
      const i = list.findIndex(x => x.id === id && x.c === c && x.size === size);
      if (i < 0) return [...list, { id, c, size, qty }];
      return list.map((x, n) => (n === i ? { ...x, qty: x.qty + qty } : x));
    });
  }, []);

  const setQty = useCallback((index, qty) => {
    setItems(list => (qty <= 0 ? list.filter((_, n) => n !== index) : list.map((x, n) => (n === index ? { ...x, qty } : x))));
  }, []);

  const value = useMemo(
    () => ({
      items,
      add,
      setQty,
      open,
      setOpen,
      count: items.reduce((n, x) => n + x.qty, 0),
      total: items.reduce((n, x) => n + x.qty * BY_ID[x.id].price, 0)
    }),
    [items, add, setQty, open]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
