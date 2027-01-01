import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'auth.dart';
import 'config.dart';
import 'tenant.dart';
import 'update.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(
    options: const FirebaseOptions(apiKey: apiKey, appId: appId, messagingSenderId: senderId, projectId: projectId),
  );
  runApp(const LotusApp());
}

/// Follows the phone until the user picks light or dark. Kept while the app is open.
final themeMode = ValueNotifier(ThemeMode.system);

class LotusApp extends StatelessWidget {
  const LotusApp({super.key});

  @override
  Widget build(BuildContext context) {
    const green = Color(0xFF047857);
    ThemeData theme(Brightness brightness) => ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: green, brightness: brightness),
          inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
        );
    return ValueListenableBuilder(
      valueListenable: themeMode,
      builder: (context, mode, _) => MaterialApp(
      themeMode: mode,
      title: 'Lotus PG',
      debugShowCheckedModeBanner: false,
      theme: theme(Brightness.light),
      darkTheme: theme(Brightness.dark),
      home: const UpdateCheck(child: Gate()),
      ),
    );
  }
}

/// Signed-in residents see their home; everyone else sees the login screen.
class Gate extends StatelessWidget {
  const Gate({super.key});

  @override
  Widget build(BuildContext context) {
    return StreamBuilder<User?>(
      stream: FirebaseAuth.instance.authStateChanges(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        }
        final user = snapshot.data;
        return user == null || user.email == adminEmail ? const AuthScreen() : TenantHome(user: user);
      },
    );
  }
}
