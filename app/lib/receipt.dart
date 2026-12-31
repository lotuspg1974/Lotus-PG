import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

String monthName(String month) => '${_months[int.parse(month.substring(5)) - 1]} ${month.substring(0, 4)}';

/// Builds a PDF receipt for one month and opens the share sheet to save or send it.
Future<void> shareReceipt(Map<String, dynamic> statement, Map<String, dynamic> month) async {
  final items = (month['items'] as List).cast<Map<String, dynamic>>();
  final id = statement['tenantId'] as String;
  final number = 'LPG-${(month['month'] as String).replaceAll('-', '')}-${id.substring(id.length < 6 ? 0 : id.length - 6).toUpperCase()}';
  final total = items.fold<num>(0, (sum, i) => sum + (i['paid'] as num));

  final doc = pw.Document();
  doc.addPage(pw.MultiPage(
    build: (context) => [
      pw.Header(level: 0, text: 'Lotus PG by Pradeep Chaudhary'),
      pw.Text('N11, Rasoolpur Nawada, B Block, Sector 62, Noida 201309 | +91 8802587934'),
      pw.SizedBox(height: 16),
      pw.Text('Payment receipt $number', style: pw.TextStyle(fontSize: 16, fontWeight: pw.FontWeight.bold)),
      pw.Text('Received from ${statement['name']}, Room ${statement['room']}, for ${monthName(month['month'] as String)}.'),
      pw.SizedBox(height: 12),
      pw.TableHelper.fromTextArray(
        headers: ['Item', 'Amount (Rs.)', 'Paid (Rs.)', 'Balance (Rs.)'],
        data: [for (final i in items) [i['label'], '${i['amount']}', '${i['paid']}', '${i['balance']}']],
      ),
      pw.SizedBox(height: 12),
      pw.Text('Total received: Rs. $total', style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
      for (final i in items)
        for (final p in (i['payments'] as List))
          pw.Bullet(text: '${p['date']}: Rs. ${p['amount']} by ${p['mode']} (${i['label']})'),
      pw.SizedBox(height: 16),
      pw.Text('This is a computer-generated receipt.'),
    ],
  ));
  await Printing.sharePdf(bytes: await doc.save(), filename: '$number.pdf');
}
