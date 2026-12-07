import 'package:flutter/material.dart';
import '../data.dart';
import '../state.dart';
import '../ui.dart';

class ProductPage extends StatefulWidget {
  final Product product;
  final String startColor;
  const ProductPage({super.key, required this.product, required this.startColor});
  @override
  State<ProductPage> createState() => _ProductPageState();
}

class _ProductPageState extends State<ProductPage> {
  late String color = widget.startColor;
  late String size = categoryOf(widget.product.cat).sizes.length > 1 ? categoryOf(widget.product.cat).sizes[1] : categoryOf(widget.product.cat).sizes.first;
  bool added = false;

  void _add() {
    AppScope.read(context).add(widget.product.id, color, size);
    setState(() => added = true);
    toast(context, 'Added to bag · ${widget.product.name}');
    Future.delayed(const Duration(milliseconds: 1400), () {
      if (mounted) setState(() => added = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final cat = categoryOf(p.cat);
    final h = MediaQuery.of(context).size.height;
    return Scaffold(
      backgroundColor: const Color(0xFFE7E4DD),
      body: Stack(children: [
        // gallery
        Positioned(
          left: 0,
          right: 0,
          top: 0,
          height: h * 0.56,
          child: Container(
            decoration: const BoxDecoration(gradient: RadialGradient(center: Alignment(0, -0.1), radius: 0.9, colors: [Color(0xFFFBFAF7), Color(0xFFE2DFD7)])),
            padding: EdgeInsets.fromLTRB(36, MediaQuery.of(context).padding.top + 60, 76, 40),
            child: Hero(
              tag: 'img-${p.id}-${p.colors.first}',
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 300),
                child: Image.asset(p.image(color), key: ValueKey(color), fit: BoxFit.contain),
              ),
            ),
          ),
        ),
        // colourway thumbnails
        if (p.colors.length > 1)
          Positioned(
            right: 16,
            top: MediaQuery.of(context).padding.top + 90,
            child: Column(children: [
              for (final c in p.colors)
                GestureDetector(
                  onTap: () => setState(() => color = c),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.only(bottom: 10),
                    width: 50,
                    height: 62,
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: c == color ? C.ink : Colors.transparent, width: 2),
                    ),
                    child: Image.asset(p.image(c), fit: BoxFit.contain),
                  ),
                ),
            ]),
          ),
        // top buttons
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(children: [
              RoundIcon(Icons.arrow_back_ios_new, size: 42, onTap: () => Navigator.of(context).pop()),
              const Spacer(),
              RoundIcon(Icons.ios_share, size: 42, onTap: () => toast(context, 'Sharing isn\'t connected yet')),
              const SizedBox(width: 10),
              HeartButton(p.id, size: 42),
            ]),
          ),
        ),
        // details sheet
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          top: h * 0.52,
          child: Container(
            decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(30))),
            child: SafeArea(
              top: false,
              child: ListView(padding: const EdgeInsets.fromLTRB(24, 24, 24, 18), children: [
                Text('FOOTPRINTS · ${cat.label.toUpperCase()}', style: kicker()),
                const SizedBox(height: 8),
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(child: Text(p.name, style: serif(25, height: 1.15))),
                  const SizedBox(width: 12),
                  Text(money(p.price), style: sans(20, weight: FontWeight.w700)),
                ]),
                const SizedBox(height: 10),
                Text(p.desc, style: sans(13, color: C.mute)),
                const SizedBox(height: 18),
                RichText(text: TextSpan(style: sans(13, weight: FontWeight.w600), children: [const TextSpan(text: 'Colour '), TextSpan(text: '· ${swatches[color]!.label}', style: sans(13, color: C.mute))])),
                const SizedBox(height: 10),
                Row(children: [
                  for (final c in p.colors)
                    GestureDetector(
                      onTap: () => setState(() => color = c),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.only(right: 12),
                        padding: const EdgeInsets.all(3),
                        decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: c == color ? C.ink : Colors.transparent, width: 1.6)),
                        child: Container(width: 30, height: 30, decoration: BoxDecoration(color: swatches[c]!.color, shape: BoxShape.circle, border: Border.all(color: C.line))),
                      ),
                    ),
                ]),
                const SizedBox(height: 18),
                Row(children: [
                  Expanded(child: Text('Size', style: sans(13, weight: FontWeight.w600))),
                  GestureDetector(
                    onTap: () => toast(context, 'Size guide coming soon'),
                    child: Text('Size guide', style: sans(12.5, color: C.mute).copyWith(decoration: TextDecoration.underline)),
                  ),
                ]),
                const SizedBox(height: 10),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final s in cat.sizes)
                    GestureDetector(
                      onTap: () => setState(() => size = s),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        padding: const EdgeInsets.symmetric(horizontal: 18),
                        height: 42,
                        constraints: const BoxConstraints(minWidth: 54),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: s == size ? C.ink : Colors.white,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: s == size ? C.ink : const Color(0x26141414)),
                        ),
                        child: Text(s, style: sans(13, weight: FontWeight.w500, color: s == size ? Colors.white : C.ink)),
                      ),
                    ),
                ]),
                const SizedBox(height: 22),
                Row(children: [
                  HeartButton(p.id, size: 54),
                  const SizedBox(width: 12),
                  Expanded(child: PillButton(added ? 'Added to bag ✓' : 'Add to Bag · ${money(p.price)}', onTap: _add)),
                ]),
              ]),
            ),
          ),
        ),
      ]),
    );
  }
}
