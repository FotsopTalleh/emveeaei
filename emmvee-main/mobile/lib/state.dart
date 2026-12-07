import 'package:flutter/widgets.dart';
import 'data.dart';

class BagLine {
  final String productId;
  final String color;
  final String size;
  int qty;
  BagLine(this.productId, this.color, this.size, this.qty);
  Product get product => productById(productId);
  double get total => product.price * qty;
}

class PlacedOrder {
  final String number;
  final double total;
  final List<BagLine> lines;
  final String delivery;
  PlacedOrder(this.number, this.total, this.lines, this.delivery);
}

/// App-wide state: who is signed in, the bag, saved pieces and orders. In memory only (no backend yet).
class AppState extends ChangeNotifier {
  String name = '';
  String email = '';
  final List<BagLine> bag = [];
  final Set<String> saved = {'celebrate-hoodie', 'box-tee', 'snapback'};
  final List<PlacedOrder> orders = [];
  String address = '';
  bool express = false;

  String get firstName => name.isEmpty ? 'there' : name.split(' ').first;
  int get bagCount => bag.fold(0, (n, l) => n + l.qty);
  double get subtotal => bag.fold(0.0, (n, l) => n + l.total);
  // Placeholder delivery prices: replace with real ones.
  double get deliveryFee => bag.isEmpty ? 0 : (express ? 12 : 5);
  double get total => subtotal + deliveryFee;

  void signIn(String mail) {
    email = mail.trim();
    final local = email.contains('@') ? email.split('@').first : email;
    final cleaned = local.replaceAll(RegExp(r'[._\-0-9]+'), ' ').trim();
    name = cleaned.isEmpty ? '' : cleaned.split(' ').map((w) => w.isEmpty ? w : w[0].toUpperCase() + w.substring(1)).join(' ');
    notifyListeners();
  }

  void signOut() {
    name = '';
    email = '';
    notifyListeners();
  }

  void add(String productId, String color, String size, [int qty = 1]) {
    final i = bag.indexWhere((l) => l.productId == productId && l.color == color && l.size == size);
    if (i >= 0) {
      bag[i].qty += qty;
    } else {
      bag.add(BagLine(productId, color, size, qty));
    }
    notifyListeners();
  }

  void setQty(BagLine line, int qty) {
    if (qty <= 0) {
      bag.remove(line);
    } else {
      line.qty = qty;
    }
    notifyListeners();
  }

  bool isSaved(String id) => saved.contains(id);
  void toggleSaved(String id) {
    saved.contains(id) ? saved.remove(id) : saved.add(id);
    notifyListeners();
  }

  void setExpress(bool v) {
    express = v;
    notifyListeners();
  }

  void setAddress(String v) {
    address = v.trim();
    notifyListeners();
  }

  PlacedOrder placeOrder() {
    final number = '#EMV-${(DateTime.now().millisecondsSinceEpoch % 100000).toString().padLeft(5, '0')}';
    final order = PlacedOrder(number, total, bag.map((l) => BagLine(l.productId, l.color, l.size, l.qty)).toList(), express ? 'Same day' : '2–3 days');
    orders.add(order);
    bag.clear();
    notifyListeners();
    return order;
  }
}

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}
