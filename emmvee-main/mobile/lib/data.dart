// Catalogue for the EmmVee-Aei app: the Footprints collection.
// Mirrors the website's src/data/products.js. PRICES ARE PLACEHOLDERS.
import 'package:flutter/material.dart';

const currency = '\$';
String money(num n) => '$currency${n.toStringAsFixed(n % 1 == 0 ? 0 : 2)}';

class Swatch {
  final String id;
  final String label;
  final Color color;
  const Swatch(this.id, this.label, this.color);
}

const swatches = <String, Swatch>{
  'black': Swatch('black', 'Black', Color(0xFF141414)),
  'white': Swatch('white', 'White', Color(0xFFFBFBFA)),
  'navy': Swatch('navy', 'Navy', Color(0xFF1F2B4D)),
  'cream': Swatch('cream', 'Cream', Color(0xFFE9DFC9)),
  'sky': Swatch('sky', 'Sky', Color(0xFFB3C7E8)),
};

class Category {
  final String id;
  final String label;
  final String cover;
  final List<String> sizes;
  const Category(this.id, this.label, this.cover, this.sizes);
}

const categories = <Category>[
  Category('tees', 'Tees', 'assets/images/fp/look/01.jpg', ['S', 'M', 'L', 'XL', 'XXL']),
  Category('hoodies', 'Hoodies', 'assets/images/fp/cats/hoodies.jpg', ['S', 'M', 'L', 'XL', 'XXL']),
  Category('bottoms', 'Shorts', 'assets/images/fp/cats/tees.jpg', ['S', 'M', 'L', 'XL']),
  Category('caps', 'Caps', 'assets/images/fp/cats/caps.jpg', ['One size']),
  Category('active', 'Active', 'assets/images/fp/cats/active.jpg', ['XS', 'S', 'M', 'L', 'XL']),
];

Category categoryOf(String id) => categories.firstWhere((c) => c.id == id);

class Product {
  final String id;
  final String cat;
  final String name;
  final double price;
  final List<String> colors;
  final String desc;
  const Product(this.id, this.cat, this.name, this.price, this.colors, this.desc);

  String image([String? color]) => 'assets/images/fp/garments/$id--${color ?? colors.first}.webp';
}

const _tee = 'A soft cotton tee printed with the Footprints mark. Made to be worn alone or under a layer.';
const _hood = 'Fleece-lined layers printed with the line that started it all: Celebrate Every Step.';
const _short = 'Shorts cut to match the tops, so a full Footprints set goes together without thinking about it.';
const _cap = 'Headwear that finishes the look, carrying the Footprints mark front and centre.';
const _act = 'Training pieces for the gym and the run, cut to move and marked with the Footprints logo.';

const products = <Product>[
  Product('box-tee', 'tees', 'Box Logo Tee', 17.5, ['black', 'white', 'sky'], _tee),
  Product('celebrate-tee', 'tees', 'Celebrate Every Step Tee', 17.5, ['black', 'navy'], _tee),
  Product('peace-tee', 'tees', 'Peace Sign Tee', 17.5, ['white', 'black'], _tee),
  Product('polo', 'tees', 'Footprints Polo', 19.5, ['white', 'black'], _tee),
  Product('celebrate-hoodie', 'hoodies', 'Celebrate Every Step Hoodie', 28, ['black', 'navy', 'white', 'cream'], _hood),
  Product('peace-hoodie', 'hoodies', 'Peace Sign Hoodie', 28, ['black'], _hood),
  Product('box-crew', 'hoodies', 'Box Logo Crewneck', 28, ['white', 'black'], _hood),
  Product('logo-crew', 'hoodies', 'Logo Crewneck', 28, ['white', 'navy'], _hood),
  Product('fleece-shorts', 'bottoms', 'Box Logo Shorts', 29, ['black', 'sky'], _short),
  Product('gym-shorts', 'bottoms', 'Logo Shorts', 25.5, ['black', 'navy'], _short),
  Product('snapback', 'caps', 'Box Logo Cap', 20, ['black', 'white'], _cap),
  Product('peace-cap', 'caps', 'Peace Sign Cap', 20, ['black'], _cap),
  Product('bucket', 'caps', 'Bucket Hat', 20, ['black', 'white'], _cap),
  Product('gym-tank', 'active', 'Box Logo Tank', 20.5, ['white', 'black'], _act),
  Product('fitted-tank', 'active', 'Fitted Training Top', 22.5, ['black', 'white'], _act),
  Product('leggings', 'active', 'Training Leggings', 29, ['black'], _act),
];

Product productById(String id) => products.firstWhere((p) => p.id == id);
List<Product> productsIn(String cat) => products.where((p) => p.cat == cat).toList();

/// Lookbook: campaign photos, each tagged with the piece it features (shown as a hotspot).
class Look {
  final String image;
  final String productId;
  final String color;
  final Offset hotspot; // fraction of the photo
  const Look(this.image, this.productId, this.color, this.hotspot);
}

const looks = <Look>[
  Look('assets/images/fp/hero/03.jpg', 'celebrate-hoodie', 'black', Offset(.62, .72)),
  Look('assets/images/fp/look/03.jpg', 'celebrate-tee', 'black', Offset(.5, .32)),
  Look('assets/images/fp/look/01.jpg', 'polo', 'white', Offset(.55, .55)),
  Look('assets/images/fp/look/04.jpg', 'box-crew', 'white', Offset(.5, .42)),
  Look('assets/images/fp/look/06.jpg', 'gym-tank', 'black', Offset(.5, .4)),
  Look('assets/images/fp/look/08.jpg', 'celebrate-tee', 'navy', Offset(.5, .3)),
  Look('assets/images/fp/look/07.jpg', 'snapback', 'black', Offset(.5, .2)),
  Look('assets/images/fp/look/05.jpg', 'celebrate-hoodie', 'white', Offset(.5, .45)),
];
