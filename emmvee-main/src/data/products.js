// Catalogue: the Footprints collection by EmmVee-Aei Clothing.
// Product images are mockups: blank garments from mockups-design.com (free for commercial use) with the
// Footprints artwork redrawn and printed onto them. See src/data/garments.json and public/images/fp/garments.
// Prices in Cameroon Francs (FCFA / XAF) based on the Footprints 2.0 Cameroon merch price list.
// Items not explicitly on the price list carry estimated FCFA prices scaled to comparable items on the list.
export const CURRENCY = 'FCFA';

export const COLORS = {
  black: ['Black', '#141414'],
  white: ['White', '#fbfbfa'],
  navy: ['Navy', '#1f2b4d'],
  cream: ['Cream', '#e9dfc9'],
  sky: ['Sky', '#b3c7e8']
};

// slot = where a piece sits on the Fit Room figure (cap, top, outer, bottom).
export const CATEGORIES = [
  { id: 'tees', label: 'Tees & Polos', short: 'Tees', slot: 'top', sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { id: 'hoodies', label: 'Hoodies & Sweats', short: 'Hoodies', slot: 'top', sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
  { id: 'bottoms', label: 'Shorts', short: 'Shorts', slot: 'bottom', sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'caps', label: 'Caps & Hats', short: 'Caps', slot: 'cap', sizes: ['One size'] },
  { id: 'active', label: 'Activewear', short: 'Active', slot: 'top', sizes: ['XS', 'S', 'M', 'L', 'XL'] }
];

export const PRODUCTS = [
  // From price list: Round neck T-shirt (Short sleeves) — Silver 6,000 Frs / Gold 7,000 Frs
  { id: 'box-tee', cat: 'tees', name: 'Box Logo Tee', price: 6000, qualities: [['silver', 'Silver', 6000], ['gold', 'Gold', 7000]], colors: ['black', 'white', 'sky'] },
  { id: 'celebrate-tee', cat: 'tees', name: 'Celebrate Every Step Tee', price: 6000, qualities: [['silver', 'Silver', 6000], ['gold', 'Gold', 7000]], colors: ['black', 'navy'] },
  { id: 'peace-tee', cat: 'tees', name: 'Peace Sign Tee', price: 6000, qualities: [['silver', 'Silver', 6000], ['gold', 'Gold', 7000]], colors: ['white', 'black'] },
  // From price list: Polo shirt — Silver 7,500 Frs / Gold 8,000 Frs
  { id: 'polo', cat: 'tees', name: 'Footprints Polo', price: 7500, qualities: [['silver', 'Silver', 7500], ['gold', 'Gold', 8000]], colors: ['white', 'black'] },

  // From price list: Sweats Hoodie — Gold 16,000 Frs
  { id: 'celebrate-hoodie', cat: 'hoodies', name: 'Celebrate Every Step Hoodie', price: 16000, qualities: [['gold', 'Gold', 16000]], colors: ['black', 'navy', 'white', 'cream'] },
  { id: 'peace-hoodie', cat: 'hoodies', name: 'Peace Sign Hoodie', price: 16000, qualities: [['gold', 'Gold', 16000]], colors: ['black'] },
  // From price list: Sweats Round neck — Gold 14,000 Frs
  { id: 'box-crew', cat: 'hoodies', name: 'Box Logo Crewneck', price: 14000, qualities: [['gold', 'Gold', 14000]], colors: ['white', 'black'] },
  { id: 'logo-crew', cat: 'hoodies', name: 'Logo Crewneck', price: 14000, qualities: [['gold', 'Gold', 14000]], colors: ['white', 'navy'] },

  // Estimated vs Sweats Pants (12,500 Frs) on the price list
  { id: 'fleece-shorts', cat: 'bottoms', name: 'Box Logo Shorts', price: 10000, qualities: [['gold', 'Gold', 10000]], colors: ['black', 'sky'] },
  { id: 'gym-shorts', cat: 'bottoms', name: 'Logo Shorts', price: 8500, qualities: [['silver', 'Standard', 8500]], colors: ['black', 'navy'] },

  // From price list: Face cap — Curved Visor 6,000 Frs / Flat Visor 7,000 Frs
  { id: 'snapback', cat: 'caps', name: 'Box Logo Cap', price: 6000, qualities: [['curved', 'Curved Visor (Gold)', 6000], ['flat', 'Flat Visor (Gold)', 7000]], colors: ['black', 'white'] },
  { id: 'peace-cap', cat: 'caps', name: 'Peace Sign Cap', price: 6000, qualities: [['curved', 'Curved Visor (Gold)', 6000], ['flat', 'Flat Visor (Gold)', 7000]], colors: ['black'] },
  // Estimated vs Face cap (6,000–7,000 Frs) on the price list
  { id: 'bucket', cat: 'caps', name: 'Bucket Hat', price: 7000, qualities: [['gold', 'Gold', 7000]], colors: ['black', 'white'] },

  // Estimated vs Short-sleeve Tee (6,000–7,000 Frs) & Sweats Pants (12,500 Frs)
  { id: 'gym-tank', cat: 'active', name: 'Box Logo Tank', price: 5500, qualities: [['silver', 'Standard', 5500]], colors: ['white', 'black'] },
  { id: 'fitted-tank', cat: 'active', name: 'Fitted Training Top', price: 7000, qualities: [['gold', 'Gold', 7000]], colors: ['black', 'white'] },
  { id: 'leggings', cat: 'active', name: 'Training Leggings', price: 12000, qualities: [['gold', 'Gold', 12000]], slot: 'bottom', colors: ['black'] }
];

export const BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
export const itemsOf = catId => PRODUCTS.filter(p => p.cat === catId);
export const slotOf = p => p.slot || CAT_BY_ID[p.cat].slot;
export const optionalSlot = slot => slot === 'cap' || slot === 'outer';
export const defaultSize = catId => {
  const s = CAT_BY_ID[catId].sizes;
  return s[Math.min(1, s.length - 1)];
};
export const defaultTier = product => product?.qualities?.[0]?.[0] || '';
export const tierInfo = (product, tierCode) => product?.qualities?.find(q => q[0] === tierCode) || product?.qualities?.[0] || null;
export const unitPrice = (product, tierCode) => tierInfo(product, tierCode)?.[2] ?? product?.price ?? 0;
export const money = n => `${Math.round(n).toLocaleString('en-US')} ${CURRENCY}`;

// Product-page copy per category. Placeholder wording: replace with the real fabric and fit details.
export const DETAILS = {
  tees: { desc: 'A soft cotton tee printed with the Footprints mark. Made to be worn alone or under a layer.', points: ['Regular fit', 'Cotton jersey', 'Ribbed crew neck', 'Unisex sizing'] },
  hoodies: { desc: 'Fleece-lined layers from the Footprints collection, printed with the line that started it: Celebrate Every Step.', points: ['Relaxed fit', 'Brushed fleece inside', 'Ribbed cuffs and hem', 'Unisex sizing'] },
  bottoms: { desc: 'Shorts cut to match the tops, so a full Footprints set goes together without thinking about it.', points: ['Elasticated waist with drawcord', 'Side pockets', 'Footprints logo on the leg', 'Unisex sizing'] },
  caps: { desc: 'Headwear that finishes the look, carrying the Footprints mark front and centre.', points: ['Adjustable back', 'Printed front logo', 'One size'] },
  active: { desc: 'Training pieces for the gym and the run, cut to move and marked with the Footprints logo.', points: ['Stretch fabric', 'Fitted cut', 'Footprints logo'] }
};
