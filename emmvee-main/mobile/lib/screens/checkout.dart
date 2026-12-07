import 'package:flutter/material.dart';
import '../data.dart';
import '../state.dart';
import '../ui.dart';
import 'onboarding.dart';

/// Checkout. No payment provider is connected: placing an order records it in the app only.
class CheckoutPage extends StatefulWidget {
  const CheckoutPage({super.key});
  @override
  State<CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends State<CheckoutPage> {
  int pay = 0;

  Future<void> _editAddress(AppState app) async {
    final c = TextEditingController(text: app.address);
    final v = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: C.bg,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(24, 24, 24, MediaQuery.of(ctx).viewInsets.bottom + 24),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Delivery address', style: serif(22)),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)),
            child: TextField(
              controller: c,
              autofocus: true,
              maxLines: 2,
              style: sans(14),
              decoration: InputDecoration(border: InputBorder.none, hintText: 'Street, area, city', hintStyle: sans(14, color: C.mute)),
            ),
          ),
          const SizedBox(height: 16),
          PillButton('Save address', onTap: () => Navigator.of(ctx).pop(c.text)),
        ]),
      ),
    );
    if (v != null) app.setAddress(v);
  }

  Widget _label(String t) => Padding(padding: const EdgeInsets.only(top: 22, bottom: 10), child: Text(t.toUpperCase(), style: kicker()));

  Widget _option({required bool on, required IconData icon, required String title, required String sub, required VoidCallback onTap}) => Expanded(
        child: GestureDetector(
          onTap: onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: on ? C.ink : Colors.transparent, width: 1.5)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Icon(icon, size: 20),
              const SizedBox(height: 14),
              Text(title, style: sans(13.5, weight: FontWeight.w600)),
              Text(sub, style: sans(11.5, color: C.mute)),
            ]),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(children: [
              RoundIcon(Icons.arrow_back_ios_new, size: 42, onTap: () => Navigator.of(context).pop()),
              Expanded(child: Text('Checkout', textAlign: TextAlign.center, style: serif(23))),
              const SizedBox(width: 42),
            ]),
          ),
          Expanded(
            child: ListView(padding: const EdgeInsets.symmetric(horizontal: 22), children: [
              _label('Delivery address'),
              GestureDetector(
                onTap: () => _editAddress(app),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
                  child: Row(children: [
                    Container(width: 42, height: 42, decoration: BoxDecoration(color: C.tile, borderRadius: BorderRadius.circular(12)), child: const Icon(Icons.location_on_outlined, size: 20)),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(app.address.isEmpty ? 'Add delivery address' : 'Home', style: sans(14, weight: FontWeight.w600)),
                        if (app.address.isNotEmpty) Text(app.address, maxLines: 2, overflow: TextOverflow.ellipsis, style: sans(12, color: C.mute)),
                      ]),
                    ),
                    Text(app.address.isEmpty ? 'Add' : 'Edit', style: sans(12.5, weight: FontWeight.w600).copyWith(decoration: TextDecoration.underline)),
                  ]),
                ),
              ),
              _label('Delivery'),
              Row(children: [
                _option(on: !app.express, icon: Icons.local_shipping_outlined, title: 'Standard', sub: '2–3 days · ${money(5)}', onTap: () => app.setExpress(false)),
                const SizedBox(width: 10),
                _option(on: app.express, icon: Icons.schedule, title: 'Express', sub: 'Same day · ${money(12)}', onTap: () => app.setExpress(true)),
              ]),
              _label('Payment'),
              for (final (n, icon, title, sub) in [(0, Icons.credit_card, 'Card', 'Pay with debit or credit card'), (1, Icons.payments_outlined, 'Pay on delivery', 'Cash or mobile money')])
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: GestureDetector(
                    onTap: () => setState(() => pay = n),
                    child: Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18)),
                      child: Row(children: [
                        Container(width: 46, height: 34, decoration: BoxDecoration(color: n == 0 ? C.ink : C.tile, borderRadius: BorderRadius.circular(8)), child: Icon(icon, size: 18, color: n == 0 ? Colors.white : C.ink)),
                        const SizedBox(width: 12),
                        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: sans(14, weight: FontWeight.w600)), Text(sub, style: sans(11.5, color: C.mute))])),
                        Icon(pay == n ? Icons.check_circle : Icons.radio_button_unchecked, color: pay == n ? C.ink : C.mute),
                      ]),
                    ),
                  ),
                ),
              const SizedBox(height: 8),
              Text('Payments aren\'t connected yet: placing an order records it in the app only.', style: sans(11.5, color: C.mute)),
              const SizedBox(height: 20),
            ]),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(22, 18, 22, 18),
            decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
            child: Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                  Text('Total (${app.bagCount} items)', style: sans(12, color: C.mute)),
                  Text(money(app.total), style: sans(22, weight: FontWeight.w700)),
                ]),
              ),
              SizedBox(
                width: 170,
                child: PillButton('Place Order', onTap: () {
                  if (app.bag.isEmpty) return toast(context, 'Your bag is empty');
                  if (app.address.isEmpty) {
                    toast(context, 'Add a delivery address first');
                    _editAddress(app);
                    return;
                  }
                  final order = app.placeOrder();
                  Navigator.of(context).pushReplacement(fade(ConfirmedPage(order: order)));
                }),
              ),
            ]),
          ),
        ]),
      ),
    );
  }
}

class ConfirmedPage extends StatelessWidget {
  final PlacedOrder order;
  const ConfirmedPage({super.key, required this.order});
  @override
  Widget build(BuildContext context) {
    final app = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(children: [
            const Spacer(),
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0.4, end: 1),
              duration: const Duration(milliseconds: 700),
              curve: Curves.elasticOut,
              builder: (_, v, child) => Transform.scale(scale: v, child: child),
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: const BoxDecoration(color: C.tile, shape: BoxShape.circle),
                child: Container(width: 96, height: 96, decoration: const BoxDecoration(color: C.ink, shape: BoxShape.circle), child: const Icon(Icons.check, color: Colors.white, size: 44)),
              ),
            ),
            const SizedBox(height: 26),
            Text('Thank you, ${app.firstName}', style: serif(28), textAlign: TextAlign.center),
            const SizedBox(height: 8),
            Text('Your order is confirmed and being\npacked with care.', style: sans(13.5, color: C.mute), textAlign: TextAlign.center),
            const SizedBox(height: 26),
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24)),
              child: Column(children: [
                Row(children: [
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Order number', style: sans(11.5, color: C.mute)), Text(order.number, style: sans(16, weight: FontWeight.w700))])),
                  Column(crossAxisAlignment: CrossAxisAlignment.end, children: [Text('Total', style: sans(11.5, color: C.mute)), Text(money(order.total), style: sans(16, weight: FontWeight.w700))]),
                ]),
                const Divider(color: C.line, height: 28),
                Row(children: [
                  Container(width: 42, height: 42, decoration: BoxDecoration(color: C.tile, borderRadius: BorderRadius.circular(12)), child: const Icon(Icons.local_shipping_outlined, size: 20)),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('Estimated delivery', style: sans(11.5, color: C.mute)), Text(order.delivery, style: sans(14, weight: FontWeight.w600))])),
                ]),
                const SizedBox(height: 14),
                Row(children: [
                  for (final l in order.lines.take(4)) Padding(padding: const EdgeInsets.only(right: 6), child: SizedBox(width: 46, height: 52, child: GarmentTile(l.product, color: l.color, radius: 10, pad: const EdgeInsets.all(3)))),
                  const Spacer(),
                  Text('${order.lines.fold(0, (n, l) => n + l.qty)} items', style: sans(12, color: C.mute)),
                ]),
              ]),
            ),
            const Spacer(),
            PillButton('Track Order', onTap: () => toast(context, 'Order tracking isn\'t connected yet')),
            TextButton(onPressed: () => Navigator.of(context).pop(), child: Text('Continue shopping', style: sans(13.5, weight: FontWeight.w500))),
            const SizedBox(height: 8),
          ]),
        ),
      ),
    );
  }
}
