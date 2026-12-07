import 'package:flutter/material.dart';
import '../state.dart';
import '../ui.dart';
import 'shell.dart';

/// Two intro pages, then sign in.
class Onboarding extends StatefulWidget {
  const Onboarding({super.key});
  @override
  State<Onboarding> createState() => _OnboardingState();
}

class _OnboardingState extends State<Onboarding> {
  final _page = PageController();
  int _i = 0;

  void _next() {
    if (_i < 1) {
      _page.nextPage(duration: const Duration(milliseconds: 520), curve: Curves.easeOutCubic);
    } else {
      Navigator.of(context).pushReplacement(fade(const SignIn()));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: _i == 0 ? C.ink : C.bg,
      body: PageView(
        controller: _page,
        onPageChanged: (i) => setState(() => _i = i),
        children: [_IntroPhoto(onNext: _next), _IntroCollage(onNext: _next)],
      ),
    );
  }
}

class _Dots extends StatelessWidget {
  final int active;
  final bool light;
  const _Dots(this.active, {this.light = false});
  @override
  Widget build(BuildContext context) => Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: List.generate(3, (i) {
          final on = i == active;
          return AnimatedContainer(
            duration: const Duration(milliseconds: 300),
            margin: const EdgeInsets.symmetric(horizontal: 3),
            width: on ? 22 : 6,
            height: 6,
            decoration: BoxDecoration(
              color: (light ? Colors.white : C.ink).withValues(alpha: on ? 1 : 0.3),
              borderRadius: BorderRadius.circular(4),
            ),
          );
        }),
      );
}

class _IntroPhoto extends StatelessWidget {
  final VoidCallback onNext;
  const _IntroPhoto({required this.onNext});
  @override
  Widget build(BuildContext context) {
    return Column(children: [
      Expanded(
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(36)),
          child: Stack(fit: StackFit.expand, children: [
            Image.asset('assets/images/fp/hero/03.jpg', fit: BoxFit.cover, alignment: const Alignment(0.35, -0.2)),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.center, colors: [Color(0x99000000), Color(0x00000000)]),
              ),
            ),
            const SafeArea(child: Padding(padding: EdgeInsets.only(top: 24), child: Align(alignment: Alignment.topCenter, child: Wordmark(color: Colors.white)))),
          ]),
        ),
      ),
      SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(26, 30, 26, 18),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            RichText(
              text: TextSpan(style: serif(33, color: Colors.white, height: 1.15), children: [
                const TextSpan(text: 'Celebrate\n'),
                TextSpan(text: 'every', style: serif(33, color: const Color(0xFFBFBAB2), style: FontStyle.italic, height: 1.15)),
                const TextSpan(text: ' step.'),
              ]),
            ),
            const SizedBox(height: 10),
            Text('The Footprints collection, made to be worn as full sets.', style: sans(13.5, color: Colors.white70)),
            const SizedBox(height: 26),
            PillButton('Get Started', dark: false, icon: Icons.arrow_forward, onTap: onNext),
            const SizedBox(height: 20),
            const _Dots(0, light: true),
          ]),
        ),
      ),
    ]);
  }
}

class _IntroCollage extends StatelessWidget {
  final VoidCallback onNext;
  const _IntroCollage({required this.onNext});

  Widget _tile(String src, double h, {Alignment align = Alignment.center}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: ClipRRect(borderRadius: BorderRadius.circular(18), child: Image.asset(src, height: h, width: double.infinity, fit: BoxFit.cover, alignment: align)),
      );

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Column(children: [
        const SizedBox(height: 20),
        const Wordmark(),
        const SizedBox(height: 20),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18),
            child: LayoutBuilder(builder: (context, box) {
              final h = box.maxHeight;
              return ClipRect(
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(child: Column(children: [_tile('assets/images/fp/look/03.jpg', h * 0.52), _tile('assets/images/fp/look/06.jpg', h * 0.44)])),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Padding(
                      padding: EdgeInsets.only(top: h * 0.1),
                      child: Column(children: [_tile('assets/images/fp/look/01.jpg', h * 0.42), _tile('assets/images/fp/look/08.jpg', h * 0.4)]),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(child: Column(children: [_tile('assets/images/fp/look/07.jpg', h * 0.46), _tile('assets/images/fp/look/04.jpg', h * 0.5)])),
                ]),
              );
            }),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(26, 18, 26, 18),
          child: Column(children: [
            Text("Looks you'll love,", style: serif(29), textAlign: TextAlign.center),
            Text('styled by you', style: serif(29, style: FontStyle.italic, color: C.mute), textAlign: TextAlign.center),
            const SizedBox(height: 10),
            Text('Box-logo tees, Celebrate hoodies, caps and shorts\nfrom the Footprints collection.', style: sans(13, color: C.mute), textAlign: TextAlign.center),
            const SizedBox(height: 22),
            PillButton('Continue', onTap: onNext),
            const SizedBox(height: 18),
            const _Dots(1),
          ]),
        ),
      ]),
    );
  }
}

/// Sign in. There is no account backend yet: any email signs you in locally.
class SignIn extends StatefulWidget {
  const SignIn({super.key});
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  final _email = TextEditingController();
  final _pass = TextEditingController();
  bool _hide = true;

  void _go() {
    if (!_email.text.contains('@')) {
      toast(context, 'Enter your email address');
      return;
    }
    AppScope.read(context).signIn(_email.text);
    Navigator.of(context).pushReplacement(fade(const Shell()));
  }

  Widget _field(TextEditingController c, IconData icon, String hint, {bool password = false}) => Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: C.line)),
        child: Row(children: [
          Icon(icon, size: 20, color: C.mute),
          const SizedBox(width: 12),
          Expanded(
            child: TextField(
              controller: c,
              obscureText: password && _hide,
              keyboardType: password ? TextInputType.visiblePassword : TextInputType.emailAddress,
              style: sans(14.5),
              decoration: InputDecoration(border: InputBorder.none, hintText: hint, hintStyle: sans(14.5, color: C.mute)),
            ),
          ),
          if (password)
            GestureDetector(
              onTap: () => setState(() => _hide = !_hide),
              child: Icon(_hide ? Icons.visibility_outlined : Icons.visibility_off_outlined, size: 20, color: C.mute),
            ),
        ]),
      );

  Widget _social(String label, IconData icon) => Expanded(
        child: OutlinedButton.icon(
          onPressed: () => toast(context, '$label sign-in isn\'t connected yet'),
          icon: Icon(icon, size: 18, color: C.ink),
          label: Text(label, style: sans(13, weight: FontWeight.w500)),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(0, 50),
            backgroundColor: Colors.white,
            side: const BorderSide(color: C.line),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.symmetric(horizontal: 26), children: [
          const SizedBox(height: 26),
          const Center(child: Wordmark()),
          const SizedBox(height: 46),
          Text('Welcome\nback.', style: serif(38, height: 1.12)),
          const SizedBox(height: 10),
          Text('Log in to pick up where you left off.', style: sans(13.5, color: C.mute)),
          const SizedBox(height: 34),
          _field(_email, Icons.mail_outline, 'Email address'),
          const SizedBox(height: 12),
          _field(_pass, Icons.lock_outline, 'Password', password: true),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(onPressed: () => toast(context, 'Password reset isn\'t connected yet'), child: Text('Forgot password?', style: sans(12.5, weight: FontWeight.w500))),
          ),
          const SizedBox(height: 10),
          PillButton('Log In', onTap: _go),
          const SizedBox(height: 26),
          Row(children: [
            const Expanded(child: Divider(color: C.line)),
            Padding(padding: const EdgeInsets.symmetric(horizontal: 12), child: Text('or continue with', style: sans(12, color: C.mute))),
            const Expanded(child: Divider(color: C.line)),
          ]),
          const SizedBox(height: 18),
          Row(children: [_social('Google', Icons.g_mobiledata), const SizedBox(width: 10), _social('Apple', Icons.apple)]),
          const SizedBox(height: 40),
          Center(
            child: GestureDetector(
              onTap: _go,
              child: RichText(
                text: TextSpan(style: sans(13, color: C.mute), children: [
                  const TextSpan(text: 'New to EmmVee? '),
                  TextSpan(text: 'Create account', style: sans(13, weight: FontWeight.w600).copyWith(decoration: TextDecoration.underline)),
                ]),
              ),
            ),
          ),
          const SizedBox(height: 24),
        ]),
      ),
    );
  }
}

PageRoute<T> fade<T>(Widget page) => PageRouteBuilder<T>(
      transitionDuration: const Duration(milliseconds: 420),
      pageBuilder: (_, _, _) => page,
      transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: CurvedAnimation(parent: a, curve: Curves.easeOut), child: child),
    );
