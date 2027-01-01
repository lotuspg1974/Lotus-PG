import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';

const _keep = Duration(days: 2); // counted from when it was read

CollectionReference<Map<String, dynamic>> _items(String uid) => FirebaseFirestore.instance.collection('notifications/$uid/items');

bool _expired(Map<String, dynamic> n) {
  final readAt = (n['readAt'] ?? 0) as int;
  return readAt > 0 && DateTime.now().millisecondsSinceEpoch - readAt > _keep.inMilliseconds;
}

/// Bell with a red dot while something is unread.
class NotificationBell extends StatelessWidget {
  const NotificationBell({super.key, required this.uid});
  final String uid;

  @override
  Widget build(BuildContext context) {
    return StreamBuilder(
      stream: _items(uid).snapshots(),
      builder: (context, snapshot) {
        var unread = false;
        for (final d in snapshot.data?.docs ?? []) {
          if (_expired(d.data())) {
            d.reference.delete().ignore();
          } else if (d.data()['readAt'] == 0) {
            unread = true;
          }
        }
        return IconButton(
          tooltip: 'Notifications',
          icon: Badge(isLabelVisible: unread, smallSize: 10, child: const Icon(Icons.notifications)),
          onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => _NotificationsScreen(uid: uid))),
        );
      },
    );
  }
}

class _NotificationsScreen extends StatelessWidget {
  const _NotificationsScreen({required this.uid});
  final String uid;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: StreamBuilder(
        stream: _items(uid).orderBy('createdAt', descending: true).snapshots(),
        builder: (context, snapshot) {
          if (snapshot.hasError) return const Center(child: Text('Cannot load notifications.'));
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          final docs = snapshot.data!.docs.where((d) => !_expired(d.data())).toList();
          // Opening this screen marks what is shown as read.
          for (final d in docs) {
            if (d.data()['readAt'] == 0) d.reference.update({'readAt': DateTime.now().millisecondsSinceEpoch}).ignore();
          }
          if (docs.isEmpty) return const Center(child: Text('No notifications.'));
          return ListView(
            padding: const EdgeInsets.all(12),
            children: [
              for (final d in docs)
                Card(
                  child: ListTile(
                    title: Text('${d.data()['title']}'),
                    subtitle: Text('${d.data()['body']}'),
                    trailing: IconButton(tooltip: 'Delete', icon: const Icon(Icons.delete_outline), onPressed: () => d.reference.delete()),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
