// Real Footprints photos (studio shoot + customers), resized to WebP in public/images/fp/photos.
// lg = 1400px long edge (product stage, lightbox), sm = 560px (thumbnails, grids). Metadata stripped.
// Each photo: [alt text, height / width].

export const PHOTOS = {
  'activewear-studio': ['Training top, leggings and bucket hat, shot with a dumbbell', 1.543],
  'polo-white': ['White Footprints polo, studio portrait', 1.497],
  'crew-trio': ['Three friends in white box-logo crewnecks and caps', 1.25],
  'hoodie-duo': ['Black and navy Celebrate Every Step hoodie sets', 1.267],
  'box-tee-black-umbrella': ['Black box-logo tee under a studio umbrella', 1.25],
  'celebrate-tee-black': ['Black Celebrate Every Step tee with wide-leg denim', 1.534],
  'box-tee-white-rack': ['White box-logo tee next to the tee rack', 1.25],
  'crew-white-car': ['White box-logo crewneck and cap, leaning on a car', 1.25],
  'hoodie-black-studio': ['Black Celebrate Every Step hoodie, studio portrait', 1.25],
  'hoodie-white-tape': ['White Celebrate Every Step hoodie behind stop tape', 1.25],
  'box-tee-black-cap': ['Black box-logo tee, holding a Footprints cap', 1.509],
  'crew-white-sunset': ['White box-logo crewneck and cap at sunset', 1.25],
  'fitted-top-black': ['Black fitted training top with matching shorts', 1.239],
  'box-tee-shorts-black': ['Black box-logo tee with black box-logo shorts', 1.346],
  'polo-white-sunset': ['White Footprints polo in the evening sun', 1.534],
  'hoodie-group': ['Four friends in black Celebrate Every Step hoodies and caps', 0.889],
  'activewear-duo': ['Two women in Footprints training tops and leggings', 1.397],
  'fitted-top-studio': ['Black training top and bike shorts with a dumbbell', 1.455],
  'gym-duo': ['Box-logo tank and long-sleeve training look with dumbbells', 1.315],
  'gym-group': ['The Footprints activewear crew in the studio', 0.729],
  'hoodie-trio': ['Holding up the white and black Footprints hoodies', 1.25],
  'logo-crew-white': ['White logo crewneck and cap, studio portrait', 1.25],
  'logo-crew-white-close': ['Close-up of the white logo crewneck', 1.501],
  'logo-crew-set': ['White logo crewneck with matching joggers', 1.25],
  'sky-set-kneel': ['Sky-blue box-logo tee and shorts set', 1.25],
  'sky-set-seat': ['Sky-blue tee and shorts set, seated', 1.25],
  'sky-set-jump': ['Sky-blue tee and shorts set, mid-move', 1.501],
  'sky-shorts': ['Detail of the sky-blue box-logo shorts', 0.666],
  'sky-tee-close': ['Close-up of the sky-blue box-logo tee', 1.25],
  'peace-hoodie-cap': ['Black peace sign hoodie with the peace sign cap', 1.25],
  'peace-hoodie-sit': ['Black peace sign hoodie, seated against a wall', 1.25],
  'peace-hoodie-woman': ['Black peace sign hoodie and peace sign cap', 1.25],
  'peace-tee-white': ['White peace sign tee', 1.501],
  'peace-tee-white-smile': ['White peace sign tee, smiling', 1.25],
  'bucket-black': ['Black Footprints bucket hat', 1.778],
  'hoodie-black-park': ['Black Celebrate Every Step hoodie set in the park', 1.333],
  'gym-tank-black': ['Black Footprints tank, mirror shot', 1.333],
  'leggings-duo': ['Footprints leggings and training tops', 1.509],
  'tank-white-shorts': ['White Footprints tank with black shorts', 1.501],
  'cap-black-close': ['Black box-logo cap with a cream hoodie', 1.327],
  'kids-tee': ['A young fan in a red Footprints tee', 1.327],
  'cream-hoodie-capitol': ['Cream Celebrate Every Step hoodie set in Washington, DC', 1.327],
  'cream-hoodie-sit': ['Cream Celebrate Every Step hoodie set, seated', 1.327],
  'cream-hoodie-monument': ['Cream hoodie set at the Washington Monument at sunset', 1.327],
  'cap-black-monument': ['Black box-logo cap in front of the Washington Monument', 1.333],
  'cream-hoodie-dc': ['Cream hoodie set walking past the Capitol', 1.327],
  'crew-white-tape': ['White box-logo crewneck behind stop tape', 1.25],
  'hoodie-navy': ['Navy Celebrate Every Step hoodie set', 1.501],
  'leggings-white-top': ['Footprints leggings with a white sports top', 1.501],
  'longsleeve-walk': ['Two friends in Footprints long sleeves on an evening walk', 1.25],
  'logo-crew-navy': ['Navy logo crewneck set and cap', 1.281],
  'tank-white': ['White Footprints tank with black shorts', 1.287],
  'hoodie-white-road': ['White Celebrate Every Step hoodie on a country road', 1.25],
  'logo-crew-navy-light': ['Navy logo crewneck set in window light', 1.25],
  'tank-shorts-black': ['Black Footprints tank and shorts', 1.501],
  'celebrate-tee-navy': ['Navy Celebrate Every Step tee with ripped denim', 1.25],
  'box-tee-shorts-hold': ['Black box-logo tee and shorts', 1.25],
  'hoodie-tote-duo': ['Black tees, the Footprints tote and a black hoodie', 1.25]
};

export const photoSrc = (name, size = 'sm') => `/images/fp/photos/${size}/${name}.webp`;
export const photoAlt = name => PHOTOS[name]?.[0] || '';
export const photoRatio = name => PHOTOS[name]?.[1] || 1.25;

// Worn photos per product. `c` is the colourway shown, so the product view can put matching shots first.
export const PRODUCT_PHOTOS = {
  'box-tee': [
    ['box-tee-black-cap', 'black'],
    ['box-tee-shorts-black', 'black'],
    ['box-tee-black-umbrella', 'black'],
    ['box-tee-white-rack', 'white'],
    ['sky-tee-close', 'sky'],
    ['sky-set-jump', 'sky']
  ],
  'celebrate-tee': [
    ['celebrate-tee-black', 'black'],
    ['celebrate-tee-navy', 'navy']
  ],
  'peace-tee': [
    ['peace-tee-white-smile', 'white'],
    ['peace-tee-white', 'white']
  ],
  polo: [
    ['polo-white', 'white'],
    ['polo-white-sunset', 'white']
  ],
  'celebrate-hoodie': [
    ['hoodie-black-studio', 'black'],
    ['hoodie-group', 'black'],
    ['hoodie-navy', 'navy'],
    ['hoodie-duo', 'navy'],
    ['hoodie-white-road', 'white'],
    ['hoodie-white-tape', 'white'],
    ['cream-hoodie-capitol', 'cream'],
    ['cream-hoodie-sit', 'cream']
  ],
  'peace-hoodie': [
    ['peace-hoodie-woman', 'black'],
    ['peace-hoodie-cap', 'black'],
    ['peace-hoodie-sit', 'black']
  ],
  'box-crew': [
    ['crew-white-car', 'white'],
    ['crew-trio', 'white'],
    ['crew-white-tape', 'white'],
    ['crew-white-sunset', 'white']
  ],
  'logo-crew': [
    ['logo-crew-white', 'white'],
    ['logo-crew-white-close', 'white'],
    ['logo-crew-set', 'white'],
    ['logo-crew-navy', 'navy'],
    ['logo-crew-navy-light', 'navy']
  ],
  'fleece-shorts': [
    ['sky-shorts', 'sky'],
    ['sky-set-seat', 'sky'],
    ['box-tee-shorts-hold', 'black'],
    ['box-tee-shorts-black', 'black']
  ],
  'gym-shorts': [
    ['tank-shorts-black', 'black'],
    ['tank-white-shorts', 'black']
  ],
  snapback: [
    ['cap-black-close', 'black'],
    ['cap-black-monument', 'black']
  ],
  'peace-cap': [
    ['peace-hoodie-woman', 'black'],
    ['peace-hoodie-cap', 'black']
  ],
  bucket: [['bucket-black', 'black']],
  'gym-tank': [
    ['tank-shorts-black', 'black'],
    ['gym-tank-black', 'black'],
    ['tank-white-shorts', 'white'],
    ['tank-white', 'white']
  ],
  'fitted-tank': [
    ['fitted-top-black', 'black'],
    ['fitted-top-studio', 'black'],
    ['activewear-duo', 'black']
  ],
  leggings: [
    ['activewear-studio', 'black'],
    ['leggings-white-top', 'black'],
    ['leggings-duo', 'black']
  ]
};

/** Worn photos for a product, the chosen colourway first. */
export const photosFor = (id, c) => {
  const list = PRODUCT_PHOTOS[id] || [];
  return [...list.filter(x => x[1] === c), ...list.filter(x => x[1] !== c)].map(([name, colour]) => ({ name, c: colour }));
};

// Gallery: each photo lists the catalogue pieces you can see in it ("shop the look").
export const LOOKBOOK = [
  ['hoodie-group', [['celebrate-hoodie', 'black'], ['snapback', 'black']]],
  ['crew-trio', [['box-crew', 'white'], ['box-tee', 'white'], ['snapback', 'black']]],
  ['sky-set-kneel', [['box-tee', 'sky'], ['fleece-shorts', 'sky']]],
  ['cream-hoodie-capitol', [['celebrate-hoodie', 'cream'], ['snapback', 'black']]],
  ['gym-group', [['gym-tank', 'black'], ['fitted-tank', 'black'], ['leggings', 'black']]],
  ['crew-white-car', [['box-crew', 'white'], ['snapback', 'black']]],
  ['peace-hoodie-woman', [['peace-hoodie', 'black'], ['peace-cap', 'black']]],
  ['hoodie-white-road', [['celebrate-hoodie', 'white']]],
  ['gym-duo', [['gym-tank', 'black'], ['gym-shorts', 'black']]],
  ['cream-hoodie-monument', [['celebrate-hoodie', 'cream']]],
  ['hoodie-trio', [['celebrate-hoodie', 'black'], ['box-tee', 'black']]],
  ['logo-crew-set', [['logo-crew', 'white']]],
  ['activewear-duo', [['fitted-tank', 'black'], ['leggings', 'black']]],
  ['celebrate-tee-navy', [['celebrate-tee', 'navy']]],
  ['hoodie-white-tape', [['celebrate-hoodie', 'white']]],
  ['cream-hoodie-dc', [['celebrate-hoodie', 'cream']]],
  ['hoodie-tote-duo', [['box-tee', 'black'], ['celebrate-hoodie', 'black'], ['fleece-shorts', 'black']]],
  ['crew-white-sunset', [['box-crew', 'white'], ['snapback', 'black']]],
  ['activewear-studio', [['fitted-tank', 'black'], ['leggings', 'black'], ['bucket', 'black']]],
  ['logo-crew-navy', [['logo-crew', 'navy'], ['snapback', 'black']]],
  ['hoodie-black-park', [['celebrate-hoodie', 'black']]],
  ['celebrate-tee-black', [['celebrate-tee', 'black']]],
  ['longsleeve-walk', []],
  ['kids-tee', []]
].map(([name, shop]) => ({ name, shop: shop.map(([id, c]) => ({ id, c })) }));
