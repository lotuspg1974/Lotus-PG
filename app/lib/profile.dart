import 'dart:convert';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

const _idTypes = ['Aadhaar', 'PAN', 'Voter ID', 'Company/College ID'];

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.user, required this.profile});
  final User user;
  final Map<String, dynamic>? profile;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> _text = {
    for (final key in ['name', 'fatherName', 'address', 'policeStation', 'mobile', 'emergency', 'org', 'idNumber'])
      key: TextEditingController(text: (widget.profile?[key] ?? '') as String),
  };
  late String _idType = (widget.profile?['idType'] ?? _idTypes.first) as String;
  late String _photo = (widget.profile?['photo'] ?? '') as String;
  late String _pdfName = (widget.profile?['aadhaarName'] ?? '') as String;
  String? _pdfData;
  bool _busy = false;

  void _say(String message) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));

  Future<void> _pickPhoto(ImageSource source) async {
    final image = await ImagePicker().pickImage(source: source, maxWidth: 320, maxHeight: 420, imageQuality: 70);
    if (image == null) return;
    final bytes = await image.readAsBytes();
    if (!mounted) return;
    if (bytes.length > 150 * 1024) return _say('That photo is too large. Please choose another.');
    setState(() => _photo = 'data:image/jpeg;base64,${base64Encode(bytes)}');
  }

  Future<void> _pickPdf() async {
    final file = await openFile(acceptedTypeGroups: [const XTypeGroup(label: 'PDF', mimeTypes: ['application/pdf'])]);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    if (!mounted) return;
    if (bytes.length < 5 || String.fromCharCodes(bytes.take(5)) != '%PDF-') return _say('Choose a PDF file.');
    if (bytes.length > 700 * 1024) return _say('The PDF must be under 700 KB.');
    setState(() {
      _pdfName = file.name;
      _pdfData = 'data:application/pdf;base64,${base64Encode(bytes)}';
    });
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    final db = FirebaseFirestore.instance;
    final uid = widget.user.uid;
    final status = widget.profile?['status'];
    try {
      if (_pdfData != null) {
        await db.doc('profileFiles/$uid').set({'name': _pdfName, 'data': _pdfData});
      }
      await db.doc('tenantProfiles/$uid').set({
        for (final entry in _text.entries) entry.key: entry.value.text.trim(),
        'idNumber': _text['idNumber']!.text.trim().toUpperCase(),
        'idType': _idType,
        'photo': _photo,
        'aadhaarName': _pdfName,
        if (_pdfData != null) 'aadhaarAt': DateTime.now().millisecondsSinceEpoch,
        'email': widget.user.email,
        // New and rejected profiles go back to the owner for checking.
        if (status == null || status == 'rejected') 'status': 'pending',
      }, SetOptions(merge: true));
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) {
        setState(() => _busy = false);
        _say('Not saved: $e');
      }
    }
  }

  Widget _field(String key, String label, {TextInputType? type, String? Function(String)? check}) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: TextFormField(
          controller: _text[key],
          keyboardType: type,
          decoration: InputDecoration(labelText: label),
          validator: (v) => check?.call((v ?? '').trim()),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final mobile = RegExp(r'^[6-9]\d{9}$');
    return Scaffold(
      appBar: AppBar(title: const Text('My profile')),
      body: Form(
        key: _form,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            _field('name', 'Full name *', check: (v) => RegExp(r"^[\p{L}][\p{L} .'-]{1,59}$", unicode: true).hasMatch(v) ? null : 'Enter your name using letters'),
            _field('mobile', 'Mobile number * (10 digits)', type: TextInputType.phone, check: (v) => mobile.hasMatch(v) ? null : 'Enter a 10-digit mobile number'),
            _field('emergency', 'Alternate number', type: TextInputType.phone, check: (v) => v.isEmpty || (mobile.hasMatch(v) && v != _text['mobile']!.text.trim()) ? null : 'Enter a different 10-digit number'),
            _field('org', 'Company / College'),
            _field('fatherName', "Father's full name", check: (v) => v.isEmpty ? 'Required' : null),
            _field('address', 'Permanent address with post office and PIN', check: (v) => v.isEmpty ? 'Required' : null),
            _field('policeStation', 'Police station (thana)', check: (v) => v.isEmpty ? 'Required' : null),
            DropdownButtonFormField<String>(
              initialValue: _idType,
              decoration: const InputDecoration(labelText: 'ID proof type'),
              items: [for (final t in _idTypes) DropdownMenuItem(value: t, child: Text(t))],
              onChanged: (v) => _idType = v ?? _idType,
            ),
            const SizedBox(height: 12),
            _field('idNumber', 'ID number', check: (v) {
              if (v.isEmpty) return null;
              if (_idType == 'Aadhaar') return RegExp(r'^\d{12}$').hasMatch(v.replaceAll(' ', '')) ? null : 'Aadhaar has 12 digits';
              if (_idType == 'PAN') return RegExp(r'^[A-Za-z]{5}\d{4}[A-Za-z]$').hasMatch(v) ? null : 'PAN looks like ABCDE1234F';
              return v.length >= 4 ? null : 'Too short';
            }),
            const Text('Passport size photo'),
            if (_photo.isNotEmpty)
              Padding(padding: const EdgeInsets.all(8), child: Image.memory(base64Decode(_photo.split(',').last), height: 140)),
            Wrap(spacing: 8, children: [
              OutlinedButton.icon(onPressed: () => _pickPhoto(ImageSource.camera), icon: const Icon(Icons.photo_camera), label: const Text('Camera')),
              OutlinedButton.icon(onPressed: () => _pickPhoto(ImageSource.gallery), icon: const Icon(Icons.photo), label: const Text('Gallery')),
            ]),
            const SizedBox(height: 12),
            OutlinedButton.icon(onPressed: _pickPdf, icon: const Icon(Icons.picture_as_pdf), label: Text(_pdfName.isEmpty ? 'Upload Aadhaar PDF (under 700 KB)' : 'Aadhaar: $_pdfName')),
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 8),
              child: Text('Your details are shared only with the PG owner for residence records. A masked Aadhaar is preferred.'),
            ),
            FilledButton(onPressed: _busy ? null : _save, child: Text(_busy ? 'Saving…' : 'Save profile')),
          ]),
        ),
      ),
    );
  }
}
