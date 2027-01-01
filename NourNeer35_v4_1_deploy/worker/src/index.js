const ZONES = {
  SUITE: { base_price: 199 },
  KING:  { base_price: 179 },
  QUEEN: { base_price: 159 },
};
const CLOSED_MIN = 265;
const CLOSED_MAX = 300;

const DEFAULT_PROMO = {
  enabled: false,
  mode: 'custom_zone',
  badge: 'EARLY BIRD',
  title: 'ลดราคาพิเศษ',
  subtitle: 'ลดรอบแรก รีบจองก่อนหมดเวลา',
  start_at: '',
  end_at: '',
  custom_prices: { SUITE: 169, KING: 149, QUEEN: 139 },
  flat_price: 139,
  discount_amount: 20,
};

const DEFAULT_PROMPTPAY = {
  mode: 'DYNAMIC',
  account_type: 'PHONE',
  account_value: '',
  account_name: 'NourNeer 35 KKU Engineering',
  qr_image_data_url: '',
};

const USERS = {
  'finance@kku.ac.th': { role: 'FINANCE', envKey: 'FINANCE_PASS', fallback: 'NN35FINANCE' },
  'staff1@kku.ac.th':  { role: 'STAFF',   envKey: 'STAFF_PASS',   fallback: 'NN35STAFF' },
  'staff2@kku.ac.th':  { role: 'STAFF',   envKey: 'STAFF_PASS',   fallback: 'NN35STAFF' },
  'staff3@kku.ac.th':  { role: 'STAFF',   envKey: 'STAFF_PASS',   fallback: 'NN35STAFF' },
  'staff4@kku.ac.th':  { role: 'STAFF',   envKey: 'STAFF_PASS',   fallback: 'NN35STAFF' },
};

function resolveOrigin(req, env) {
  const reqOrigin = (req.headers.get('Origin') || '').trim().replace(/\/+$/, '');
  const allowed = String(env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (!allowed.length || allowed.includes('*')) return '*';
  if (reqOrigin && allowed.includes(reqOrigin)) return reqOrigin;
  return allowed[0];
}

function jsonRes(data, status = 200, origin = '*') {
  const isEmptyStatus = status === 204 || status === 205 || status === 304;
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Vary': 'Origin',
  };
  if (!isEmptyStatus) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
  }
  return new Response(isEmptyStatus || data === null ? null : JSON.stringify(data), {
    status,
    headers,
  });
}

function sbHeaders(env) {
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const headers = {
    'apikey': key,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation',
  };
  if (key.startsWith('eyJ')) {
    headers['Authorization'] = `Bearer ${key}`;
  }
  return headers;
}

function getSupabaseBaseUrl(env) {
  let raw = String(env.SUPABASE_URL || '').trim();
  raw = raw.replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (raw && !/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  return raw;
}

async function sbSelect(env, table, query = '') {
  const baseUrl = getSupabaseBaseUrl(env);
  const res = await fetch(`${baseUrl}/rest/v1/${table}?${query}`, {
    headers: sbHeaders(env),
  });
  const text = await res.text();
  let data = [];
  try {
    data = text ? JSON.parse(text) : [];
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    const msg = (data && data.message) || text || `Supabase GET ${table} failed`;
    throw new Error(`${msg} (HTTP ${res.status})`);
  }
  return data;
}

async function sbInsert(env, table, payload) {
  const baseUrl = getSupabaseBaseUrl(env);
  const res = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: sbHeaders(env),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Supabase INSERT ${table} failed`);
    err.code = data.code || '';
    err.status = res.status;
    throw err;
  }
  return data;
}

async function sbPatch(env, table, query, payload) {
  const baseUrl = getSupabaseBaseUrl(env);
  const res = await fetch(`${baseUrl}/rest/v1/${table}?${query}`, {
    method: 'PATCH',
    headers: sbHeaders(env),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Supabase PATCH ${table} failed`);
  return data;
}

async function sbDelete(env, table, query) {
  const baseUrl = getSupabaseBaseUrl(env);
  const res = await fetch(`${baseUrl}/rest/v1/${table}?${query}`, {
    method: 'DELETE',
    headers: sbHeaders(env),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Supabase DELETE ${table} failed`);
  }
}

function getZoneBySeat(seatNo) {
  if (seatNo >= CLOSED_MIN && seatNo <= CLOSED_MAX) return 'CLOSED';
  const r4Suite = seatNo >= 102 && seatNo <= 120;
  const r1to3Center = (seatNo >= 1 && seatNo <= 32 && seatNo >= 7 && seatNo <= 26)
    || (seatNo >= 33 && seatNo <= 63 && seatNo >= 39 && seatNo <= 57)
    || (seatNo >= 64 && seatNo <= 95 && seatNo >= 70 && seatNo <= 89);
  if (r1to3Center || r4Suite) return 'SUITE';
  if (
    (seatNo >= 132 && seatNo <= 155) ||
    (seatNo >= 167 && seatNo <= 187) ||
    (seatNo >= 202 && seatNo <= 221) ||
    (seatNo >= 238 && seatNo <= 256)
  ) return 'KING';
  return 'QUEEN';
}

function computePromo(promo, nowMs) {
  const base = { SUITE: 199, KING: 179, QUEEN: 159 };
  if (!promo || !promo.enabled) return { active: false, prices: base };
  const s = Date.parse(promo.start_at || '');
  const e = Date.parse(promo.end_at || '');
  if (!s || !e || nowMs < s || nowMs >= e) return { active: false, prices: base };
  const prices = {};
  for (const z of ['SUITE', 'KING', 'QUEEN']) {
    let p = base[z];
    if (promo.mode === 'custom_zone') p = Number(promo.custom_prices?.[z] ?? base[z]);
    else if (promo.mode === 'flat_all') p = Number(promo.flat_price ?? base[z]);
    else if (promo.mode === 'discount_amount') p = base[z] - Number(promo.discount_amount ?? 0);
    prices[z] = Math.max(1, Math.min(9999, Math.round(p)));
  }
  return { active: true, prices };
}
async function uploadSlipToBucket(env, objectPath, bytes, contentType) {
  const baseUrl = getSupabaseBaseUrl(env);
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${baseUrl}/storage/v1/object/payment-slips/${encodedPath}`, {
    method: 'POST',
    headers: {
      apikey: String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
      Authorization: `Bearer ${String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim()}`,
      'Content-Type': contentType || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upload slip failed (HTTP ${res.status}): ${errText}`);
  }
}

async function createSlipSignedUrl(env, objectPath, expiresIn = 3600) {
  if (!objectPath) return '';
  const baseUrl = getSupabaseBaseUrl(env);
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const res = await fetch(`${baseUrl}/storage/v1/object/sign/payment-slips/${encodedPath}`, {
    method: 'POST',
    headers: sbHeaders(env),
    body: JSON.stringify({ expiresIn }),
  });
  if (!res.ok) return '';
  const data = await res.json().catch(() => ({}));
  const signedPath = data.signedURL || data.signedUrl || '';
  if (!signedPath) return '';
  return signedPath.startsWith('http') ? signedPath : `${baseUrl}/storage/v1${signedPath}`;
}

function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (id, v) => `${id}${String(v.length).padStart(2, '0')}${v}`;

function buildPromptPayPayload(pp, amount) {
  const clean = String(pp.account_value || '').replace(/\D/g, '');
  let tag = '01', formatted = clean;
  if (pp.account_type === 'PHONE') {
    tag = '01';
    formatted = clean.startsWith('0') ? `0066${clean.slice(1)}` : (clean.startsWith('66') ? `00${clean}` : clean);
  } else if (pp.account_type === 'NATID') tag = '02';
  else tag = '03';
  const merchant = tlv('00', 'A000000677010111') + tlv(tag, formatted);
  let payload = tlv('00', '01') + tlv('01', amount > 0 ? '12' : '11') + tlv('29', merchant) + tlv('53', '764');
  if (amount > 0) payload += tlv('54', Number(amount).toFixed(2));
  payload += tlv('58', 'TH') + '6304';
  return payload + crc16(payload);
}

async function getConfig(env, key, fallback) {
  const rows = await sbSelect(env, 'site_config', `key=eq.${encodeURIComponent(key)}&select=value_json`);
  if (!rows.length) return structuredClone(fallback);
  return { ...structuredClone(fallback), ...(rows[0].value_json || {}) };
}

async function setConfig(env, key, value) {
  const baseUrl = getSupabaseBaseUrl(env);
  const res = await fetch(`${baseUrl}/rest/v1/site_config?on_conflict=key`, {
    method: 'POST',
    headers: { ...sbHeaders(env), 'Prefer': 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify([{ key, value_json: value, updated_at: new Date().toISOString() }]),
  });
  if (!res.ok) throw new Error('Failed to upsert site_config');
}

async function sendTicketEmailViaGas(env, booking, showtime) {
  if (!env.GAS_WEBHOOK_URL || !booking.buyer_email) return { sent: false, reason: 'no_gas_url' };
  const res = await fetch(env.GAS_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: env.GAS_WEBHOOK_SECRET || '',
      booking_code: booking.booking_code,
      buyer_name: booking.buyer_name || booking.block_label || '-',
      buyer_email: booking.buyer_email,
      faculty: booking.faculty || '-',
      showtime_text: showtime ? `${showtime.date_label} • ${showtime.round_label} (${showtime.time_label})` : booking.showtime_id,
      seats: booking.seats || [],
      total_amount: booking.total_amount || 0,
      ticket_qr_token: booking.ticket_qr_token || booking.booking_code,
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { sent: res.ok && data.ok !== false, response: data };
}

async function signToken(payloadObj, secret) {
  const enc = new TextEncoder();
  const data = btoa(JSON.stringify(payloadObj));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret || 'dev-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  const sigHex = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${data}.${sigHex}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [data, sigHex] = token.split('.');
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret || 'dev-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sigBytes = new Uint8Array((sigHex.match(/.{1,2}/g) || []).map((h) => parseInt(h, 16)));
  const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(data));
  if (!ok) return null;
  const payload = JSON.parse(atob(data));
  if (payload.exp && Date.now() > payload.exp) return null;
  return payload;
}

async function requireAuth(req, env, roles = null) {
  const auth = req.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const user = await verifyToken(token, env.JWT_SECRET);
  if (!user) return null;
  if (roles && !roles.includes(user.role)) return null;
  return user;
}

export default {
  async fetch(req, env) {
    const origin = resolveOrigin(req, env);
    if (req.method === 'OPTIONS') return jsonRes(null, 204, origin);
    const url = new URL(req.url);
    const path = url.pathname;

    try {
      if (req.method === 'GET' && path === '/api/config') {
        const promo = await getConfig(env, 'promo', DEFAULT_PROMO);
        const pp = await getConfig(env, 'promptpay', DEFAULT_PROMPTPAY);
        const showtimes = await sbSelect(env, 'showtimes', 'select=id,date_label,round_label,time_label&order=sort_order.asc');
        return jsonRes({
          server_now_ms: Date.now(),
          promo,
          showtimes,
          promptpay: { mode: pp.mode, account_name: pp.account_name, account_display: pp.account_value },
        }, 200, origin);
      }

      if (req.method === 'GET' && path === '/api/seats') {
        const showtimeId = url.searchParams.get('showtime_id') || 'SHOW1';
        const seatRows = await sbSelect(env, 'booking_seats', `showtime_id=eq.${encodeURIComponent(showtimeId)}&select=seat_no,booking_id`);
        const bookingIds = [...new Set(seatRows.map((r) => r.booking_id))];
        const seats = {};
        if (bookingIds.length) {
          const bRows = await sbSelect(env, 'bookings', `id=in.(${bookingIds.join(',')})&select=id,status,block_type,booking_code,expires_at`);
          const bMap = new Map(bRows.map((b) => [b.id, b]));
          const now = Date.now();
          for (const sr of seatRows) {
            const b = bMap.get(sr.booking_id);
            if (!b) continue;
            if (['REJECTED', 'CANCELLED', 'RELEASED'].includes(b.status)) continue;
            if (b.status === 'PENDING_PAYMENT' && Date.parse(b.expires_at || 0) < now) continue;
            seats[sr.seat_no] = { status: b.status, block_type: b.block_type, booking_code: b.booking_code };
          }
        }
        return jsonRes({ seats }, 200, origin);
      }

      if (req.method === 'POST' && path === '/api/bookings') {
        const body = await req.json();
        const showtimeId = String(body.showtime_id || 'SHOW1');
        const seats = [...new Set((body.seats || []).map(Number).filter((n) => n >= 1 && n < CLOSED_MIN))];
        if (!seats.length || seats.length > 10) return jsonRes({ error: 'เลือกที่นั่งได้ 1–10 ที่นั่ง' }, 400, origin);
        if (!body.buyer_name || !body.buyer_phone || !body.buyer_email || !body.faculty) {
          return jsonRes({ error: 'กรุณากรอกข้อมูลให้ครบทุกช่อง' }, 400, origin);
        }

        const expired = await sbSelect(env, 'bookings', `status=eq.PENDING_PAYMENT&expires_at=lt.${encodeURIComponent(new Date().toISOString())}&select=id`);
        for (const ex of expired) {
          await sbDelete(env, 'booking_seats', `booking_id=eq.${ex.id}`);
        }

        const promo = await getConfig(env, 'promo', DEFAULT_PROMO);
        const pInfo = computePromo(promo, Date.now());
        let baseTotal = 0, totalAmount = 0;
        const seatPrices = seats.map((s) => {
          const z = getZoneBySeat(s);
          const bp = ZONES[z].base_price;
          const p = pInfo.active ? pInfo.prices[z] : bp;
          baseTotal += bp;
          totalAmount += p;
          return { seat_no: s, zone_code: z, price: p };
        });

        const code = 'NN35-' + crypto.randomUUID().slice(0, 6).toUpperCase();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const qrToken = `${code}.${Date.now().toString(36)}`;

        const [created] = await sbInsert(env, 'bookings', [{
          booking_code: code,
          showtime_id: showtimeId,
          buyer_name: body.buyer_name.trim(),
          buyer_phone: body.buyer_phone.trim(),
          buyer_email: body.buyer_email.trim(),
          faculty: body.faculty.trim(),
          status: 'PENDING_PAYMENT',
          base_total: baseTotal,
          discount_total: baseTotal - totalAmount,
          total_amount: totalAmount,
          promo_snapshot_json: pInfo.active ? { badge: promo.badge, mode: promo.mode, prices: pInfo.prices } : null,
          expires_at: expiresAt,
          ticket_qr_token: qrToken,
        }]);

        try {
          await sbInsert(env, 'booking_seats', seatPrices.map((sp) => ({
            booking_id: created.id,
            showtime_id: showtimeId,
            seat_no: sp.seat_no,
            zone_code: sp.zone_code,
            price: sp.price,
          })));
        } catch (err) {
          await sbDelete(env, 'bookings', `id=eq.${created.id}`);
          return jsonRes({ error: 'ที่นั่งบางตำแหน่งถูกจองไปแล้ว กรุณาเลือกใหม่' }, 409, origin);
        }

        const pp = await getConfig(env, 'promptpay', DEFAULT_PROMPTPAY);
        return jsonRes({
          booking: { ...created, seats, promo_snapshot: created.promo_snapshot_json },
          promptpay: {
            mode: pp.mode,
            account_name: pp.account_name,
            account_display: pp.account_value,
            payload: pp.mode === 'DYNAMIC' ? buildPromptPayPayload(pp, totalAmount) : '',
            qr_image_url: pp.mode === 'STATIC_IMAGE' ? pp.qr_image_data_url : '',
          },
        }, 201, origin);
      }

      const slipMatch = path.match(/^\/api\/bookings\/([^/]+)\/slip$/);
      if (req.method === 'POST' && slipMatch) {
        try {
          const code = decodeURIComponent(slipMatch[1]).toUpperCase();
          if (!env.SUPABASE_SERVICE_ROLE_KEY) {
            return jsonRes({ error: 'ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Worker' }, 500, origin);
          }
          const ct = req.headers.get('Content-Type') || '';
          let slipHash = '';
          let amountDetected = 0;
          let slipPath = '';
          let slipDataUrl = null;

          if (ct.includes('multipart/form-data')) {
            const form = await req.formData();
            const file = form.get('file');
            slipHash = String(form.get('slip_hash') || '').trim();
            amountDetected = Number(form.get('amount_detected') || 0);
            if (!file || typeof file.arrayBuffer !== 'function') {
              return jsonRes({ error: 'ไม่พบไฟล์รูปสลิป' }, 400, origin);
            }
            if (file.size > 4 * 1024 * 1024) {
              return jsonRes({ error: 'ไฟล์สลิปต้องไม่เกิน 4 MB' }, 400, origin);
            }
            const ext = (file.name && file.name.includes('.') ? file.name.split('.').pop() : 'jpg')
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '') || 'jpg';
            slipPath = `${code}/${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${ext}`;
            const bytes = await file.arrayBuffer();
            await uploadSlipToBucket(env, slipPath, bytes, file.type || 'image/jpeg');
          } else {
            const body = await req.json();
            slipHash = String(body.slip_hash || '').trim();
            amountDetected = Number(body.amount_detected || 0);
            slipDataUrl = body.slip_data_url || null;
          }

          if (slipHash) {
            const dup = await sbSelect(
              env,
              'bookings',
              `slip_hash=eq.${encodeURIComponent(slipHash)}&booking_code=neq.${encodeURIComponent(code)}&select=booking_code`
            );
            if (dup.length) {
              return jsonRes({ error: `สลิปนี้ถูกใช้กับรายการ ${dup[0].booking_code} แล้ว` }, 409, origin);
            }
          }

          const patchPayload = {
            status: 'PENDING_REVIEW',
            slip_hash: slipHash,
            amount_detected: amountDetected,
          };
          if (slipPath) {
            patchPayload.slip_path = slipPath;
            patchPayload.slip_data_url = null;
          } else if (slipDataUrl) {
            patchPayload.slip_data_url = slipDataUrl;
          }

          await sbPatch(env, 'bookings', `booking_code=eq.${encodeURIComponent(code)}`, patchPayload);
          return jsonRes({ ok: true, slip_path: slipPath || null }, 200, origin);
        } catch (err) {
          return jsonRes({ error: err?.message || 'อัปโหลดสลิปไม่สำเร็จ' }, 500, origin);
        }
      }

      const statusMatch = path.match(/^\/api\/bookings\/([^/]+)\/status$/);
      if (req.method === 'GET' && statusMatch) {
        const code = decodeURIComponent(statusMatch[1]).toUpperCase();
        const rows = await sbSelect(env, 'bookings', `booking_code=eq.${encodeURIComponent(code)}&limit=1`);
        if (!rows.length) return jsonRes({ error: 'ไม่พบรหัสการจองนี้' }, 404, origin);
        const b = rows[0];
        const sRows = await sbSelect(env, 'booking_seats', `booking_id=eq.${b.id}&select=seat_no&order=seat_no.asc`);
        b.seats = sRows.map((x) => x.seat_no);
        const pp = await getConfig(env, 'promptpay', DEFAULT_PROMPTPAY);
        return jsonRes({
          booking: b,
          promptpay: {
            mode: pp.mode,
            account_name: pp.account_name,
            account_display: pp.account_value,
            payload: pp.mode === 'DYNAMIC' ? buildPromptPayPayload(pp, b.total_amount) : '',
            qr_image_url: pp.mode === 'STATIC_IMAGE' ? pp.qr_image_data_url : '',
          },
        }, 200, origin);
      }

      if (req.method === 'POST' && path === '/api/admin/login') {
        const { email, password } = await req.json();
        const em = String(email || '').trim().toLowerCase();
        const u = USERS[em];
        const expected = u ? (env[u.envKey] || u.fallback) : '';
        if (!u || password !== expected) return jsonRes({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' }, 401, origin);
        const token = await signToken({ email: em, role: u.role, exp: Date.now() + 12 * 3600 * 1000 }, env.JWT_SECRET);
        return jsonRes({ token, user: { email: em, role: u.role } }, 200, origin);
      }

      if (req.method === 'PUT' && path === '/api/admin/promo') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const body = await req.json();
        await setConfig(env, 'promo', body);
        return jsonRes({ promo: body }, 200, origin);
      }

      if (req.method === 'POST' && path === '/api/admin/promo/disable') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const p = await getConfig(env, 'promo', DEFAULT_PROMO);
        p.enabled = false;
        await setConfig(env, 'promo', p);
        return jsonRes({ promo: p }, 200, origin);
      }

      if (req.method === 'PUT' && path === '/api/admin/showtimes') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const { showtimes } = await req.json();
        for (let i = 0; i < (showtimes || []).length; i++) {
          const s = showtimes[i];
          await sbPatch(env, 'showtimes', `id=eq.${encodeURIComponent(s.id)}`, {
            date_label: s.date_label, round_label: s.round_label, time_label: s.time_label, sort_order: i + 1,
          });
        }
        return jsonRes({ showtimes }, 200, origin);
      }

      if (req.method === 'PUT' && path === '/api/admin/promptpay') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const body = await req.json();
        await setConfig(env, 'promptpay', body);
        return jsonRes({ promptpay: body }, 200, origin);
      }
      // วางไว้บนสุดของโซน /api/admin/orders/ เพื่อเช็กว่าเข้า Worker ตัวนี้จริงไหม
      if (path.startsWith('/api/admin/orders/') && req.method === 'POST' && path.endsWith('/delete')) {
        console.log('HIT DELETE ROUTE', path);
      }
      if (req.method === 'GET' && path === '/api/admin/orders') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const status = url.searchParams.get('status') || 'ALL';
        const q = status === 'ALL' ? 'order=created_at.desc' : `status=eq.${encodeURIComponent(status)}&order=created_at.desc`;
        const rows = await sbSelect(env, 'bookings', q);
        for (const b of rows) {
          const sRows = await sbSelect(env, 'booking_seats', `booking_id=eq.${b.id}&select=seat_no&order=seat_no.asc`);
          b.seats = sRows.map((x) => x.seat_no);
          b.slip_url = b.slip_path ? await createSlipSignedUrl(env, b.slip_path, 3600) : (b.slip_data_url || '');
        }
        return jsonRes({ orders: rows }, 200, origin);
      }

      const decideMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/(approve|reject)$/);
      if (req.method === 'POST' && decideMatch) {
        try {
          const user = await requireAuth(req, env, ['FINANCE']);
          if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);

          const [, id, action] = decideMatch;
          const nextStatus = action === 'approve' ? 'PAID' : 'REJECTED';
          await sbPatch(env, 'bookings', `id=eq.${encodeURIComponent(id)}`, { status: nextStatus });

          if (action === 'reject') {
            await sbDelete(env, 'booking_seats', `booking_id=eq.${encodeURIComponent(id)}`).catch(() => {});
          } else {
            const rows = await sbSelect(env, 'bookings', `id=eq.${encodeURIComponent(id)}&limit=1`);
            if (rows.length) {
              const b = rows[0];
              const sRows = await sbSelect(env, 'booking_seats', `booking_id=eq.${encodeURIComponent(b.id)}&select=seat_no&order=seat_no.asc`);
              b.seats = sRows.map((x) => x.seat_no);
              const stRows = await sbSelect(env, 'showtimes', `id=eq.${encodeURIComponent(b.showtime_id)}&limit=1`);
              const mailRes = await sendTicketEmailViaGas(env, b, stRows[0]);
              if (mailRes?.sent) {
                await sbPatch(env, 'bookings', `id=eq.${encodeURIComponent(id)}`, { email_sent_at: new Date().toISOString() });
              }
            }
          }
          return jsonRes({ ok: true, status: nextStatus }, 200, origin);
        } catch (err) {
          return jsonRes({ error: err?.message || 'อัปเดตสถานะรายการไม่สำเร็จ' }, 500, origin);
        }
      }

      const cleanPath = path.replace(/\/+$/, '');
      const delOrderMatch =
        cleanPath.match(/^\/api\/admin\/orders\/([^/]+)\/delete$/i) ||
        cleanPath.match(/^\/api\/admin\/orders\/([^/]+)$/i);
      if (delOrderMatch && (req.method === 'DELETE' || (req.method === 'POST' && path.endsWith('/delete')))) {
        try {
          const user = await requireAuth(req, env, ['FINANCE']);
          if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);

          const rawKey = decodeURIComponent(delOrderMatch[1] || '').trim();
          if (!rawKey) return jsonRes({ error: 'ไม่พบรหัสรายการ' }, 400, origin);

          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawKey);
          const filter = isUuid
            ? `id=eq.${encodeURIComponent(rawKey)}`
            : `booking_code=eq.${encodeURIComponent(rawKey.toUpperCase())}`;

          const rows = await sbSelect(env, 'bookings', `${filter}&select=id,booking_code,status,slip_path&limit=1`);
          if (!rows.length) return jsonRes({ error: 'ไม่พบรายการจอง' }, 404, origin);

          const order = rows[0];
          if (order.status === 'PAID') {
            return jsonRes({ error: 'ไม่สามารถลบรายการที่ชำระเงินสำเร็จ (PAID) ได้' }, 400, origin);
          }

          if (order.slip_path && env.SUPABASE_SERVICE_ROLE_KEY) {
            const baseUrl = getSupabaseBaseUrl(env);
            const encodedPath = String(order.slip_path)
              .split('/')
              .filter(Boolean)
              .map(encodeURIComponent)
              .join('/');
            if (baseUrl && encodedPath) {
              await fetch(`${baseUrl}/storage/v1/object/payment-slips/${encodedPath}`, {
                method: 'DELETE',
                headers: {
                  apikey: String(env.SUPABASE_SERVICE_ROLE_KEY).trim(),
                  Authorization: `Bearer ${String(env.SUPABASE_SERVICE_ROLE_KEY).trim()}`,
                },
              }).catch(() => {});
            }
          }

          await sbDelete(env, 'booking_seats', `booking_id=eq.${encodeURIComponent(order.id)}`).catch(() => {});
          await sbDelete(env, 'bookings', `id=eq.${encodeURIComponent(order.id)}`);

          return jsonRes({ ok: true, deleted_id: order.id, booking_code: order.booking_code }, 200, origin);
        } catch (err) {
          return jsonRes({ error: err?.message || 'ลบรายการไม่สำเร็จ' }, 500, origin);
        }
      }
      
      if (req.method === 'GET' && path === '/api/admin/blocks') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const sid = url.searchParams.get('showtime_id') || 'SHOW1';
        const rows = await sbSelect(env, 'bookings', `showtime_id=eq.${encodeURIComponent(sid)}&block_type=not.is.null&status=eq.PAID`);
        for (const b of rows) {
          const sRows = await sbSelect(env, 'booking_seats', `booking_id=eq.${b.id}&select=seat_no&order=seat_no.asc`);
          b.seats = sRows.map((x) => x.seat_no);
        }
        return jsonRes({ blocks: rows }, 200, origin);
      }

      if (req.method === 'POST' && path === '/api/admin/blocks') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const { showtime_id, seats, block_type, label } = await req.json();
        const code = `NN35-${block_type[0]}${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
        const promo = await getConfig(env, 'promo', DEFAULT_PROMO);
        const pInfo = computePromo(promo, Date.now());
        const total = block_type === 'VIP' ? 0 : (seats || []).reduce((a, s) => a + (pInfo.active ? pInfo.prices[getZoneBySeat(s)] : ZONES[getZoneBySeat(s)].base_price), 0);
        const [created] = await sbInsert(env, 'bookings', [{
          booking_code: code, showtime_id, buyer_name: label || block_type,
          block_type, block_label: label || block_type, status: 'PAID',
          total_amount: total, ticket_qr_token: code,
        }]);
        if ((seats || []).length) {
          await sbInsert(env, 'booking_seats', seats.map((s) => ({
            booking_id: created.id, showtime_id, seat_no: s, zone_code: getZoneBySeat(s), price: 0,
          })));
        }
        return jsonRes({ ok: true, booking_code: code }, 201, origin);
      }

      if (req.method === 'POST' && path === '/api/admin/blocks/release') {
        const user = await requireAuth(req, env, ['FINANCE']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const { booking_id } = await req.json();
        await sbPatch(env, 'bookings', `id=eq.${encodeURIComponent(booking_id)}`, { status: 'RELEASED' });
        await sbDelete(env, 'booking_seats', `booking_id=eq.${encodeURIComponent(booking_id)}`);
        return jsonRes({ ok: true }, 200, origin);
      }

      if (req.method === 'GET' && path === '/api/staff/stats') {
        const user = await requireAuth(req, env, ['FINANCE', 'STAFF']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const sid = url.searchParams.get('showtime_id') || 'SHOW1';
        const rows = await sbSelect(env, 'bookings', `showtime_id=eq.${encodeURIComponent(sid)}&status=eq.PAID&select=checked_in_at`);
        const total = rows.length;
        const ci = rows.filter((r) => r.checked_in_at).length;
        return jsonRes({ total_paid: total, checked_in: ci, remaining: Math.max(0, total - ci) }, 200, origin);
      }

      if (req.method === 'POST' && path === '/api/staff/checkin') {
        const user = await requireAuth(req, env, ['FINANCE', 'STAFF']);
        if (!user) return jsonRes({ error: 'Unauthorized' }, 401, origin);
        const { qr_token, booking_code } = await req.json();
        const code = (booking_code || String(qr_token || '').split('.')[0] || '').trim().toUpperCase();
        const rows = await sbSelect(env, 'bookings', `booking_code=eq.${encodeURIComponent(code)}&limit=1`);
        if (!rows.length) return jsonRes({ ok: false, message: `ไม่พบรหัส ${code}` }, 200, origin);
        const b = rows[0];
        if (b.status !== 'PAID') return jsonRes({ ok: false, message: `สถานะยังไม่ชำระเงิน (${b.status})` }, 200, origin);
        if (b.checked_in_at) return jsonRes({ ok: false, status: 'ALREADY_USED', message: `ตั๋วถูกสแกนแล้วโดย ${b.checked_in_by}` }, 200, origin);
        await sbPatch(env, 'bookings', `id=eq.${b.id}`, { checked_in_at: new Date().toISOString(), checked_in_by: user.email });
        return jsonRes({ ok: true, message: `${b.buyer_name || b.booking_code} • เช็กอินสำเร็จ` }, 200, origin);
      }

      return jsonRes({ error: 'Not Found' }, 404, origin);
    } catch (err) {
      return jsonRes({ error: err.message || 'Server error' }, 500, origin);
    } catch (err) {
      return jsonRes({ error: 'Not Found', hit: 'tail-fallback', method: req.method, path }, 404, origin);
    }
  },
};
