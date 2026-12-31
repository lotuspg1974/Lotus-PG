import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'config.dart';
import 'web.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _signUp = false;
  bool _busy = false;
  String _error = '';

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    final email = _email.text.trim().toLowerCase();
    if (email == adminEmail) {
      setState(() => _error = 'This is the admin account. Use "Admin" below.');
      return;
    }
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      final auth = FirebaseAuth.instance;
      if (_signUp) {
        await auth.createUserWithEmailAndPassword(email: email, password: _password.text);
      } else {
        await auth.signInWithEmailAndPassword(email: email, password: _password.text);
      }
    } on FirebaseAuthException catch (e) {
      _error = switch (e.code) {
        'invalid-credential' => 'Incorrect email or password.',
        'email-already-in-use' => 'This email is already registered. Sign in instead.',
        'admin-restricted-operation' || 'operation-not-allowed' => 'Sign-up is switched off. Ask the PG owner.',
        'network-request-failed' => 'No internet connection.',
        _ => e.message ?? e.code,
      };
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    void open(bool admin) => Navigator.push(context, MaterialPageRoute(builder: (_) => WebScreen(admin: admin)));
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _form,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Image.asset('assets/logo.png', height: 96),
                  const SizedBox(height: 12),
                  Text('Lotus PG', textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineMedium),
                  const Text('by Pradeep Chaudhary', textAlign: TextAlign.center),
                  const SizedBox(height: 24),
                  Text(_signUp ? 'Create resident account' : 'Resident login', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Email'),
                    validator: (v) => (v ?? '').contains('@') ? null : 'Enter your email',
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _password,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password'),
                    validator: (v) => (v ?? '').length >= (_signUp ? 8 : 1) ? null : (_signUp ? 'At least 8 characters' : 'Enter your password'),
                  ),
                  if (_error.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Text(_error, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                    ),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: _busy ? null : _submit, child: Text(_signUp ? 'Sign up' : 'Sign in')),
                  TextButton(
                    onPressed: () => setState(() {
                      _signUp = !_signUp;
                      _error = '';
                    }),
                    child: Text(_signUp ? 'I already have an account' : 'New resident? Sign up'),
                  ),
                  const Divider(height: 32),
                  OutlinedButton.icon(onPressed: () => open(false), icon: const Icon(Icons.language), label: const Text('View website')),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(onPressed: () => open(true), icon: const Icon(Icons.admin_panel_settings), label: const Text('Admin')),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
