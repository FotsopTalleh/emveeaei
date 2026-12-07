// Catalogue: the Footprints collection by EmmVee-Aei Clothing.
// Product images are mockups: blank garments from mockups-design.com (free for commercial use) with the
// Footprints artwork redrawn and printed onto them. See src/data/garments.json and public/images/fp/garments.
// Prices from the Footprints 2.0 merch price list (US/Canada, USD). `price` is the entry quality tier;
// `qualities` lists every tier from the list (code/quality, USD) and `xaf` the Cameroon prices (FCFA) where given.
export const CURRENCY = '$';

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
  { id: 'box-tee', cat: 'tees', name: 'Box Logo Tee', price: 17.5, qualities: [['N', 'Gold', 17.5], ['P', 'Platinum', 18], ['Q', 'Diamond', 19]], xaf: [6000, 7000], colors: ['black', 'white', 'sky'] },
  { id: 'celebrate-tee', cat: 'tees', name: 'Celebrate Every Step Tee', price: 17.5, qualities: [['N', 'Gold', 17.5], ['P', 'Platinum', 18], ['Q', 'Diamond', 19]], xaf: [6000, 7000], colors: ['black', 'navy'] },
  { id: 'peace-tee', cat: 'tees', name: 'Peace Sign Tee', price: 17.5, qualities: [['N', 'Gold', 17.5], ['P', 'Platinum', 18], ['Q', 'Diamond', 19]], xaf: [6000, 7000], colors: ['white', 'black'] },
  { id: 'polo', cat: 'tees', name: 'Footprints Polo', price: 19.5, qualities: [['L1', 'Gold (cotton)', 19.5], ['A2', 'Platinum (silk)', 25]], xaf: [7500, 8000], colors: ['white', 'black'] },

  { id: 'celebrate-hoodie', cat: 'hoodies', name: 'Celebrate Every Step Hoodie', price: 28, qualities: [['T', 'Silver', 28], ['R', 'Gold', 30], ['D1', 'Platinum', 31]], xaf: [16000], colors: ['black', 'navy', 'white', 'cream'] },
  { id: 'peace-hoodie', cat: 'hoodies', name: 'Peace Sign Hoodie', price: 28, qualities: [['T', 'Silver', 28], ['R', 'Gold', 30], ['D1', 'Platinum', 31]], xaf: [16000], colors: ['black'] },
  { id: 'box-crew', cat: 'hoodies', name: 'Box Logo Crewneck', price: 28, qualities: [['G1', 'Gold', 28], ['F1', 'Platinum', 29]], xaf: [14000], colors: ['white', 'black'] },
  { id: 'logo-crew', cat: 'hoodies', name: 'Logo Crewneck', price: 28, qualities: [['G1', 'Gold', 28], ['F1', 'Platinum', 29]], xaf: [14000], colors: ['white', 'navy'] },

  { id: 'fleece-shorts', cat: 'bottoms', name: 'Box Logo Shorts', price: 29, qualities: [['Y1', 'Platinum', 29]], colors: ['black', 'sky'] },
  { id: 'gym-shorts', cat: 'bottoms', name: 'Logo Shorts', price: 25.5, qualities: [['X', 'Gold', 25.5]], colors: ['black', 'navy'] },

  { id: 'snapback', cat: 'caps', name: 'Box Logo Cap', price: 20, qualities: [['R1', 'Platinum (curved brim)', 20], ['V', 'Diamond (mid brim)', 23], ['U1', 'Platinum (flat brim)', 23]], xaf: [6000, 7000], colors: ['black', 'white'] },
  { id: 'peace-cap', cat: 'caps', name: 'Peace Sign Cap', price: 20, qualities: [['R1', 'Platinum (curved brim)', 20], ['V', 'Diamond (mid brim)', 23], ['U1', 'Platinum (flat brim)', 23]], xaf: [6000, 7000], colors: ['black'] },
  { id: 'bucket', cat: 'caps', name: 'Bucket Hat', price: 20, qualities: [['W1', 'Gold', 20]], colors: ['black', 'white'] },

  { id: 'gym-tank', cat: 'active', name: 'Box Logo Tank', price: 20.5, qualities: [['X1', 'Gold', 20.5]], colors: ['white', 'black'] },
  { id: 'fitted-tank', cat: 'active', name: 'Fitted Training Top', price: 22.5, qualities: [['I1', 'Gold', 22.5], ['K1', 'Platinum', 24.5]], colors: ['black', 'white'] },
  { id: 'leggings', cat: 'active', name: 'Training Leggings', price: 29, qualities: [['M1', 'Platinum', 29]], slot: 'bottom', colors: ['black'] }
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
export const money = n => `${CURRENCY}${Number.isInteger(n) ? n : n.toFixed(2)}`;

// Product-page copy per category. Placeholder wording: replace with the real fabric and fit details.
export const DETAILS = {
  tees: { desc: 'A soft cotton tee printed with the Footprints mark. Made to be worn alone or under a layer.', points: ['Regular fit', 'Cotton jersey', 'Ribbed crew neck', 'Unisex sizing'] },
  hoodies: { desc: 'Fleece-lined layers from the Footprints collection, printed with the line that started it: Celebrate Every Step.', points: ['Relaxed fit', 'Brushed fleece inside', 'Ribbed cuffs and hem', 'Unisex sizing'] },
  bottoms: { desc: 'Shorts cut to match the tops, so a full Footprints set goes together without thinking about it.', points: ['Elasticated waist with drawcord', 'Side pockets', 'Footprints logo on the leg', 'Unisex sizing'] },
  caps: { desc: 'Headwear that finishes the look, carrying the Footprints mark front and centre.', points: ['Adjustable back', 'Printed front logo', 'One size'] },
  active: { desc: 'Training pieces for the gym and the run, cut to move and marked with the Footprints logo.', points: ['Stretch fabric', 'Fitted cut', 'Footprints logo'] }
};
