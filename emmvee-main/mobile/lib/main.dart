import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'screens/onboarding.dart';
import 'state.dart';
import 'ui.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(statusBarColor: Colors.transparent));
  runApp(EmmVeeApp(state: AppState()));
}

class EmmVeeApp extends StatelessWidget {
  final AppState state;
  const EmmVeeApp({super.key, required this.state});

  @override
  Widget build(BuildContext context) {
    return AppScope(
      state: state,
      child: MaterialApp(
        title: 'EmmVee',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: const Onboarding(),
      ),
    );
  }
}
