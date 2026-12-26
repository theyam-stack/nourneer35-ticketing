# คู่มือเชื่อมต่อ GitHub + Supabase + Cloudflare Worker/Pages + Google Apps Script

## สถาปัตยกรรม
1. **GitHub**: เก็บซอร์สโค้ดหน้าเว็บ (`index.html`, `styles.css`, `app.js`) และโค้ด Worker (`worker/`)
2. **Supabase**: ฐานข้อมูล PostgreSQL (`supabase/schema.sql`) เก็บรอบการแสดง, การตั้งค่า, การจอง, การล็อกที่นั่งแบบกันซ้ำ และสลิป
3. **Cloudflare Worker**: API กลางเชื่อมกับ Supabase ด้วย `SUPABASE_SERVICE_ROLE_KEY` และเรียก Google Apps Script เมื่ออนุมัติสลิป
4. **Google Apps Script**: รับ Webhook จาก Worker แล้วส่งอีเมล E-Ticket พร้อม QR Code ผ่าน Gmail (`MailApp`)
5. **Cloudflare Pages**: โฮสต์หน้าเว็บจริงเชื่อมต่อกับ GitHub Repo

## ขั้นตอนปฏิบัติ
1. **Supabase**: สร้าง Project -> เปิด SQL Editor -> รัน `supabase/schema.sql` -> คัดลอก Project URL และ `service_role` key
2. **Google Apps Script**: สร้างโปรเจกต์ที่ script.google.com -> วาง `gas/ticket_mailer.gs` -> ตั้ง `WEBHOOK_SECRET` -> Deploy เป็น Web app (Execute as: Me, Who has access: Anyone) -> คัดลอก Web app URL
3. **Cloudflare Worker**:
   - แก้ `SUPABASE_URL` ใน `worker/wrangler.toml`
   - รัน:
     ```bash
     cd worker
     wrangler secret put SUPABASE_SERVICE_ROLE_KEY
     wrangler secret put JWT_SECRET
     wrangler secret put FINANCE_PASS
     wrangler secret put STAFF_PASS
     wrangler secret put GAS_WEBHOOK_URL
     wrangler secret put GAS_WEBHOOK_SECRET
     wrangler deploy
     ```
4. **GitHub + Cloudflare Pages**:
   - อัปเดต `const API_BASE = 'https://nn35-ticket-api.<subdomain>.workers.dev';` ใน `app.js`
   - Push ขึ้น GitHub
   - เชื่อม Repo กับ Cloudflare Pages (Build command ว่าง, Output directory `/`)
