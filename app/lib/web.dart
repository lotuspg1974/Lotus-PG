import 'dart:convert';
import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

import 'config.dart';

/// The website inside the app. Admin features are therefore identical to the website.
class WebScreen extends StatefulWidget {
  const WebScreen({super.key, required this.admin});
  final bool admin;

  @override
  State<WebScreen> createState() => _WebScreenState();
}

class _WebScreenState extends State<WebScreen> {
  late final WebViewController _controller;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    final site = Uri.parse(siteUrl);
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      // The website sends downloads here, because a WebView cannot save files.
      ..addJavaScriptChannel('LotusApp', onMessageReceived: (m) => _saveFile(m.message))
      ..setNavigationDelegate(NavigationDelegate(
        onPageFinished: (_) => setState(() => _loading = false),
        onWebResourceError: (e) {
          if (e.isForMainFrame ?? false) setState(() => _failed = true);
        },
        onNavigationRequest: (request) {
          final url = Uri.parse(request.url);
          final inside = url.host == site.host && url.path.startsWith(site.path) && !url.path.endsWith('.apk');
          if (!request.isMainFrame || inside) return NavigationDecision.navigate;
          launchUrl(url, mode: LaunchMode.externalApplication); // phone, WhatsApp, maps, email
          return NavigationDecision.prevent;
        },
      ))
      ..setOnJavaScriptAlertDialog((r) => _dialog(r.message, cancel: false))
      ..setOnJavaScriptConfirmDialog((r) async => await _dialog(r.message) ?? false)
      ..setOnJavaScriptTextInputDialog((r) => _prompt(r.message, r.defaultText ?? ''))
      ..loadRequest(Uri.parse(widget.admin ? '$siteUrl#admin' : siteUrl));

    final platform = _controller.platform;
    if (platform is AndroidWebViewController) {
      platform.setOnShowFileSelector((params) async {
        final types = params.acceptTypes.where((t) => t.contains('/')).toList();
        final file = await openFile(acceptedTypeGroups: [XTypeGroup(label: 'files', mimeTypes: types.isEmpty ? null : types)]);
        return file == null ? <String>[] : [Uri.file(file.path).toString()];
      });
    }
  }

  Future<bool?> _dialog(String message, {bool cancel = true}) => showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          content: Text(message),
          actions: [
            if (cancel) TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('OK')),
          ],
        ),
      );

  Future<String> _prompt(String message, String initial) async {
    final input = TextEditingController(text: initial);
    final value = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        content: Column(mainAxisSize: MainAxisSize.min, children: [Text(message), const SizedBox(height: 12), TextField(controller: input)]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, input.text), child: const Text('OK')),
        ],
      ),
    );
    return value ?? '';
  }

  Future<void> _saveFile(String message) async {
    try {
      final data = jsonDecode(message) as Map<String, dynamic>;
      final name = (data['name'] as String).replaceAll(RegExp(r'[^A-Za-z0-9 ._-]'), '_');
      final bytes = UriData.parse(data['data'] as String).contentAsBytes();
      final file = File('${(await getTemporaryDirectory()).path}/$name');
      await file.writeAsBytes(bytes);
      await SharePlus.instance.share(ShareParams(files: [XFile(file.path)]));
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Could not save the file: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final navigator = Navigator.of(context);
        if (await _controller.canGoBack()) {
          await _controller.goBack();
        } else {
          navigator.pop();
        }
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(widget.admin ? 'Admin' : 'Lotus PG'),
          actions: [
            IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: () {
                setState(() => _failed = false);
                _controller.reload();
              },
            ),
          ],
        ),
        body: SafeArea(
          child: _failed
              ? const Center(child: Text('Could not load. Check your internet and tap refresh.'))
              : Stack(children: [
                  WebViewWidget(controller: _controller),
                  if (_loading) const LinearProgressIndicator(),
                ]),
        ),
      ),
    );
  }
}
