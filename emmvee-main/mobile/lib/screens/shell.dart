import 'package:flutter/material.dart';
import '../data.dart';
import '../state.dart';
import '../ui.dart';
import 'checkout.dart';
import 'explore.dart';
import 'onboarding.dart';
import 'product.dart';

void openProduct(BuildContext context, Product p, [String? color]) =>
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductPage(product: p, startColor: color ?? p.colors.first)));

/// Bottom-nav app shell: Home, Collections, Saved, Bag, Profile.
class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => ShellState();
}

class ShellState extends State<Shell> {
  int tab = 0;
  void go(int i) => setState(() => tab = i);

  static const _icons = [Icons.home_outlined, Icons.grid_view_rounded, Icons.favorite_border, Icons.shopping_bag_outlined, Icons.person_outline];

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final pages = [HomeTab(shell: this), const CollectionsTab(), const SavedTab(), const BagTab(), const ProfileTab()];
    return Scaffold(
      extendBody: true,
      body: AnimatedSwitcher(
        duration: const Duration(milliseconds: 280),
        switchInCurve: Curves.easeOut,
        child: KeyedSubtree(key: ValueKey(tab), child: pages[tab]),
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          margin: const EdgeInsets.fromLTRB(26, 0, 26, 12),
          height: 66,
          padding: const EdgeInsets.symmetric(horizontal: 8),
          decoration: BoxDecoration(
            color: C.ink,
            borderRadius: BorderRadius.circular(40),
            boxShadow: const [BoxShadow(color: Color(0x40000000), blurRadius: 24, offset: Offset(0, 10))],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: List.generate(_icons.length, (i) {
              final on = i == tab;
              return GestureDetector(
                onTap: () => go(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 260),
                  curve: Curves.easeOut,
                  width: 50,
                  height: 50,
                  decoration: BoxDecoration(color: on ? C.bg : Colors.transparent, shape: BoxShape.circle),
                  child: Stack(alignment: Alignment.center, children: [
                    Icon(_icons[i], size: 23, color: on ? C.ink : Colors.white70),
                    if (i == 3 && app.bagCount > 0)
                      Positioned(
                        right: 9,
                        top: 9,
                        child: Container(width: 8, height: 8, decoration: BoxDecoration(color: on ? C.ink : Colors.white, shape: BoxShape.circle)),
                      ),
                  ]),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- Home
class HomeTab extends StatelessWidget {
  final ShellState shell;
  const HomeTab({super.key, required this.shell});

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final hour = DateTime.now().hour;
    final greet = hour < 12 ? 'Good morning,' : (hour < 17 ? 'Good afternoon,' : 'Good evening,');
    final trending = [productById('celebrate-hoodie'), productById('box-tee'), productById('peace-tee'), productById('snapback')];
    return SafeArea(
      bottom: false,
      child: ListView(padding: const EdgeInsets.only(bottom: 110), children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(22, 14, 22, 0),
          child: Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(greet, style: sans(13, color: C.mute)),
                Text(app.firstName, style: serif(26)),
              ]),
            ),
            RoundIcon(Icons.notifications_none, onTap: () => toast(context, 'No new notifications')),
            const SizedBox(width: 10),
            RoundIcon(Icons.shopping_bag_outlined, dark: true, badge: app.bagCount, onTap: () => shell.go(3)),
          ]),
        ),
        const SizedBox(height: 18),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: GestureDetector(
            onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ExplorePage(searchFirst: true))),
            child: Container(
              height: 54,
              padding: const EdgeInsets.only(left: 18, right: 6),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30)),
              child: Row(children: [
                const Icon(Icons.search, size: 20, color: C.mute),
                const SizedBox(width: 10),
                Expanded(child: Text('Search hoodies, tees, caps', style: sans(14, color: C.mute))),
                Container(width: 42, height: 42, decoration: const BoxDecoration(color: C.ink, shape: BoxShape.circle), child: const Icon(Icons.tune, size: 19, color: Colors.white)),
              ]),
            ),
          ),
        ),
        const SizedBox(height: 22),
        SizedBox(
          height: 96,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 22),
            itemCount: categories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 16),
            itemBuilder: (_, i) {
              final c = categories[i];
              final p = productsIn(c.id).first;
              return GestureDetector(
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ExplorePage(startCat: c.id))),
                child: Column(children: [
                  Container(
                    width: 64,
                    height: 64,
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle, border: Border.all(color: C.line)),
                    child: Image.asset(p.image(), fit: BoxFit.contain),
                  ),
                  const SizedBox(height: 7),
                  Text(c.label, style: sans(12, weight: FontWeight.w500)),
                ]),
              );
            },
          ),
        ),
        const SizedBox(height: 16),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: GestureDetector(
            onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LookbookPage())),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(26),
              child: SizedBox(
                height: 200,
                child: Stack(fit: StackFit.expand, children: [
                  Image.asset('assets/images/fp/hero/01.jpg', fit: BoxFit.cover, alignment: const Alignment(0.3, -0.4)),
                  const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(colors: [Color(0xCC000000), Color(0x00000000)], end: Alignment.centerRight))),
                  Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('NEW COLLECTION', style: kicker(color: Colors.white70)),
                      const SizedBox(height: 8),
                      Text('The Footprints\nLookbook', style: serif(25, color: Colors.white)),
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(30)),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          Text('Shop the looks', style: sans(12.5, weight: FontWeight.w500)),
                          const SizedBox(width: 6),
                          const Icon(Icons.arrow_forward, size: 15),
                        ]),
                      ),
                    ]),
                  ),
                ]),
              ),
            ),
          ),
        ),
        const SizedBox(height: 26),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: Row(children: [
            Expanded(child: Text('Trending now', style: serif(21))),
            GestureDetector(
              onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ExplorePage())),
              child: Text('See all', style: sans(12.5, color: C.mute)),
            ),
          ]),
        ),
        const SizedBox(height: 14),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 18,
            crossAxisSpacing: 14,
            childAspectRatio: 0.66,
            children: [for (final p in trending) ProductCard(p, onOpen: (p) => openProduct(context, p))],
          ),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- Collections
class CollectionsTab extends StatelessWidget {
  const CollectionsTab({super.key});
  @override
  Widget build(BuildContext context) {
    final tiles = [
      ...categories.map((c) => (c.label, '${productsIn(c.id).length} pieces', c.cover, () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ExplorePage(startCat: c.id))))),
      ('Lookbook', '${looks.length} looks', 'assets/images/fp/look/05.jpg', () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LookbookPage()))),
    ];
    return SafeArea(
      bottom: false,
      child: Column(children: [
        ScreenHeader('Browse', 'Collections',
            trailing: RoundIcon(Icons.search, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ExplorePage(searchFirst: true))))),
        Expanded(
          child: GridView.builder(
            padding: const EdgeInsets.fromLTRB(22, 0, 22, 110),
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: 2, mainAxisSpacing: 12, crossAxisSpacing: 12, childAspectRatio: 0.8),
            itemCount: tiles.length,
            itemBuilder: (_, i) {
              final (label, sub, img, onTap) = tiles[i];
              return GestureDetector(
                onTap: onTap,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(22),
                  child: Stack(fit: StackFit.expand, children: [
                    Image.asset(img, fit: BoxFit.cover, alignment: const Alignment(0, -0.3)),
                    const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.bottomCenter, end: Alignment.center, colors: [Color(0xCC000000), Color(0x00000000)]))),
                    Positioned(
                      left: 14,
                      right: 12,
                      bottom: 14,
                      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                            Text(label, style: serif(20, color: Colors.white)),
                            Text(sub, style: sans(11.5, color: Colors.white70)),
                          ]),
                        ),
                        Container(width: 32, height: 32, decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle), child: const Icon(Icons.arrow_forward, size: 16)),
                      ]),
                    ),
                  ]),
                ),
              );
            },
          ),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- Saved
class SavedTab extends StatelessWidget {
  const SavedTab({super.key});
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final list = products.where((p) => app.isSaved(p.id)).toList();
    return SafeArea(
      bottom: false,
      child: Column(children: [
        ScreenHeader('${list.length} pieces', 'Saved'),
        Expanded(
          child: list.isEmpty
              ? Center(child: Text('Tap the heart on any piece to save it here.', style: sans(13.5, color: C.mute)))
              : SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(22, 0, 22, 110),
                  child: Masonry(children: [
                    for (var i = 0; i < list.length; i++) ProductCard(list[i], aspect: i % 3 == 1 ? 0.7 : 0.85, onOpen: (p) => openProduct(context, p)),
                  ]),
                ),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- Bag
class BagTab extends StatelessWidget {
  const BagTab({super.key});
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return SafeArea(
      bottom: false,
      child: Column(children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(22, 14, 22, 10),
          child: Row(children: [
            Expanded(child: Text('My Bag', style: serif(28))),
            Text('${app.bagCount} items', style: sans(13, color: C.mute)),
          ]),
        ),
        Expanded(
          child: app.bag.isEmpty
              ? Center(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    const Icon(Icons.shopping_bag_outlined, size: 44, color: C.mute),
                    const SizedBox(height: 12),
                    Text('Your bag is empty.', style: sans(14, color: C.mute)),
                  ]),
                )
              : ListView(padding: const EdgeInsets.fromLTRB(22, 4, 22, 110), children: [
                  for (final l in app.bag) _BagRow(l),
                  const SizedBox(height: 10),
                  _sumRow('Subtotal', money(app.subtotal)),
                  _sumRow('Delivery', 'At checkout'),
                  const Divider(color: C.line, height: 28),
                  Row(children: [
                    Expanded(child: Text('Total', style: sans(17, weight: FontWeight.w600))),
                    Text(money(app.subtotal), style: sans(19, weight: FontWeight.w700)),
                  ]),
                  const SizedBox(height: 22),
                  PillButton('Checkout', icon: Icons.arrow_forward, onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CheckoutPage()))),
                ]),
        ),
      ]),
    );
  }

  Widget _sumRow(String a, String b) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [Expanded(child: Text(a, style: sans(13.5, color: C.mute))), Text(b, style: sans(13.5, color: C.mute))]),
      );
}

class _BagRow extends StatelessWidget {
  final BagLine line;
  const _BagRow(this.line);
  @override
  Widget build(BuildContext context) {
    final app = AppScope.read(context);
    final p = line.product;
    Widget step(IconData i, int d) => GestureDetector(
          onTap: () => app.setQty(line, line.qty + d),
          child: Container(width: 26, height: 26, decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: C.line)), child: Icon(i, size: 15)),
        );
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
      child: Row(children: [
        SizedBox(width: 82, height: 92, child: GarmentTile(p, color: line.color, radius: 14, pad: const EdgeInsets.all(6))),
        const SizedBox(width: 14),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: sans(13.5, weight: FontWeight.w600)),
            Text('${swatches[line.color]!.label} · ${line.size}', style: sans(12, color: C.mute)),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: Text(money(line.total), style: sans(15, weight: FontWeight.w700))),
              Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(color: C.bg, borderRadius: BorderRadius.circular(20)),
                child: Row(children: [
                  step(Icons.remove, -1),
                  SizedBox(width: 28, child: Text('${line.qty}', textAlign: TextAlign.center, style: sans(13, weight: FontWeight.w600))),
                  step(Icons.add, 1),
                ]),
              ),
            ]),
          ]),
        ),
      ]),
    );
  }
}

// ---------------------------------------------------------------- Profile
class ProfileTab extends StatelessWidget {
  const ProfileTab({super.key});
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    final initial = app.name.isEmpty ? 'E' : app.name[0];
    Widget stat(String n, String l) => Expanded(
          child: Column(children: [Text(n, style: sans(19, weight: FontWeight.w700)), Text(l, style: sans(11.5, color: C.mute))]),
        );
    Widget item(IconData i, String t, VoidCallback onTap) => InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 13),
            child: Row(children: [
              Container(width: 38, height: 38, decoration: BoxDecoration(color: C.tile, borderRadius: BorderRadius.circular(12)), child: Icon(i, size: 19)),
              const SizedBox(width: 14),
              Expanded(child: Text(t, style: sans(14, weight: FontWeight.w500))),
              const Icon(Icons.chevron_right, color: C.mute),
            ]),
          ),
        );
    return SafeArea(
      bottom: false,
      child: ListView(padding: const EdgeInsets.fromLTRB(22, 18, 22, 110), children: [
        Center(
          child: Container(
            width: 84,
            height: 84,
            alignment: Alignment.center,
            decoration: BoxDecoration(color: C.tile, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 4)),
            child: Text(initial, style: serif(34)),
          ),
        ),
        const SizedBox(height: 12),
        Center(child: Text(app.name.isEmpty ? 'Guest' : app.name, style: serif(23))),
        Center(child: Text(app.email.isEmpty ? 'Not signed in' : app.email, style: sans(12.5, color: C.mute))),
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 16),
          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
          child: Row(children: [
            stat('${app.orders.length}', 'Orders'),
            Container(width: 1, height: 30, color: C.line),
            stat('${app.saved.length}', 'Saved'),
            Container(width: 1, height: 30, color: C.line),
            stat('${app.bagCount}', 'In bag'),
          ]),
        ),
        const SizedBox(height: 22),
        Row(children: [
          Expanded(child: Text('Style board', style: serif(19))),
          GestureDetector(onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LookbookPage())), child: Text('Lookbook', style: sans(12.5, color: C.mute))),
        ]),
        const SizedBox(height: 12),
        SizedBox(
          height: 96,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: looks.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) => ClipRRect(borderRadius: BorderRadius.circular(14), child: Image.asset(looks[i].image, width: 72, fit: BoxFit.cover)),
          ),
        ),
        const SizedBox(height: 14),
        item(Icons.inventory_2_outlined, 'My Orders', () => toast(context, app.orders.isEmpty ? 'No orders yet' : '${app.orders.length} order(s) placed')),
        item(Icons.location_on_outlined, 'Saved Addresses', () => toast(context, app.address.isEmpty ? 'Add an address at checkout' : app.address)),
        item(Icons.credit_card, 'Payment Methods', () => toast(context, 'Payments aren\'t connected yet')),
        item(Icons.notifications_none, 'Notifications', () => toast(context, 'No new notifications')),
        item(Icons.help_outline, 'Help & Support', () => toast(context, 'Support isn\'t connected yet')),
        item(Icons.logout, 'Log out', () {
          app.signOut();
          Navigator.of(context).pushAndRemoveUntil(fade(const SignIn()), (_) => false);
        }),
      ]),
    );
  }
}
