import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';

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
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (context) => _UpdateDialog(version: '${latest['version']}', build: latest['build'] as int),
      );
    } catch (_) {
      // No internet or no version file yet: carry on.
    } finally {
      client.close();
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Downloads the new APK inside the app, then opens Android's install screen.
class _UpdateDialog extends StatefulWidget {
  const _UpdateDialog({required this.version, required this.build});
  final String version;
  final int build;

  @override
  State<_UpdateDialog> createState() => _UpdateDialogState();
}

class _UpdateDialogState extends State<_UpdateDialog> {
  HttpClient? _client;
  File? _apk; // set once the download is complete
  double? _progress;
  bool _busy = false;
  String _message = '';

  Future<void> _download() async {
    setState(() {
      _busy = true;
      _progress = null;
      _message = '';
    });
    final client = _client = HttpClient()..connectionTimeout = const Duration(seconds: 15);
    try {
      final file = File('${(await getTemporaryDirectory()).path}/lotus-pg-${widget.build}.apk');
      final url = Uri.parse('${siteUrl}downloads/lotus-pg-app.apk?b=${widget.build}');
      final response = await (await client.getUrl(url)).close();
      if (response.statusCode != 200) throw const HttpException('Download failed');
      final total = response.contentLength;
      var received = 0;
      final sink = file.openWrite();
      try {
        await sink.addStream(response.map((chunk) {
          received += chunk.length;
          if (total > 0 && mounted) setState(() => _progress = received / total);
          return chunk;
        }));
      } finally {
        await sink.close();
      }
      if (total > 0 && received != total) throw const HttpException('Incomplete download');
      if (!mounted) return;
      _apk = file;
      await _install();
    } catch (_) {
      if (mounted) setState(() => _message = 'Download failed. Check your internet and try again.');
    } finally {
      client.close();
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _install() async {
    final result = await OpenFilex.open(_apk!.path, type: 'application/vnd.android.package-archive');
    if (!mounted) return;
    setState(() => _message = result.type == ResultType.done
        ? 'If the install did not start, allow Lotus PG to install apps, then tap Install.'
        : 'Could not open the installer: ${result.message}');
  }

  @override
  void dispose() {
    _client?.close(force: true);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final percent = _progress == null ? '' : ' ${(_progress! * 100).round()}%';
    return AlertDialog(
      title: const Text('Update available'),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        Text(_busy && _apk == null ? 'Downloading…$percent' : 'Version ${widget.version} is ready.'),
        if (_busy && _apk == null) Padding(padding: const EdgeInsets.only(top: 12), child: LinearProgressIndicator(value: _progress)),
        if (_message.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_message)),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Later')),
        FilledButton(onPressed: _busy ? null : (_apk == null ? _download : _install), child: Text(_apk == null ? 'Update' : 'Install')),
      ],
    );
  }
}
