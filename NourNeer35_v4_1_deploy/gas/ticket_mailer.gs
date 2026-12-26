/**
 * Google Apps Script — ส่งอีเมลตั๋วยืนยัน Check in No Check out | The Musical
 * วิธีใช้:
 * 1. ไปที่ https://script.google.com -> New project
 * 2. วางโค้ดนี้ลงไป แล้วเปลี่ยน WEBHOOK_SECRET ให้ตรงกับ Cloudflare Worker Secret (GAS_WEBHOOK_SECRET)
 * 3. กด Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. คัดลอก Web app URL ไปใส่ใน Cloudflare Worker Secret ชื่อ GAS_WEBHOOK_URL
 */

const WEBHOOK_SECRET = 'CHANGE_THIS_SECRET';
const EVENT_TITLE = 'Check in No Check out | The Musical — NourNeer 35';
const VENUE_TEXT = 'ห้องประชุมชั้น 4 อาคาร 50 ปี วิศวะรวมใจ คณะวิศวกรรมศาสตร์ มข.';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (WEBHOOK_SECRET && body.secret !== WEBHOOK_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const to = String(body.buyer_email || '').trim();
    if (!to) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Missing buyer_email' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const code = String(body.booking_code || '');
    const buyerName = String(body.buyer_name || '-');
    const showtimeText = String(body.showtime_text || '-');
    const seatsText = Array.isArray(body.seats) ? body.seats.join(', ') : String(body.seats || '-');
    const totalAmount = Number(body.total_amount || 0).toLocaleString('th-TH');
    const qrToken = encodeURIComponent(String(body.ticket_qr_token || code));
    const qrUrl = `https://quickchart.io/qr?text=${qrToken}&size=320&margin=2`;

    const subject = `[ยืนยันบัตรเข้าชม] ${code} — ${EVENT_TITLE}`;
    const htmlBody = `
      <div style="font-family:'Noto Sans Thai',Arial,sans-serif;max-width:560px;margin:0 auto;border:2px solid #C9A24B;border-radius:16px;overflow:hidden;background:#FAF8F4;">
        <div style="background:#6B0F1A;color:#F3DC92;padding:24px;text-align:center;">
          <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;">NourNeer 35 • KKU Engineering</div>
          <h2 style="margin:6px 0 0;color:#FFFFFF;font-size:24px;">Check in No Check out</h2>
          <div style="font-size:13px;margin-top:4px;">ยืนยันการชำระเงินและบัตรเข้าชม (E-Ticket)</div>
        </div>
        <div style="padding:24px;color:#1F1916;">
          <p>สวัสดีคุณ <strong>${escapeHtml(buyerName)}</strong></p>
          <p>ระบบได้รับการยืนยันการชำระเงินเรียบร้อยแล้ว สามารถใช้ QR Code ด้านล่างเพื่อเช็กอินหน้างานได้ทันที</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
            <tr><td style="padding:6px 0;color:#666;">รหัสบัตร</td><td style="padding:6px 0;font-weight:bold;">${escapeHtml(code)}</td></tr>
            <tr><td style="padding:6px 0;color:#666;">รอบการแสดง</td><td style="padding:6px 0;font-weight:bold;">${escapeHtml(showtimeText)}</td></tr>
            <tr><td style="padding:6px 0;color:#666;">ที่นั่ง</td><td style="padding:6px 0;font-weight:bold;">${escapeHtml(seatsText)}</td></tr>
            <tr><td style="padding:6px 0;color:#666;">ยอดชำระ</td><td style="padding:6px 0;font-weight:bold;color:#6B0F1A;">${totalAmount} บาท</td></tr>
          </table>
          <div style="text-align:center;margin:20px 0;">
            <img src="${qrUrl}" alt="Ticket QR" width="220" height="220" style="border:1px solid #C9A24B;border-radius:12px;padding:8px;background:#fff;" />
          </div>
          <p style="font-size:12px;color:#555;text-align:center;">สถานที่: ${escapeHtml(VENUE_TEXT)}</p>
        </div>
      </div>
    `;

    MailApp.sendEmail({
      to,
      subject,
      htmlBody,
    });

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
