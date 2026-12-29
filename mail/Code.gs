// Lotus PG email sender. Paste into script.google.com while signed in as the PG's Gmail.
const ADMIN_EMAIL = 'lotuspg1974@gmail.com';
const API_KEY = 'AIzaSyDlga3UXutri-1Rseh3EII4D89GSDct-C4';

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    checkAdmin_(data.idToken);
    const messages = data.messages || [];
    if (!messages.length || messages.length > 50) throw new Error('Send between 1 and 50 emails at a time.');
    let sent = 0;
    const failed = [];
    messages.forEach(function (m) {
      try {
        if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Daily email limit reached');
        const options = { htmlBody: m.html, name: 'Lotus PG' };
        if (m.pdfName) {
          options.attachments = [Utilities.newBlob(m.html, 'text/html', 'receipt.html').getAs('application/pdf').setName(m.pdfName)];
        }
        MailApp.sendEmail(m.to, m.subject, 'Please view this email in HTML.', options);
        sent++;
      } catch (err) {
        failed.push(m.to + ': ' + err.message);
      }
    });
    return reply_({ ok: true, sent: sent, failed: failed });
  } catch (err) {
    return reply_({ ok: false, error: err.message });
  }
}

// Only a signed-in admin of your Firebase project can send.
function checkAdmin_(idToken) {
  const res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true,
  });
  const user = (JSON.parse(res.getContentText()).users || [])[0];
  if (res.getResponseCode() !== 200 || !user || user.email !== ADMIN_EMAIL) throw new Error('Not authorised. Check API_KEY and ADMIN_EMAIL in the script.');
}

function reply_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor to grant permission. It emails you a test.
function authorise() {
  UrlFetchApp.fetch('https://www.google.com');
  MailApp.sendEmail(ADMIN_EMAIL, 'Lotus PG mail is ready', 'The sender script is authorised.');
}
