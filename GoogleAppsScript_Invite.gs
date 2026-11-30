/**
 * Hikami Cashflow — Google Apps Script untuk Undang Teman (Spreadsheet + Email)
 *
 * Cara Pasang (1 Menit):
 * 1. Buka Google Sheets baru -> menu Extensions -> Apps Script.
 * 2. Hapus kode lama, tempel seluruh kode di bawah ini, lalu Save.
 * 3. Klik Deploy -> New deployment -> Type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Authorize izin Gmail/MailApp & Sheets, lalu salin Web App URL (/exec).
 * 5. Tempel URL tersebut di Hikami Cashflow -> Pengaturan -> Integrasi Apps Script.
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var name = String(data.name || 'Teman').trim();
    var email = String(data.email || '').trim();
    var access = String(data.access || 'Catat & Lihat').trim();
    var invitedAt = String(data.invitedAt || new Date().toISOString());
    var appUrl = String(data.appUrl || 'https://hikami-cashflow.vercel.app/');

    if (!email || email.indexOf('@') === -1) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: 'Email tidak valid' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 1. Catat ke Google Spreadsheet (sheet "Undangan")
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Undangan') || ss.insertSheet('Undangan');
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(['Waktu Undang', 'Nama', 'Email', 'Hak Akses', 'Status Email']);
    }

    // 2. Kirim Email Undangan via MailApp
    var subject = 'Undangan Keuangan Bersama — Hikami Cashflow';
    var htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">' +
      '<h2 style="color:#0f172a;margin-top:0;">Halo ' + name + ',</h2>' +
      '<p style="color:#334155;line-height:1.6;">Anda diundang untuk bergabung dalam workspace <strong>Keuangan Bersama Hikami Cashflow</strong> dengan hak akses: <strong>' + access + '</strong>.</p>' +
      '<p style="margin:24px 0;"><a href="' + appUrl + '" style="background:#0ea5e9;color:#ffffff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold;">Buka Hikami Cashflow</a></p>' +
      '<p style="color:#64748b;font-size:12px;">Dikirim otomatis melalui Hikami Cashflow · Google Apps Script</p>' +
      '</div>';

    MailApp.sendEmail({
      to: email,
      subject: subject,
      htmlBody: htmlBody
    });

    sheet.appendRow([invitedAt, name, email, access, 'Terkirim']);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, message: 'Email undangan terkirim ke ' + email }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
