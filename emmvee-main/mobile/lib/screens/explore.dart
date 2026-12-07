import 'package:flutter/material.dart';
import '../data.dart';
import '../ui.dart';
import 'shell.dart';

/// All pieces, filterable by category chips and a search box.
class ExplorePage extends StatefulWidget {
  final String? startCat;
  final bool searchFirst;
  const ExplorePage({super.key, this.startCat, this.searchFirst = false});
  @override
  State<ExplorePage> createState() => _ExplorePageState();
}

class _ExplorePageState extends State<ExplorePage> {
  late int chip = widget.startCat == null ? 0 : categories.indexWhere((c) => c.id == widget.startCat) + 1;
  final _q = TextEditingController();

  @override
  Widget build(BuildContext context) {
    final q = _q.text.trim().toLowerCase();
    final list = products.where((p) {
      if (chip > 0 && p.cat != categories[chip - 1].id) return false;
      return q.isEmpty || p.name.toLowerCase().contains(q) || categoryOf(p.cat).label.toLowerCase().contains(q);
    }).toList();
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 22, 0),
            child: Row(children: [
              IconButton(onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.arrow_back_ios_new, size: 20)),
              const Spacer(),
            ]),
          ),
          const ScreenHeader('Footprints', 'Explore'),
          Padding(
            padding: const EdgeInsets.fromLTRB(22, 0, 22, 14),
            child: Container(
              height: 50,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(26)),
              child: Row(children: [
                const Icon(Icons.search, size: 20, color: C.mute),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _q,
                    autofocus: widget.searchFirst,
                    onChanged: (_) => setState(() {}),
                    style: sans(14),
                    decoration: InputDecoration(border: InputBorder.none, hintText: 'Search hoodies, tees, caps', hintStyle: sans(14, color: C.mute)),
                  ),
                ),
              ]),
            ),
          ),
          ChoiceChipRow(labels: ['All', ...categories.map((c) => c.label)], selected: chip, onSelect: (i) => setState(() => chip = i)),
          const SizedBox(height: 16),
          Expanded(
            child: list.isEmpty
                ? Center(child: Text('Nothing matches "${_q.text}".', style: sans(13.5, color: C.mute)))
                : SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(22, 0, 22, 30),
                    child: Masonry(children: [
                      for (var i = 0; i < list.length; i++) ProductCard(list[i], aspect: i % 3 == 1 ? 0.68 : 0.86, onOpen: (p) => openProduct(context, p)),
                    ]),
                  ),
          ),
        ]),
      ),
    );
  }
}

/// Campaign photos with a hotspot on the featured piece.
class LookbookPage extends StatefulWidget {
  const LookbookPage({super.key});
  @override
  State<LookbookPage> createState() => _LookbookPageState();
}

class _LookbookPageState extends State<LookbookPage> {
  int i = 0;

  @override
  Widget build(BuildContext context) {
    final look = looks[i];
    final p = productById(look.productId);
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 22, 0),
            child: Row(children: [IconButton(onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.arrow_back_ios_new, size: 20))]),
          ),
          ScreenHeader('The Footprints edit', 'Lookbook', trailing: RoundIcon(Icons.ios_share, onTap: () => toast(context, 'Sharing isn\'t connected yet'))),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 22),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(28),
                child: LayoutBuilder(builder: (context, box) {
                  return Stack(fit: StackFit.expand, children: [
                    AnimatedSwitcher(
                      duration: const Duration(milliseconds: 400),
                      child: Image.asset(look.image, key: ValueKey(look.image), fit: BoxFit.cover, width: box.maxWidth, height: box.maxHeight),
                    ),
                    Positioned(
                      left: box.maxWidth * look.hotspot.dx - 16,
                      top: box.maxHeight * look.hotspot.dy - 16,
                      child: const _Pulse(),
                    ),
                    Positioned(
                      left: 14,
                      right: 14,
                      bottom: 14,
                      child: GestureDetector(
                        onTap: () => openProduct(context, p, look.color),
                        child: Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
                          child: Row(children: [
                            SizedBox(width: 50, height: 50, child: GarmentTile(p, color: look.color, radius: 12, pad: const EdgeInsets.all(4))),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: sans(13.5, weight: FontWeight.w600)),
                                Text('${swatches[look.color]!.label} · ${money(p.price)}', style: sans(12, color: C.mute)),
                              ]),
                            ),
                            Container(width: 40, height: 40, decoration: const BoxDecoration(color: C.ink, shape: BoxShape.circle), child: const Icon(Icons.add, color: Colors.white, size: 20)),
                          ]),
                        ),
                      ),
                    ),
                  ]);
                }),
              ),
            ),
          ),
          const SizedBox(height: 16),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 22),
            child: Row(children: [Expanded(child: Text('More looks', style: serif(19))), Text('${i + 1} / ${looks.length}', style: sans(12.5, color: C.mute))]),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 92,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 22),
              itemCount: looks.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, n) => GestureDetector(
                onTap: () => setState(() => i = n),
                child: AnimatedOpacity(
                  duration: const Duration(milliseconds: 200),
                  opacity: n == i ? 1 : 0.55,
                  child: ClipRRect(borderRadius: BorderRadius.circular(14), child: Image.asset(looks[n].image, width: 70, fit: BoxFit.cover)),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
        ]),
      ),
    );
  }
}

class _Pulse extends StatefulWidget {
  const _Pulse();
  @override
  State<_Pulse> createState() => _PulseState();
}

class _PulseState extends State<_Pulse> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 32,
        height: 32,
        child: AnimatedBuilder(
          animation: _c,
          builder: (_, _) => Stack(alignment: Alignment.center, children: [
            Container(
              width: 14 + 18 * _c.value,
              height: 14 + 18 * _c.value,
              decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.6 * (1 - _c.value)), shape: BoxShape.circle),
            ),
            Container(
              width: 16,
              height: 16,
              decoration: BoxDecoration(color: Colors.white, shape: BoxShape.circle, border: Border.all(color: C.ink, width: 4)),
            ),
          ]),
        ),
      );
}
