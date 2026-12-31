import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import 'config.dart';

/// On start, compares this build with downloads/version.json on the website.
class UpdateCheck extends StatefulWidget {
  const UpdateCheck({super.key, required this.child});
  final Widget child;

  @override
  State<UpdateCheck> createState() => _UpdateCheckState();
}

class _UpdateCheckState extends State<UpdateCheck> {
  @override
  void initState() {
    super.initState();
    _check();
  }

  Future<void> _check() async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 8);
    try {
      final url = Uri.parse('${siteUrl}downloads/version.json?t=${DateTime.now().millisecondsSinceEpoch}');
      final response = await (await client.getUrl(url)).close();
      if (response.statusCode != 200) return;
      final latest = jsonDecode(await response.transform(utf8.decoder).join()) as Map<String, dynamic>;
      final current = int.parse((await PackageInfo.fromPlatform()).buildNumber);
      if ((latest['build'] as int) <= current || !mounted) return;
      final update = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Update available'),
          content: Text('Version ${latest['version']} is ready. Download it, then open the file to install.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Later')),
            FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Update')),
          ],
        ),
      );
      if (update == true) {
        await launchUrl(Uri.parse('${siteUrl}downloads/lotus-pg-app.apk'), mode: LaunchMode.externalApplication);
      }
    } catch (_) {
      // No internet or no version file yet: carry on.
    } finally {
      client.close();
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
