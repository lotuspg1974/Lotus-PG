import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import 'main.dart';
import 'notifications.dart';
import 'profile.dart';
import 'receipt.dart';
import 'web.dart';

typedef Json = Map<String, dynamic>;

class TenantHome extends StatelessWidget {
  const TenantHome({super.key, required this.user});
  final User user;

  /// Fetches the latest data from the server; the open screens update themselves.
  Future<void> _refresh(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    const server = GetOptions(source: Source.server);
    try {
      final db = FirebaseFirestore.instance;
      await Future.wait([
        db.doc('tenantProfiles/${user.uid}').get(server),
        db.doc('pgSettings/info').get(server),
      ]);
      // Readable only once the owner has prepared it.
      await db.doc('statements/${user.uid}').get(server);
      messenger.showSnackBar(const SnackBar(content: Text('Updated')));
    } catch (_) {
      messenger.showSnackBar(const SnackBar(content: Text('Could not refresh. Check your internet.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final db = FirebaseFirestore.instance;
    return StreamBuilder(
      stream: db.doc('tenantProfiles/${user.uid}').snapshots(),
      builder: (context, profileSnapshot) {
        final profile = profileSnapshot.data?.data();
        final verified = profile?['status'] == 'verified';
        return Scaffold(
          appBar: AppBar(
            title: const Text('Lotus PG'),
            actions: [
              IconButton(
                tooltip: 'Light or dark',
                icon: const Icon(Icons.brightness_6),
                onPressed: () => themeMode.value = Theme.of(context).brightness == Brightness.dark ? ThemeMode.light : ThemeMode.dark,
              ),
              NotificationBell(uid: user.uid),
              IconButton(tooltip: 'Refresh', icon: const Icon(Icons.refresh), onPressed: () => _refresh(context)),
              IconButton(
                tooltip: 'View website',
                icon: const Icon(Icons.language),
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const WebScreen(admin: false))),
              ),
              IconButton(tooltip: 'Log out', icon: const Icon(Icons.logout), onPressed: () => FirebaseAuth.instance.signOut()),
            ],
          ),
          body: profileSnapshot.hasError
              ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text('Cannot load your profile.\n${profileSnapshot.error}')))
              : !profileSnapshot.hasData
                  ? const Center(child: CircularProgressIndicator())
                  : RefreshIndicator(
                      onRefresh: () => _refresh(context),
                      child: ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.all(16),
                        children: [
                          const _Notice(),
                          _StatusCard(profile: profile, user: user),
                          if (verified) _Statement(uid: user.uid),
                        ],
                      ),
                    ),
        );
      },
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice();

  @override
  Widget build(BuildContext context) {
    return StreamBuilder(
      stream: FirebaseFirestore.instance.doc('pgSettings/info').snapshots(),
      builder: (context, snapshot) {
        final notice = (snapshot.data?.data()?['notice'] ?? '') as String;
        if (notice.isEmpty) return const SizedBox.shrink();
        return Card(color: Colors.amber.shade200, child: ListTile(leading: const Icon(Icons.campaign, color: Colors.black), title: Text(notice, style: const TextStyle(color: Colors.black))));
      },
    );
  }
}

class _StatusCard extends StatelessWidget {
  const _StatusCard({required this.profile, required this.user});
  final Json? profile;
  final User user;

  @override
  Widget build(BuildContext context) {
    final status = profile?['status'] as String?;
    final (icon, title, text) = switch (status) {
      'verified' => (Icons.verified, 'Verified resident', 'Tap to update your details.'),
      'pending' => (Icons.hourglass_top, 'Waiting for verification', 'The owner will check your profile. Tap to edit it.'),
      'rejected' => (Icons.error_outline, 'Please correct your profile', (profile?['note'] ?? '') as String),
      _ => (Icons.person_add, 'Complete your profile', 'Needed before you can see your dues.'),
    };
    return Card(
      child: ListTile(
        leading: Icon(icon),
        title: Text(title),
        subtitle: Text(text),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => ProfileScreen(user: user, profile: profile))),
      ),
    );
  }
}

class _Statement extends StatelessWidget {
  const _Statement({required this.uid});
  final String uid;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder(
      stream: FirebaseFirestore.instance.doc('statements/$uid').snapshots(),
      builder: (context, snapshot) {
        final data = snapshot.data?.data();
        if (data == null) {
          return const Padding(padding: EdgeInsets.all(16), child: Text('Your statement is being prepared. It appears after the owner next opens the admin panel.'));
        }
        final months = (data['months'] as List).cast<Json>();
        num total(Json month, String key) => (month['items'] as List).fold<num>(0, (sum, i) => sum + (i[key] as num));
        final due = months.fold<num>(0, (sum, m) => sum + total(m, 'balance'));
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${data['name']} · Room ${data['room']} · Bed ${data['bed']}'),
                  const SizedBox(height: 8),
                  Text('Pending dues: Rs. $due', style: Theme.of(context).textTheme.headlineSmall),
                  Text('Updated ${data['updatedAt']}'),
                ]),
              ),
            ),
            for (final month in months)
              Card(
                child: ExpansionTile(
                  title: Text(monthName(month['month'] as String)),
                  subtitle: Text(total(month, 'balance') > 0 ? 'Due Rs. ${total(month, 'balance')}' : 'Paid Rs. ${total(month, 'paid')}'),
                  leading: Icon(total(month, 'balance') > 0 ? Icons.pending_actions : Icons.check_circle),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  children: [
                    for (final item in (month['items'] as List).cast<Json>())
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text('${item['label']}: Rs. ${item['amount']}'),
                        subtitle: Text([
                          'Paid Rs. ${item['paid']}, balance Rs. ${item['balance']}',
                          if ((item['detail'] as String).isNotEmpty) item['detail'],
                        ].join('\n')),
                      ),
                    if (total(month, 'paid') > 0)
                      FilledButton.icon(
                        onPressed: () => shareReceipt(data, month),
                        icon: const Icon(Icons.download),
                        label: const Text('Download receipt'),
                      ),
                  ],
                ),
              ),
          ],
        );
      },
    );
  }
}
