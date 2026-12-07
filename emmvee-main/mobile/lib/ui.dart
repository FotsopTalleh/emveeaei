// Shared look for the EmmVee app: warm off-white, ink black, Playfair headings, Poppins text.
import 'package:flutter/material.dart';
import 'data.dart';
import 'state.dart';

class C {
  static const bg = Color(0xFFF2EFE9);
  static const ink = Color(0xFF141414);
  static const card = Color(0xFFFFFFFF);
  static const tile = Color(0xFFE9E6DF);
  static const mute = Color(0xFF7A7670);
  static const line = Color(0x1A141414);
}

TextStyle serif(double size, {FontWeight weight = FontWeight.w500, Color color = C.ink, FontStyle style = FontStyle.normal, double height = 1.1}) =>
    TextStyle(fontFamily: 'Playfair', fontSize: size, fontWeight: weight, color: color, fontStyle: style, height: height, letterSpacing: -0.3);

TextStyle sans(double size, {FontWeight weight = FontWeight.w400, Color color = C.ink, double height = 1.4, double spacing = 0}) =>
    TextStyle(fontFamily: 'Poppins', fontSize: size, fontWeight: weight, color: color, height: height, letterSpacing: spacing);

TextStyle kicker({Color color = C.mute}) => sans(10.5, weight: FontWeight.w500, color: color, spacing: 2.2);

ThemeData buildTheme() => ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: C.bg,
      fontFamily: 'Poppins',
      colorScheme: ColorScheme.fromSeed(seedColor: C.ink, surface: C.bg, primary: C.ink),
      splashFactory: InkSparkle.splashFactory,
      snackBarTheme: SnackBarThemeData(backgroundColor: C.ink, contentTextStyle: sans(13, color: Colors.white), behavior: SnackBarBehavior.floating),
    );

void toast(BuildContext context, String msg) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(msg), duration: const Duration(milliseconds: 1800)));
}

/// "EMMVEE" letter-spaced serif wordmark (like the reference's ZURI).
class Wordmark extends StatelessWidget {
  final Color color;
  final double size;
  const Wordmark({super.key, this.color = C.ink, this.size = 20});
  @override
  Widget build(BuildContext context) => Text('EMMVEE', style: serif(size, color: color, weight: FontWeight.w500).copyWith(letterSpacing: size * 0.32));
}

class PillButton extends StatelessWidget {
  final String label;
  final VoidCallback? onTap;
  final bool dark;
  final IconData? icon;
  final double height;
  const PillButton(this.label, {super.key, this.onTap, this.dark = true, this.icon, this.height = 54});
  @override
  Widget build(BuildContext context) {
    final fg = dark ? Colors.white : C.ink;
    return SizedBox(
      height: height,
      width: double.infinity,
      child: Material(
        color: dark ? C.ink : const Color(0xFFF7F4EE),
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            Text(label, style: sans(15, weight: FontWeight.w500, color: fg)),
            if (icon != null) ...[const SizedBox(width: 10), Icon(icon, size: 18, color: fg)],
          ]),
        ),
      ),
    );
  }
}

class RoundIcon extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;
  final bool dark;
  final int badge;
  final double size;
  const RoundIcon(this.icon, {super.key, this.onTap, this.dark = false, this.badge = 0, this.size = 44});
  @override
  Widget build(BuildContext context) => Stack(clipBehavior: Clip.none, children: [
        Material(
          color: dark ? C.ink : Colors.white,
          shape: const CircleBorder(),
          elevation: dark ? 0 : 0.5,
          shadowColor: Colors.black26,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: SizedBox(width: size, height: size, child: Icon(icon, size: size * 0.43, color: dark ? Colors.white : C.ink)),
          ),
        ),
        if (badge > 0)
          Positioned(
            right: -2,
            top: -2,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              decoration: BoxDecoration(color: dark ? Colors.white : C.ink, borderRadius: BorderRadius.circular(10), border: Border.all(color: C.bg, width: 1.5)),
              child: Text('$badge', style: sans(10, weight: FontWeight.w700, color: dark ? C.ink : Colors.white, height: 1.3)),
            ),
          ),
      ]);
}

/// Product image on its light tile.
class GarmentTile extends StatelessWidget {
  final Product product;
  final String? color;
  final double radius;
  final EdgeInsets pad;
  const GarmentTile(this.product, {super.key, this.color, this.radius = 20, this.pad = const EdgeInsets.all(14)});
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          gradient: const RadialGradient(center: Alignment(0, -0.3), radius: 0.95, colors: [Color(0xFFFBFAF7), Color(0xFFE6E3DC)]),
        ),
        padding: pad,
        child: Image.asset(product.image(color), fit: BoxFit.contain),
      );
}

class HeartButton extends StatelessWidget {
  final String productId;
  final double size;
  const HeartButton(this.productId, {super.key, this.size = 34});
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final on = app.isSaved(productId);
    return GestureDetector(
      onTap: () {
        app.toggleSaved(productId);
        toast(context, on ? 'Removed from saved' : 'Saved');
      },
      child: Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 250),
          transitionBuilder: (c, a) => ScaleTransition(scale: a, child: c),
          child: Icon(on ? Icons.favorite : Icons.favorite_border, key: ValueKey(on), size: size * 0.5, color: C.ink),
        ),
      ),
    );
  }
}

/// Grid card: image, name, price, heart. Tapping opens the product page.
class ProductCard extends StatelessWidget {
  final Product product;
  final double aspect;
  final void Function(Product)? onOpen;
  const ProductCard(this.product, {super.key, this.aspect = 0.86, this.onOpen});
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: () => onOpen?.call(product),
        behavior: HitTestBehavior.opaque,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          AspectRatio(
            aspectRatio: aspect,
            child: Stack(children: [
              Positioned.fill(child: Hero(tag: 'img-${product.id}-${product.colors.first}', child: GarmentTile(product))),
              Positioned(right: 10, top: 10, child: HeartButton(product.id)),
            ]),
          ),
          const SizedBox(height: 10),
          Text(product.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: sans(13.5, weight: FontWeight.w500)),
          Text(money(product.price), style: sans(13, weight: FontWeight.w600, color: C.mute)),
        ]),
      );
}

class ScreenHeader extends StatelessWidget {
  final String kickerText;
  final String title;
  final Widget? trailing;
  const ScreenHeader(this.kickerText, this.title, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(22, 12, 22, 16),
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(kickerText.toUpperCase(), style: kicker()),
              const SizedBox(height: 6),
              Text(title, style: serif(31)),
            ]),
          ),
          if (trailing != null) trailing!,
        ]),
      );
}

class ChoiceChipRow extends StatelessWidget {
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onSelect;
  const ChoiceChipRow({super.key, required this.labels, required this.selected, required this.onSelect});
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 40,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 22),
          itemCount: labels.length,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          itemBuilder: (_, i) {
            final on = i == selected;
            return GestureDetector(
              onTap: () => onSelect(i),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                padding: const EdgeInsets.symmetric(horizontal: 18),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: on ? C.ink : Colors.transparent,
                  borderRadius: BorderRadius.circular(30),
                  border: Border.all(color: on ? C.ink : const Color(0x33141414)),
                ),
                child: Text(labels[i], style: sans(13, weight: FontWeight.w500, color: on ? Colors.white : C.ink)),
              ),
            );
          },
        ),
      );
}

/// Simple two-column masonry: alternates children between columns.
class Masonry extends StatelessWidget {
  final List<Widget> children;
  final double gap;
  const Masonry({super.key, required this.children, this.gap = 14});
  @override
  Widget build(BuildContext context) {
    final a = <Widget>[], b = <Widget>[];
    for (var i = 0; i < children.length; i++) {
      (i.isEven ? a : b).add(Padding(padding: EdgeInsets.only(bottom: gap), child: children[i]));
    }
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Expanded(child: Column(children: a)),
      SizedBox(width: gap),
      Expanded(child: Column(children: b)),
    ]);
  }
}
