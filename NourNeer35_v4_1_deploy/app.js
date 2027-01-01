// Check in No Check out | The Musical — NourNeer 35
// app.js — ระบบจองตั๋ว, โปรโมชั่น & นับถอยหลังซิงก์เซิร์ฟเวอร์, แดชบอร์ดแอดมินและสแกนตั๋ว
// =============================================================================

// เมื่อ Deploy Cloudflare Worker แล้ว ให้นำ URL มาใส่ตรงนี้ เช่น:
// const API_BASE = 'https://nn35-ticket-api.yourname.workers.dev';
// หากเว้นว่างไว้ ('') ระบบจะทำงานในโหมด Sandbox (localStorage) เพื่อทดสอบได้ทันที
const API_BASE = 'https://nn35-ticket-api.my-co.workers.dev';
const IS_SANDBOX = !API_BASE;

// ผัง 9 แถว 300 ที่นั่ง (ปิด Row 9 = 36 ที่นั่ง; เปิดขายจริง 264 ที่นั่ง/รอบ)
const ZONES = {
  SUITE: { code: 'SUITE', name: 'Zone Suite', desc: 'ตำแหน่งที่ดีที่สุด ใกล้ชิดเวทีเต็มอรรถรส', base_price: 199, seat_count: 78, rows: 'R1–R4', badge: 'BEST VIEW' },
  KING:  { code: 'KING',  name: 'Zone King',  desc: 'กึ่งกลางโรงละคร มุมมองสมดุลเยี่ยม', base_price: 179, seat_count: 84, rows: 'R5–R8', badge: 'BALANCED' },
  QUEEN: { code: 'QUEEN', name: 'Zone Queen', desc: 'โซนมาตรฐานคุ้มค่า เห็นครบทั้งเวที', base_price: 159, seat_count: 102, rows: 'R1–R8', badge: 'VALUE' },
};

const RTL_SEAT_NUMBERS = true;

const ROW_SPECS = [
  { row: 'R1', start: 1,   count: 32, zone: 'SUITE',  closed: false, blocks: [6, 'SIDE', 20, 'SIDE', 6],  gapAfter: false },
  { row: 'R2', start: 33,  count: 31, zone: 'SUITE',  closed: false, blocks: [6, 'SIDE', 19, 'SIDE', 6],  gapAfter: false },
  { row: 'R3', start: 64,  count: 32, zone: 'SUITE',  closed: false, blocks: [6, 'SIDE', 20, 'SIDE', 6],  gapAfter: false },
  { row: 'R4', start: 96,  count: 31, zone: 'KING',   closed: false, blocks: [6, 'SIDE', 19, 'SIDE', 6],  gapAfter: true  },
  { row: 'R5', start: 127, count: 34, zone: 'KING',   closed: false, blocks: [7, 'SIDE', 20, 'SIDE', 7],  gapAfter: false },
  { row: 'R6', start: 161, count: 33, zone: 'QUEEN',  closed: false, blocks: [7, 'SIDE', 19, 'SIDE', 7],  gapAfter: false },
  { row: 'R7', start: 194, count: 36, zone: 'QUEEN',  closed: false, blocks: [8, 'SIDE', 20, 'SIDE', 8],  gapAfter: false },
  { row: 'R8', start: 230, count: 35, zone: 'QUEEN',  closed: false, blocks: [8, 'SIDE', 19, 'SIDE', 8],  gapAfter: false },
  { row: 'R9', start: 265, count: 36, zone: 'CLOSED', closed: true,  blocks: [8, 'SIDE', 20, 'SIDE', 8],  gapAfter: false },
];

const CLOSED_SEAT_MIN = 265;
const CLOSED_SEAT_MAX = 300;

const DEFAULT_SHOWTIMES = [
  { id: 'SHOW1', date_label: 'ศุกร์ที่ 19 กุมภาพันธ์ 2570',  round_label: 'รอบที่ 1', time_label: '13:30 – 15:30 น.' },
  { id: 'SHOW2', date_label: 'ศุกร์ที่ 19 กุมภาพันธ์ 2570',  round_label: 'รอบที่ 2', time_label: '18:00 – 20:00 น.' },
  { id: 'SHOW3', date_label: 'เสาร์ที่ 20 กุมภาพันธ์ 2570',  round_label: 'รอบที่ 3', time_label: '13:30 – 15:30 น.' },
  { id: 'SHOW4', date_label: 'เสาร์ที่ 20 กุมภาพันธ์ 2570',  round_label: 'รอบที่ 4', time_label: '18:00 – 20:00 น.' },
  { id: 'SHOW5', date_label: 'อาทิตย์ที่ 21 กุมภาพันธ์ 2570', round_label: 'รอบที่ 5', time_label: '13:30 – 15:30 น.' },
  { id: 'SHOW6', date_label: 'อาทิตย์ที่ 21 กุมภาพันธ์ 2570', round_label: 'รอบที่ 6', time_label: '18:00 – 20:00 น.' },
];

const DEFAULT_PROMO = {
  enabled: false,
  mode: 'custom_zone',
  badge: 'EARLY BIRD',
  title: 'ลดราคาพิเศษช่วงเปิดจอง',
  subtitle: 'ลดราคารอบแรก รีบจองก่อนหมดเวลา',
  start_at: '',
  end_at: '',
  custom_prices: { SUITE: 169, KING: 149, QUEEN: 129 },
  flat_price: 129,
  discount_amount: 30,
};

const DEFAULT_PROMPTPAY = {
  mode: 'DYNAMIC',
  account_type: 'PHONE',
  account_value: '0812345678',
  account_name: 'NourNeer 35 KKU Engineering (Sandbox)',
  qr_image_data_url: '',
};

const SANDBOX_USERS = {
  'finance@kku.ac.th': { role: 'FINANCE', pass: 'NN35FINANCE', hint: 'คำใบ้ฝ่ายการเงิน: ตัวพิมพ์ใหญ่ NN35 ตามด้วยชื่อฝ่ายภาษาอังกฤษ' },
  'staff1@kku.ac.th':  { role: 'STAFF',   pass: 'NN35STAFF',   hint: 'คำใบ้สตาฟ: ตัวพิมพ์ใหญ่ NN35 ตามด้วยคำว่า STAFF' },
  'staff2@kku.ac.th':  { role: 'STAFF',   pass: 'NN35STAFF',   hint: 'คำใบ้สตาฟ: ตัวพิมพ์ใหญ่ NN35 ตามด้วยคำว่า STAFF' },
  'staff3@kku.ac.th':  { role: 'STAFF',   pass: 'NN35STAFF',   hint: 'คำใบ้สตาฟ: ตัวพิมพ์ใหญ่ NN35 ตามด้วยคำว่า STAFF' },
  'staff4@kku.ac.th':  { role: 'STAFF',   pass: 'NN35STAFF',   hint: 'คำใบ้สตาฟ: ตัวพิมพ์ใหญ่ NN35 ตามด้วยคำว่า STAFF' },
};

const state = {
  serverClockOffsetMs: 0,
  lastServerSyncOk: false,
  showtimes: structuredClone(DEFAULT_SHOWTIMES),
  promo: structuredClone(DEFAULT_PROMO),
  promptpay: structuredClone(DEFAULT_PROMPTPAY),
  selectedShowtimeId: 'SHOW1',
  selectedSeats: [],
  blockSelectedSeats: [],
  seatMapData: {},
  zoom: 1,
  activeBooking: null,
  holdTimerId: null,
  countdownTimerId: null,
  lastPromoPhase: 'OFF',
  adminToken: sessionStorage.getItem('nn35_admin_token') || '',
  adminUser: JSON.parse(sessionStorage.getItem('nn35_admin_user') || 'null'),
  adminOrders: [],
  adminBlocks: [],
  scanStream: null,
  scanRaf: null,
  scanPaused: false,
  scanFacing: 'environment',
};

// ===== Helpers =====
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const serverNowMs = () => Date.now() + state.serverClockOffsetMs;
const fmtBaht = (n) => `${Number(n || 0).toLocaleString('th-TH')} บาท`;
const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

function bangkokInputToIso(val) {
  if (!val) return '';
  const s = val.length === 16 ? `${val}:00` : val;
  const d = new Date(`${s}+07:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

function isoToBangkokInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const bkk = new Date(d.getTime() + 7 * 3600 * 1000);
  return bkk.toISOString().slice(0, 16);
}

function fmtBangkokShort(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' น.';
}

function getSeatZoneByNumber(seatNo) {
  for (const r of ROW_SPECS) {
    if (seatNo < r.start || seatNo >= r.start + r.count) continue;
    if (r.closed || r.row === 'R9') return 'CLOSED';
    const seatNums = Array.from({ length: r.count }, (_, i) => r.start + i);
    if (RTL_SEAT_NUMBERS) seatNums.reverse();
    const pos = seatNums.indexOf(seatNo);
    let cursor = 0;
    let blockIdx = 0;
    for (const seg of r.blocks) {
      if (seg === 'SIDE' || seg === 'CENTER') continue;
      const blockType = (blockIdx === 1) ? 'CENTER' : 'SIDE';
      blockIdx++;
      if (pos >= cursor && pos < cursor + seg) {
        return getSeatZoneForRender(r, blockType, seatNo);
      }
      cursor += seg;
    }
    return r.zone;
  }
  return 'CLOSED';
}

function seatZone(seatNo) {
  return getSeatZoneByNumber(seatNo);
}

function showtimeById(id) {
  return state.showtimes.find((s) => s.id === id) || state.showtimes[0];
}

function showtimeText(id) {
  const s = showtimeById(id);
  return s ? `${s.date_label} • ${s.round_label} (${s.time_label})` : id;
}

// ===== SVG โลโก้มาตรฐาน (ตัว N พิมพ์ใหญ่ชัดเจน ไม่ตัดตัว t และ THE MUSICAL กึ่งกลาง) =====
function buildLogoSvg(uid) {
  return `
  <svg class="logo-svg w-full h-auto" viewBox="0 0 1160 460" overflow="visible" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Check in No Check out | The Musical">
    <defs>
      <linearGradient id="nnChampagne_${uid}" gradientUnits="userSpaceOnUse" x1="120" y1="160" x2="1040" y2="290">
        <stop offset="0%" stop-color="#6B0F1A"/>
        <stop offset="42%" stop-color="#8B1E28"/>
        <stop offset="50%" stop-color="#F3DC92">
          <animate attributeName="offset" values="0.1;0.9;0.1" dur="6.2s" repeatCount="indefinite"/>
        </stop>
        <stop offset="60%" stop-color="#7A1320"/>
        <stop offset="100%" stop-color="#4A0A10"/>
      </linearGradient>
    </defs>
    <g data-logo-top="${uid}">
      <text x="150" y="210" font-family="Oswald, sans-serif" font-weight="700" font-size="168" fill="#FFFFFF" letter-spacing="4">CHECK</text>
      <g transform="translate(652, 68)">
        <rect x="20" y="0" width="22" height="96" rx="11" fill="#FFFFFF"/>
        <rect x="40" y="12" width="20" height="12" rx="3" fill="#FFFFFF"/>
        <rect x="40" y="34" width="14" height="12" rx="3" fill="#FFFFFF"/>
        <rect x="40" y="56" width="24" height="12" rx="3" fill="#FFFFFF"/>
        <circle cx="31" cy="116" r="34" fill="#FFFFFF"/>
      </g>
      <text x="748" y="210" font-family="Oswald, sans-serif" font-weight="700" font-size="168" fill="#FFFFFF">N</text>
    </g>
    <text x="560" y="302" text-anchor="middle" font-size="112" stroke="#FFFFFF" stroke-width="14" stroke-linejoin="round" paint-order="stroke fill" fill="url(#nnChampagne_${uid})">
      <tspan font-family="'Playfair Display', serif" font-weight="700" font-style="italic" font-size="146">N</tspan><tspan dx="-12" font-family="'Great Vibes', cursive" font-size="122">o Check out</tspan>
    </text>
    <g data-logo-sub="${uid}" transform="translate(300, 396)">
      <text x="0" y="0" font-family="Montserrat, sans-serif" font-weight="600" font-size="52" fill="#FFFFFF" letter-spacing="10">THE MUS</text>
      <g transform="translate(328, -38)">
        <circle cx="10" cy="8" r="10" fill="#FFFFFF"/>
        <path d="M5 14h10l6 24H-1z" fill="#FFFFFF"/>
      </g>
      <text x="366" y="0" font-family="Montserrat, sans-serif" font-weight="600" font-size="52" fill="#FFFFFF" letter-spacing="10">CAL</text>
    </g>
  </svg>`;
}

function mountSvgLogos() {
  document.querySelectorAll('[data-logo-svg-slot]').forEach((el) => {
    el.innerHTML = buildLogoSvg(el.dataset.logoSvgSlot);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(alignLogoSubtitles);
  } else {
    setTimeout(alignLogoSubtitles, 500);
  }
}

function alignLogoSubtitles() {
  document.querySelectorAll('[data-logo-top]').forEach((topEl) => {
    const uid = topEl.dataset.logoTop;
    const subEl = document.querySelector(`[data-logo-sub="${uid}"]`);
    if (!subEl) return;
    try {
      const tBox = topEl.getBBox();
      const sBox = subEl.getBBox();
      const targetX = tBox.x + tBox.width / 2 - (sBox.x + sBox.width / 2);
      subEl.setAttribute('transform', `translate(${Math.round(targetX)}, 396)`);
    } catch (_) {}
  });
}

// ===== ฉากเปิดผ้าม่าน (~5 วินาที) =====
function initCurtainIntro() {
  const overlay = $('curtainIntroOverlay');
  if (!overlay) return;
  if (window.location.hash === '#admin-nourneer35') {
    overlay.classList.add('is-done');
    overlay.style.display = 'none';
    openAdminLoginModal();
    return;
  }
  const bar = $('curtainProgress');
  requestAnimationFrame(() => {
    if (bar) bar.style.width = '100%';
  });
  let closed = false;
  const openCurtain = () => {
    if (closed) return;
    closed = true;
    overlay.classList.add('is-open');
    setTimeout(() => {
      overlay.classList.add('is-done');
      overlay.style.display = 'none';
    }, 900);
  };
  $('skipCurtainBtn')?.addEventListener('click', openCurtain);
  setTimeout(openCurtain, 1800);
  setTimeout(() => {
    overlay.classList.add('is-done');
    overlay.style.display = 'none';
  }, 3200);
}

// ===== คำนวณราคาโปรโมชัน =====
function computePromoStatus(promo, nowMs) {
  const base = { SUITE: ZONES.SUITE.base_price, KING: ZONES.KING.base_price, QUEEN: ZONES.QUEEN.base_price };
  if (!promo || !promo.enabled) {
    return { phase: 'OFF', active: false, prices: base, elapsedRatio: 0, remainingMs: 0, startMs: 0, endMs: 0 };
  }
  const startMs = promo.start_at ? Date.parse(promo.start_at) : 0;
  const endMs = promo.end_at ? Date.parse(promo.end_at) : 0;
  if (!startMs || !endMs || endMs <= startMs) {
    return { phase: 'OFF', active: false, prices: base, elapsedRatio: 0, remainingMs: 0, startMs: 0, endMs: 0 };
  }
  const prices = {};
  for (const z of ['SUITE', 'KING', 'QUEEN']) {
    const bp = base[z];
    let p = bp;
    if (promo.mode === 'custom_zone') {
      p = Number(promo.custom_prices?.[z] ?? bp);
    } else if (promo.mode === 'flat_all') {
      p = Number(promo.flat_price ?? bp);
    } else if (promo.mode === 'discount_amount') {
      p = bp - Number(promo.discount_amount ?? 0);
    }
    prices[z] = Math.max(1, Math.min(9999, Math.round(p)));
  }
  if (nowMs < startMs) {
    return { phase: 'SCHEDULED', active: false, prices, elapsedRatio: 0, remainingMs: startMs - nowMs, startMs, endMs };
  }
  if (nowMs >= startMs && nowMs < endMs) {
    const ratio = Math.min(1, Math.max(0, (nowMs - startMs) / (endMs - startMs)));
    return { phase: 'ACTIVE', active: true, prices, elapsedRatio: ratio, remainingMs: endMs - nowMs, startMs, endMs };
  }
  return { phase: 'EXPIRED', active: false, prices: base, elapsedRatio: 1, remainingMs: 0, startMs, endMs };
}

// ===== EMVCo Thai PromptPay CRC16-CCITT (0x1021 / 0xFFFF) =====
function crc16Ccitt(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id, val) {
  return `${id}${String(val.length).padStart(2, '0')}${val}`;
}

function buildPromptPayPayload(type, rawValue, amount) {
  const clean = String(rawValue || '').replace(/\D/g, '');
  let tag = '01';
  let formatted = clean;
  if (type === 'PHONE') {
    tag = '01';
    formatted = clean.startsWith('0') ? `0066${clean.slice(1)}` : (clean.startsWith('66') ? `00${clean}` : clean);
  } else if (type === 'NATID') {
    tag = '02';
  } else {
    tag = '03';
  }
  const merchant = tlv('00', 'A000000677010111') + tlv(tag, formatted);
  let payload = tlv('00', '01') + tlv('01', amount > 0 ? '12' : '11') + tlv('29', merchant) + tlv('53', '764');
  if (amount > 0) payload += tlv('54', Number(amount).toFixed(2));
  payload += tlv('58', 'TH') + '6304';
  return payload + crc16Ccitt(payload);
}

async function renderSingleQr(container, { payload, imageUrl }) {
  container.innerHTML = '';
  const img = document.createElement('img');
  img.alt = 'PromptPay QR Code';
  if (imageUrl) {
    img.src = imageUrl;
    container.appendChild(img);
    return;
  }
  try {
    const dataUrl = await QRCode.toDataURL(payload || 'PROMPTPAY', { width: 456, margin: 1, errorCorrectionLevel: 'M' });
    img.src = dataUrl;
    container.appendChild(img);
  } catch (_) {
    container.innerHTML = '<p class="text-xs text-red-600">ไม่สามารถสร้าง QR ได้</p>';
  }
}

// ===== Sandbox Persistence =====
function loadSandboxStore() {
  const saved = JSON.parse(localStorage.getItem('nn35_sandbox_v2') || '{}');
  if (saved.promo) state.promo = { ...structuredClone(DEFAULT_PROMO), ...saved.promo };
  if (saved.showtimes) state.showtimes = saved.showtimes;
  if (saved.promptpay) state.promptpay = { ...structuredClone(DEFAULT_PROMPTPAY), ...saved.promptpay };
  if (!saved.bookings) saved.bookings = [];
  localStorage.setItem('nn35_sandbox_v2', JSON.stringify(saved));
  return saved;
}

function saveSandboxPatch(patch) {
  const cur = loadSandboxStore();
  Object.assign(cur, patch);
  localStorage.setItem('nn35_sandbox_v2', JSON.stringify(cur));
}

// ===== API Helper & Server Time Sync =====
async function apiFetch(path, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const headers = { ...(opts.headers || {}) };

  if (method !== 'GET' && method !== 'HEAD' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.adminToken) {
    headers['Authorization'] = `Bearer ${state.adminToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    method,
    headers,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return { data, res };
}

async function syncConfigAndClock() {
  if (IS_SANDBOX) {
    $('sandboxBadge').classList.remove('hidden');
    loadSandboxStore();
    state.serverClockOffsetMs = 0;
    state.lastServerSyncOk = true;
    renderAllDynamicViews();
    await fetchSeatMap(state.selectedShowtimeId);
    return;
  }

  try {
    const { data } = await apiFetch('/api/config');
    if (typeof data.server_now_ms === 'number') {
      state.serverClockOffsetMs = data.server_now_ms - Date.now();
    }
    if (data.promo) state.promo = { ...structuredClone(DEFAULT_PROMO), ...data.promo };
    if (Array.isArray(data.showtimes) && data.showtimes.length) {
      state.showtimes = data.showtimes;
      if (!state.showtimes.some((s) => s.id === state.selectedShowtimeId)) {
        state.selectedShowtimeId = state.showtimes[0].id;
      }
    }
    if (data.promptpay) {
      state.promptpay = { ...structuredClone(DEFAULT_PROMPTPAY), ...data.promptpay };
    }
    state.lastServerSyncOk = true;
  } catch (err) {
    // ไม่ให้ error ตอนโหลด config มาบล็อกการวาดรอบการแสดงและผังที่นั่งแรก
    state.lastServerSyncOk = false;
  }

  renderAllDynamicViews();
  await fetchSeatMap(state.selectedShowtimeId);
}

// ===== Render UI =====
function renderAllDynamicViews() {
  renderScheduleTexts();
  renderShowtimeCards();
  renderZoneCards();
  renderCountdownBanner();
  renderBookingSummary();
  populateBlockShowtimeSelect();
}

function renderScheduleTexts() {
  const first = state.showtimes[0]?.date_label || '';
  const last = state.showtimes[state.showtimes.length - 1]?.date_label || '';
  const line = first && last ? `${first} – ${last} • รวม ${state.showtimes.length} รอบ` : '6 รอบการแสดง';
  $('heroScheduleRange').textContent = line;
  $('footerScheduleLine').textContent = line;
}

function getSortedZoneCodes(pInfo) {
  const tieOrder = { QUEEN: 0, KING: 1, SUITE: 2 };
  return ['QUEEN', 'KING', 'SUITE'].sort((a, b) => {
    const ea = pInfo.active ? pInfo.prices[a] : ZONES[a].base_price;
    const eb = pInfo.active ? pInfo.prices[b] : ZONES[b].base_price;
    return ea - eb || tieOrder[a] - tieOrder[b];
  });
}

function renderZoneCards() {
  const pInfo = computePromoStatus(state.promo, serverNowMs());
  const grid = $('zoneCardsGrid');
  grid.innerHTML = getSortedZoneCodes(pInfo).map((code) => {
    const z = ZONES[code];
    const eff = pInfo.active ? pInfo.prices[code] : z.base_price;
    const save = z.base_price - eff;
    const isSuite = code === 'SUITE';
    const accent = code === 'KING'
      ? 'from-[#7C1320] to-[#4A0A10] border-gold/60'
      : 'from-[#243B53] to-[#102A43] border-slate-400';

    if (isSuite) {
      return `
        <div class="zone-card-suite rounded-3xl flex flex-col transition hover:-translate-y-1">
          <span class="suite-zone-badge">★ โซนแนะนำ</span>
          <div class="rounded-t-[22px] bg-gradient-to-br from-[#2B2216] via-[#17120D] to-[#0B0907] px-6 py-5 border-b border-gold/60">
            <span class="inline-block rounded-full bg-gold/15 border border-goldBright/70 px-3 py-0.5 text-[10px] font-bold tracking-[0.18em] text-goldBright">${esc(z.badge)}</span>
            <h3 class="mt-2 font-serif text-2xl font-bold text-goldBright">${esc(z.name)}</h3>
            <p class="text-xs text-goldBright/80">${esc(z.rows)} • ${z.seat_count} ที่นั่ง</p>
          </div>
          <div class="p-6 flex-1 flex flex-col justify-between gap-4">
            <p class="text-sm text-white/85">${esc(z.desc)}</p>
            <div>
              ${pInfo.active && save > 0 ? `<div class="flex items-center gap-2"><span class="text-sm line-through text-stone-400">${z.base_price} บาท</span><span class="rounded-full bg-emerald-950 border border-emerald-400/60 px-2 py-0.5 text-[11px] font-bold text-emerald-300">ประหยัด ${save} ฿</span></div>` : ''}
              <div class="font-serif text-3xl font-bold text-goldBright">${eff} <span class="text-base font-normal text-goldBright/80">บาท / ที่นั่ง</span></div>
            </div>
          </div>
        </div>`;
    }

    return `
      <div class="rounded-3xl border border-gold/30 bg-white shadow-md overflow-hidden flex flex-col transition hover:-translate-y-1">
        <div class="bg-gradient-to-br ${accent} text-white px-6 py-5 border-b-2 border-gold/70">
          <span class="inline-block rounded-full bg-white/15 border border-goldBright/60 px-3 py-0.5 text-[10px] font-bold tracking-[0.18em] text-goldBright">${esc(z.badge)}</span>
          <h3 class="mt-2 font-serif text-2xl font-bold">${esc(z.name)}</h3>
          <p class="text-xs text-white/85">${esc(z.rows)} • ${z.seat_count} ที่นั่ง</p>
        </div>
        <div class="p-6 flex-1 flex flex-col justify-between gap-4">
          <p class="text-sm text-stone-600">${esc(z.desc)}</p>
          <div>
            ${pInfo.active && save > 0 ? `<div class="flex items-center gap-2"><span class="text-sm line-through text-stone-400">${z.base_price} บาท</span><span class="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">ประหยัด ${save} ฿</span></div>` : ''}
            <div class="font-serif text-3xl font-bold text-crimson">${eff} <span class="text-base font-normal text-stone-600">บาท / ที่นั่ง</span></div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function countOpenSeatsSandbox(showtimeId) {
  const store = loadSandboxStore();
  const now = serverNowMs();
  const occupied = new Set();
  for (const b of store.bookings) {
    if (b.showtime_id !== showtimeId) continue;
    if (b.status === 'REJECTED' || b.status === 'CANCELLED' || b.status === 'RELEASED') continue;
    if (b.status === 'PENDING_PAYMENT' && Date.parse(b.expires_at) < now) continue;
    for (const s of b.seats || []) {
      if (s < CLOSED_SEAT_MIN) occupied.add(s);
    }
  }
  return (CLOSED_SEAT_MIN - 1) - occupied.size;
}

function selectShowtime(showtimeId) {
  state.selectedShowtimeId = showtimeId;
  state.selectedSeats = [];
  renderShowtimeCards();
  fetchSeatMap(state.selectedShowtimeId);
  renderBookingSummary();
}

function renderShowtimeCards() {
  const dateRow = $('showDateRow');
  const grid = $('showtimeGrid');
  if (!grid || !state.showtimes.length) return;

  const grouped = new Map();
  for (const s of state.showtimes) {
    if (!grouped.has(s.date_label)) grouped.set(s.date_label, []);
    grouped.get(s.date_label).push(s);
  }
  const currentShow = showtimeById(state.selectedShowtimeId) || state.showtimes[0];
  const currentDate = currentShow.date_label;

  const calendarSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="3"></rect><path d="M8 2v4M16 2v4M3 10h18"></path></svg>`;
  const clockSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>`;
  const autoSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`;

  if (dateRow) {
    dateRow.innerHTML = [...grouped.keys()].map((dateLabel) => {
      const active = dateLabel === currentDate ? 'is-active' : '';
      return `
        <button type="button" data-date-label="${esc(dateLabel)}" class="compact-pill-btn ${active}">
          ${calendarSvg}
          <span>${esc(dateLabel)}</span>
        </button>`;
    }).join('') + `
      <button type="button" id="autoPickShowtimeBtn" class="compact-pill-btn is-auto" title="เลือกรอบที่ยังมีที่ว่างมากที่สุดอัตโนมัติ">
        ${autoSvg}
        <span>เลือกรอบอัตโนมัติ</span>
      </button>`;

    dateRow.querySelectorAll('[data-date-label]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = grouped.get(btn.dataset.dateLabel) || [];
        if (list.length) selectShowtime(list[0].id);
      });
    });

    $('autoPickShowtimeBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (IS_SANDBOX) {
        const best = [...state.showtimes]
          .map((s) => ({ id: s.id, left: countOpenSeatsSandbox(s.id) }))
          .sort((a, b) => b.left - a.left)[0];
        if (best) selectShowtime(best.id);
        return;
      }
      btn.disabled = true;
      try {
        const results = await Promise.all(state.showtimes.map(async (s) => {
          const { data } = await apiFetch(`/api/seats?showtime_id=${encodeURIComponent(s.id)}`);
          const occupied = Object.keys(data.seats || {}).map(Number).filter((n) => n < CLOSED_SEAT_MIN).length;
          return { id: s.id, left: (CLOSED_SEAT_MIN - 1) - occupied };
        }));
        results.sort((a, b) => b.left - a.left);
        if (results[0]) selectShowtime(results[0].id);
      } catch {
        selectShowtime(state.showtimes[0].id);
      } finally {
        btn.disabled = false;
      }
    });
  }

  const rounds = grouped.get(currentDate) || [];
  grid.innerHTML = rounds.map((s) => {
    const active = s.id === currentShow.id ? 'is-active' : '';
    const leftMeta = IS_SANDBOX ? `<span class="compact-pill-meta">เหลือ ${countOpenSeatsSandbox(s.id)}</span>` : '';
    return `
      <button type="button" data-showtime-id="${esc(s.id)}" class="compact-pill-btn ${active}">
        ${clockSvg}
        <span>${esc(s.round_label)} • ${esc(s.time_label)}${leftMeta}</span>
      </button>`;
  }).join('');

  grid.querySelectorAll('[data-showtime-id]').forEach((btn) => {
    btn.addEventListener('click', () => selectShowtime(btn.dataset.showtimeId));
  });
}

function renderCountdownBanner() {
  const now = serverNowMs();
  const info = computePromoStatus(state.promo, now);
  const sec = $('promoCountdownSection');
  const pill = $('bookingPromoPill');

  if (info.phase !== state.lastPromoPhase) {
    state.lastPromoPhase = info.phase;
    renderZoneCards();
    renderBookingSummary();
    if (!IS_SANDBOX && (info.phase === 'EXPIRED' || info.phase === 'ACTIVE')) {
      syncConfigAndClock();
    }
  }

  if (info.phase === 'OFF' || info.phase === 'EXPIRED') {
    sec.classList.add('hidden');
    pill.classList.add('hidden');
    return;
  }

  sec.classList.remove('hidden');
  $('promoBadgeText').textContent = state.promo.badge || 'SPECIAL';
  $('promoHeadline').textContent = state.promo.title || 'โปรโมชันสุดพิเศษ';
  $('promoSubtitle').textContent = state.promo.subtitle || '';
  $('promoWindowLabel').textContent = `ช่วงโปรโมชัน: ${fmtBangkokShort(state.promo.start_at)} – ${fmtBangkokShort(state.promo.end_at)}`;
  $('serverSyncLabel').textContent = IS_SANDBOX ? 'โหมดจำลองในเครื่อง' : (state.lastServerSyncOk ? 'ซิงก์เวลาเซิร์ฟเวอร์จริงแล้ว' : 'กำลังเชื่อมเวลาเซิร์ฟเวอร์...');

  if (info.phase === 'SCHEDULED') {
    $('promoPhasePill').textContent = 'เตรียมเปิดโปรโมชันเร็ว ๆ นี้';
    $('promoCountdownHeading').textContent = 'โปรโมชันจะเริ่มในอีก';
    pill.classList.add('hidden');
  } else {
    $('promoPhasePill').textContent = 'กำลังเปิดให้จองราคาพิเศษ';
    $('promoCountdownHeading').textContent = 'สิ้นสุดโปรโมชันในอีก';
    pill.classList.remove('hidden');
    pill.textContent = `🔥 ${state.promo.badge || 'PROMO'} เปิดใช้งานอยู่`;
  }

  const rem = Math.max(0, info.remainingMs);
  $('cdDays').textContent = pad2(Math.floor(rem / 86400000));
  $('cdHours').textContent = pad2(Math.floor((rem % 86400000) / 3600000));
  $('cdMins').textContent = pad2(Math.floor((rem % 3600000) / 60000));
  $('cdSecs').textContent = pad2(Math.floor((rem % 60000) / 1000));
  $('promoProgressFill').style.width = `${(info.elapsedRatio * 100).toFixed(1)}%`;

  $('promoPriceChips').innerHTML = getSortedZoneCodes(info).map((code) => {
    const bp = ZONES[code].base_price;
    const np = info.prices[code];
    const save = bp - np;
    return `
      <div class="promo-zone-chip rounded-2xl px-4 py-3 flex items-center justify-between text-ink">
        <div>
          <div class="text-xs font-bold text-crimson uppercase tracking-wider">${ZONES[code].name}</div>
          <div class="text-[11px] text-stone-500">ปกติ <span class="line-through">${bp} ฿</span></div>
        </div>
        <div class="text-right">
          <div class="font-serif text-xl font-bold text-crimson">${np} ฿</div>
          ${save > 0 ? `<div class="text-[10px] font-bold text-emerald-700">ประหยัด ${save} ฿</div>` : ''}
        </div>
      </div>`;
  }).join('');
}

function startCountdownLoop() {
  if (state.countdownTimerId) clearInterval(state.countdownTimerId);
  state.countdownTimerId = setInterval(renderCountdownBanner, 1000);
}

// ===== Fetch & Render Seat Map =====
async function fetchSeatMap(showtimeId) {
  const map = {};
  if (IS_SANDBOX) {
    const store = loadSandboxStore();
    const now = serverNowMs();
    for (const b of store.bookings) {
      if (b.showtime_id !== showtimeId) continue;
      if (b.status === 'REJECTED' || b.status === 'CANCELLED' || b.status === 'RELEASED') continue;
      if (b.status === 'PENDING_PAYMENT' && Date.parse(b.expires_at) < now) continue;
      for (const s of b.seats) {
        map[s] = { status: b.status, block_type: b.block_type || null, booking_code: b.booking_code };
      }
    }
  } else {
    try {
      const { data } = await apiFetch(`/api/seats?showtime_id=${encodeURIComponent(showtimeId)}`);
      Object.assign(map, data.seats || {});
    } catch (e) {
      console.error(e);
    }
  }
  state.seatMapData = map;
  renderSeatMapGrid($('publicSeatMap'), false);
}

function getSeatZoneForRender(r, blockType, seatNo) {
  if (r.closed || r.row === 'R9') return 'CLOSED';
  // Suite เดิม (R1-R3 ช่วงกลาง 1-95) + เพิ่ม R4 102-120 เป็น SUITE
  if ((seatNo >= 1 && seatNo <= 95 && blockType === 'CENTER') || (r.row === 'R4' && seatNo >= 102 && seatNo <= 120)) {
    return 'SUITE';
  }
  // King ตามคำสั่ง: R5 132-155, R6 167-187, R7 202-221, R8 238-256
  if (
    (r.row === 'R5' && seatNo >= 132 && seatNo <= 155) ||
    (r.row === 'R6' && seatNo >= 167 && seatNo <= 187) ||
    (r.row === 'R7' && seatNo >= 202 && seatNo <= 221) ||
    (r.row === 'R8' && seatNo >= 238 && seatNo <= 256)
  ) {
    return 'KING';
  }
  // ที่เหลือทั้งหมดเป็น Queen (รวม R1-R4 ที่เป็นโซน King เดิม)
  return 'QUEEN';
}

function renderSeatMapGrid(targetEl, isAdminBlockMode) {
  const chosen = isAdminBlockMode ? state.blockSelectedSeats : state.selectedSeats;

  const buildRowHtml = (r) => {
    const seatNums = Array.from({ length: r.count }, (_, i) => r.start + i);
    if (RTL_SEAT_NUMBERS) seatNums.reverse();

    let cursor = 0;
    let blockIdx = 0;
    const segments = r.blocks.map((seg) => {
      if (seg === 'SIDE') return `<div class="aisle-side" aria-hidden="true"></div>`;
      if (seg === 'CENTER') return `<div class="aisle-center" aria-hidden="true"></div>`;

      const blockType = (blockIdx === 1) ? 'CENTER' : 'SIDE';
      blockIdx++;
      const blockBtns = [];
      for (let i = 0; i < seg; i++, cursor++) {
        const seatNo = seatNums[cursor];
        const info = state.seatMapData[seatNo];
        const zoneCode = getSeatZoneForRender(r, blockType, seatNo);
        const isClosedRow = r.closed || r.row === 'R9';
        let cls = isClosedRow ? 'seat-closed' : `seat-${zoneCode.toLowerCase()}`;
        let disabled = isClosedRow;
        let title = isClosedRow ? `ปิดไม่เปิดจอง (${r.row})` : `ที่นั่ง ${seatNo} (${zoneCode})`;

        if (!r.closed && info) {
          if (info.block_type === 'VIP') { cls = 'seat-vip'; disabled = true; title = `VIP ${info.booking_code || ''}`; }
          else if (info.block_type === 'OFFLINE') { cls = 'seat-offline'; disabled = true; title = `ขายนอกระบบ ${info.booking_code || ''}`; }
          else if (info.status === 'PAID' || info.status === 'PENDING_REVIEW') { cls = 'seat-paid'; disabled = true; title = 'ไม่ว่าง'; }
          else if (info.status === 'PENDING_PAYMENT') { cls = 'seat-pending'; disabled = true; title = 'รอชำระ'; }
        }
        if (chosen.includes(seatNo) && !disabled) cls = 'seat-selected';
        blockBtns.push(`<button type="button" data-seat="${seatNo}" ${disabled ? 'disabled' : ''} title="${esc(title)}" class="seat-btn ${cls}">${seatNo}</button>`);
      }
      return `<div class="seat-block">${blockBtns.join('')}</div>`;
    }).join('');

    const gapHtml = r.gapAfter ? `<div class="zone-aisle-divider">ทางเดินกว้าง • Wide Walkway</div>` : '';
    return `
      <div class="seat-map-row">
        <span class="seat-row-label">${r.row}</span>
        <div class="seat-blocks-wrap">${segments}</div>
        <span class="seat-row-label">${r.row}</span>
      </div>${gapHtml}`;
  };

  const rowsHtml = ROW_SPECS.map(buildRowHtml).join('');

  targetEl.innerHTML = `
    <div class="suite-zone-frame">
      <div class="flex flex-col items-center gap-1.5">${rowsHtml}</div>
    </div>
  `;

  targetEl.querySelectorAll('[data-seat]:not(:disabled)').forEach((btn) => {
    btn.addEventListener('click', () => {
      const no = Number(btn.dataset.seat);
      const list = isAdminBlockMode ? state.blockSelectedSeats : state.selectedSeats;
      const idx = list.indexOf(no);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        if (!isAdminBlockMode && list.length >= 10) return alert('จองได้สูงสุด 10 ที่นั่งต่อรายการครับ');
        list.push(no);
      }
      list.sort((a, b) => a - b);
      renderSeatMapGrid(targetEl, isAdminBlockMode);
      if (!isAdminBlockMode) renderBookingSummary();
    });
  });
}

function renderBookingSummary() {
  const pInfo = computePromoStatus(state.promo, serverNowMs());
  let baseTotal = 0;
  let finalTotal = 0;
  for (const s of state.selectedSeats) {
    const z = seatZone(s);
    const bp = ZONES[z]?.base_price || 0;
    baseTotal += bp;
    finalTotal += pInfo.active ? (pInfo.prices[z] ?? bp) : bp;
  }
  const disc = baseTotal - finalTotal;
  $('sumShowtime').textContent = showtimeText(state.selectedShowtimeId);
  $('sumSeats').textContent = state.selectedSeats.length ? state.selectedSeats.join(', ') : 'ยังไม่ได้เลือก';
  $('sumCount').textContent = `${state.selectedSeats.length} ใบ`;
  $('sumBaseTotal').textContent = fmtBaht(baseTotal);
  $('sumGrandTotal').textContent = fmtBaht(finalTotal);
  if (disc > 0) {
    $('sumDiscountRow').classList.remove('hidden');
    $('sumDiscountLabel').textContent = `ส่วนลด (${state.promo.badge || 'PROMO'})`;
    $('sumDiscountAmt').textContent = `-${fmtBaht(disc)}`;
  } else {
    $('sumDiscountRow').classList.add('hidden');
  }
  $('confirmBookingBtn').disabled = state.selectedSeats.length === 0;
}

// ===== Booking & Payment Flow =====
async function handleBookingSubmit(e) {
  e.preventDefault();
  if (!state.selectedSeats.length) return;
  const payload = {
    showtime_id: state.selectedShowtimeId,
    seats: [...state.selectedSeats],
    buyer_name: $('buyerName').value.trim(),
    buyer_phone: $('buyerPhone').value.trim(),
    buyer_email: $('buyerEmail').value.trim(),
    faculty: $('buyerFaculty').value.trim(),
  };
  if (!payload.buyer_name || !payload.buyer_phone || !payload.buyer_email || !payload.faculty) {
    return alert('กรุณากรอกข้อมูลให้ครบทุกหัวข้อ (หากเป็นบุคคลภายนอกให้ใส่ - ที่ช่องคณะ)');
  }

  try {
    let booking;
    let ppInfo;
    if (IS_SANDBOX) {
      const pInfo = computePromoStatus(state.promo, serverNowMs());
      let baseTotal = 0;
      let total = 0;
      for (const s of payload.seats) {
        if (s >= CLOSED_SEAT_MIN && s <= CLOSED_SEAT_MAX) throw new Error('แถว R9 ปิดไม่เปิดจอง');
        const z = seatZone(s);
        const bp = ZONES[z].base_price;
        baseTotal += bp;
        total += pInfo.active ? pInfo.prices[z] : bp;
      }
      const code = 'NN35-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      booking = {
        id: code,
        booking_code: code,
        status: 'PENDING_PAYMENT',
        ...payload,
        base_total: baseTotal,
        discount_total: baseTotal - total,
        total_amount: total,
        promo_snapshot: pInfo.active ? { badge: state.promo.badge, mode: state.promo.mode, prices: pInfo.prices } : null,
        expires_at: new Date(serverNowMs() + 15 * 60 * 1000).toISOString(),
        created_at: new Date(serverNowMs()).toISOString(),
        ticket_qr_token: `SANDBOX.${code}`,
      };
      const store = loadSandboxStore();
      store.bookings.unshift(booking);
      saveSandboxPatch({ bookings: store.bookings });
      ppInfo = {
        mode: state.promptpay.mode,
        account_name: state.promptpay.account_name,
        account_display: state.promptpay.account_value,
        payload: state.promptpay.mode === 'DYNAMIC' ? buildPromptPayPayload(state.promptpay.account_type, state.promptpay.account_value, total) : '',
        qr_image_url: state.promptpay.mode === 'STATIC_IMAGE' ? state.promptpay.qr_image_data_url : '',
      };
    } else {
      const { data } = await apiFetch('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
      booking = data.booking;
      ppInfo = data.promptpay;
    }
    state.selectedSeats = [];
    renderBookingSummary();
    await fetchSeatMap(state.selectedShowtimeId);
    openPaymentModal(booking, ppInfo);
  } catch (err) {
    alert(`ไม่สามารถสร้างรายการจองได้: ${err.message}`);
  }
}

function openPaymentModal(booking, ppInfo) {
  state.activeBooking = { booking, ppInfo };
  $('payBookingCode').textContent = booking.booking_code;
  $('payShowtime').textContent = showtimeText(booking.showtime_id);
  $('paySeats').textContent = booking.seats.join(', ');
  $('payTotalAmount').textContent = fmtBaht(booking.total_amount);
  if (booking.discount_total > 0) {
    $('payDiscountRow').classList.remove('hidden');
    $('payDiscountLabel').textContent = `ส่วนลด (${booking.promo_snapshot?.badge || 'PROMO'})`;
    $('payDiscountAmt').textContent = `-${fmtBaht(booking.discount_total)}`;
  } else {
    $('payDiscountRow').classList.add('hidden');
  }
  $('payPromptPayName').textContent = ppInfo?.account_name || 'NourNeer 35';
  $('payPromptPayAccount').textContent = ppInfo?.account_display || '-';
  $('staticQrWarning').classList.toggle('hidden', ppInfo?.mode !== 'STATIC_IMAGE');
  renderSingleQr($('singleQrContainer'), { payload: ppInfo?.payload, imageUrl: ppInfo?.qr_image_url });
  $('payStatusText').textContent = booking.status === 'PAID'
    ? 'สถานะ: ชำระเงินเรียบร้อยแล้ว'
    : booking.status === 'PENDING_REVIEW'
      ? 'สถานะ: รอฝ่ายการเงินตรวจสอบสลิป'
      : 'สถานะ: ยังไม่ชำระเงิน (ล็อกที่นั่งแล้ว)';
  $('viewTicketFromPayBtn').classList.toggle('hidden', booking.status !== 'PAID');
  $('paymentModal').classList.remove('hidden');

  if (state.holdTimerId) clearInterval(state.holdTimerId);
  const tick = () => {
    const rem = Math.max(0, Date.parse(booking.expires_at) - serverNowMs());
    const m = Math.floor(rem / 60000);
    const s = Math.floor((rem % 60000) / 1000);
    $('payHoldTimer').textContent = booking.status === 'PAID' ? 'สำเร็จ' : `${pad2(m)}:${pad2(s)}`;
  };
  tick();
  state.holdTimerId = setInterval(tick, 1000);
}

async function handleSlipSubmit() {
  if (!state.activeBooking) return;
  const file = $('slipFileInput').files?.[0];
  if (!file) return alert('กรุณาเลือกไฟล์รูปสลิป');
  if (file.size > 4 * 1024 * 1024) return alert('ไฟล์สลิปต้องไม่เกิน 4 MB');

  const statusEl = $('slipCheckStatus');
  statusEl.textContent = 'กำลังอัปโหลดสลิปและตรวจสอบความปลอดภัย...';

  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  const slipHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  const bookingCode = state.activeBooking.booking.booking_code;

  try {
    if (IS_SANDBOX) {
      const dataUrl = await new Promise((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.readAsDataURL(file);
      });
      const store = loadSandboxStore();
      if (store.bookings.some((b) => b.slip_hash === slipHash && b.booking_code !== bookingCode)) {
        throw new Error('ตรวจพบสลิปซ้ำกับรายการก่อนหน้า');
      }
      const idx = store.bookings.findIndex((b) => b.booking_code === bookingCode);
      if (idx >= 0) {
        store.bookings[idx].status = 'PENDING_REVIEW';
        store.bookings[idx].slip_hash = slipHash;
        store.bookings[idx].slip_data_url = dataUrl;
        saveSandboxPatch({ bookings: store.bookings });
        state.activeBooking.booking = store.bookings[idx];
      }
      statusEl.textContent = 'ส่งสลิปสำเร็จ! รอฝ่ายการเงินอนุมัติในหน้าแอดมิน (โหมด Sandbox)';
      $('payStatusText').textContent = 'สถานะ: รอฝ่ายการเงินตรวจสอบสลิป';
      return;
    }

    const form = new FormData();
    form.append('file', file, file.name || 'slip.jpg');
    form.append('slip_hash', slipHash);
    form.append('amount_detected', String(state.activeBooking.booking.total_amount || 0));

    const headers = {};
    if (state.adminToken) headers.Authorization = `Bearer ${state.adminToken}`;

    const res = await fetch(`${API_BASE}/api/bookings/${encodeURIComponent(bookingCode)}/slip`, {
      method: 'POST',
      headers,
      body: form,
      cache: 'no-store',
    });

    const rawText = await res.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(rawText.slice(0, 140) || `HTTP ${res.status}`);
      }
    }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    statusEl.textContent = 'ส่งสลิปสำเร็จ! ระบบได้รับหลักฐานแล้ว รอฝ่ายการเงินยืนยัน';
    $('payStatusText').textContent = 'สถานะ: รอฝ่ายการเงินตรวจสอบสลิป';
  } catch (err) {
    statusEl.textContent = `ไม่ผ่าน: ${err.message}`;
  }
}

// ===== สร้างการ์ด E-Ticket PNG =====
async function openTicketCard(booking) {
  const cv = $('ticketCanvas');
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#4A0A10';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(36, 36, cv.width - 72, cv.height - 72);
  ctx.strokeStyle = '#C9A24B';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, cv.width - 96, cv.height - 96);

  ctx.fillStyle = '#6B0F1A';
  ctx.fillRect(48, 48, cv.width - 96, 220);
  ctx.fillStyle = '#F3DC92';
  ctx.font = 'bold 24px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NOURNEER 35 • KKU ENGINEERING', cv.width / 2, 110);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px "Playfair Display", serif';
  ctx.fillText('Check in No Check out', cv.width / 2, 168);
  ctx.font = '600 22px Montserrat, sans-serif';
  ctx.fillStyle = '#F3DC92';
  ctx.fillText('| THE MUSICAL • E-TICKET', cv.width / 2, 212);

  const s = showtimeById(booking.showtime_id);
  ctx.fillStyle = '#1F1916';
  ctx.textAlign = 'left';
  ctx.font = 'bold 28px "Noto Sans Thai", sans-serif';
  ctx.fillText(`รหัสบัตร: ${booking.booking_code}`, 90, 340);
  ctx.font = '24px "Noto Sans Thai", sans-serif';
  ctx.fillText(`ผู้จอง: ${booking.buyer_name || booking.block_label || '-'}`, 90, 392);
  ctx.fillText(`รอบ: ${s?.round_label || ''} (${s?.time_label || ''})`, 90, 440);
  ctx.fillText(`วันที่: ${s?.date_label || ''}`, 90, 488);
  ctx.fillText(`ที่นั่ง: ${(booking.seats || []).join(', ')}`, 90, 536);
  ctx.fillText(`ยอดชำระ: ${fmtBaht(booking.total_amount)}`, 90, 584);

  const qrPayload = String(booking.ticket_qr_token || booking.booking_code || '');
  let qrUrl = '';

  if (typeof QRCode !== 'undefined' && typeof QRCode.toDataURL === 'function') {
    qrUrl = await QRCode.toDataURL(qrPayload, { width: 380, margin: 1 });
  } else {
    // Fallback ใช้บริการสร้าง QR แบบรูปภาพ ถ้าไลบรารี QRCode ในหน้าเว็บยังไม่ถูกโหลด
    qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=380x380&margin=4&data=${encodeURIComponent(qrPayload)}`;
  }

  const qrImg = await new Promise((resolve) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = qrUrl;
  });

  if (qrImg) {
    ctx.drawImage(qrImg, (cv.width - 360) / 2, 630, 360, 360);
  } else {
    // กัน canvas ติด tainted/พังถ้าโหลดรูป QR ไม่สำเร็จ
    ctx.strokeStyle = '#6B0F1A';
    ctx.lineWidth = 3;
    ctx.strokeRect((cv.width - 360) / 2, 630, 360, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B0F1A';
    ctx.font = '600 20px "Noto Sans Thai", sans-serif';
    ctx.fillText('QR Code unavailable', cv.width / 2, 800);
    ctx.fillText(qrPayload, cv.width / 2, 835);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B0F1A';
  ctx.font = '600 18px "Noto Sans Thai", sans-serif';
  ctx.fillText('ห้องประชุมชั้น 4 อาคาร 50 ปี วิศวะรวมใจ คณะวิศวกรรมศาสตร์ มข.', cv.width / 2, 1042);

  try {
    const png = cv.toDataURL('image/png');
    $('ticketPreviewImg').src = png;
    $('downloadTicketLink').href = png;
    $('downloadTicketLink').download = `${booking.booking_code}-ETicket.png`;
  } catch {
    // ถ้า fallback QR ทำให้ canvas ติด CORS ให้ยังเปิดดู QR ในโมเดลได้
    $('ticketPreviewImg').src = qrUrl;
    $('downloadTicketLink').removeAttribute('download');
    $('downloadTicketLink').href = qrUrl;
  }
  $('ticketModal').classList.remove('hidden');
}

// ===== Admin Login (ปุ่มรูปตา + คำใบ้เมื่อพิมพ์อีเมลตรงเท่านั้น) =====
function openAdminLoginModal() {
  $('adminLoginModal').classList.remove('hidden');
  $('adminLoginError').classList.add('hidden');
  updatePasswordHint();
}

function updatePasswordHint() {
  const email = $('adminEmail').value.trim().toLowerCase();
  const el = $('adminPasswordHint');
  const u = SANDBOX_USERS[email];
  if (u && IS_SANDBOX) {
    el.textContent = u.hint;
    el.classList.remove('hidden');
  } else if (email === 'finance@kku.ac.th' || /^staff[1-4]@kku\.ac\.th$/.test(email)) {
    el.textContent = email === 'finance@kku.ac.th'
      ? 'บัญชีฝ่ายการเงินได้รับการยืนยัน — กรุณากรอกรหัสผ่านประจำฝ่าย'
      : 'บัญชีสตาฟสแกนตั๋วได้รับการยืนยัน — ใช้รหัสผ่านเดียวกันทุกเครื่อง (staff1–4)';
    el.classList.remove('hidden');
  } else {
    el.classList.add('hidden');
  }
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const email = $('adminEmail').value.trim().toLowerCase();
  const password = $('adminPassword').value;
  const errEl = $('adminLoginError');
  errEl.classList.add('hidden');
  try {
    if (IS_SANDBOX) {
      const u = SANDBOX_USERS[email];
      if (!u || u.pass !== password) throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      state.adminToken = `sandbox-${email}`;
      state.adminUser = { email, role: u.role };
    } else {
      const { data } = await apiFetch('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      state.adminToken = data.token;
      state.adminUser = data.user;
    }
    sessionStorage.setItem('nn35_admin_token', state.adminToken);
    sessionStorage.setItem('nn35_admin_user', JSON.stringify(state.adminUser));
    $('adminLoginModal').classList.add('hidden');
    openAdminDashboard();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
}

async function openAdminDashboard() {
  const isFinance = state.adminUser?.role === 'FINANCE';
  $('adminUserBadge').textContent = `${state.adminUser?.email} (${state.adminUser?.role})`;
  document.querySelectorAll('[data-finance-only]').forEach((el) => el.classList.toggle('hidden', !isFinance));
  $('adminDashboard').classList.remove('hidden');

  if (isFinance) {
    populatePromoForm();
    populateShowtimeEditor();
    populatePromptPayForm();
  }

  switchAdminTab(isFinance ? 'promo' : 'scanner');

  const tasks = [loadAdminStats()];
  if (isFinance) {
    tasks.push(loadAdminOrders(), loadAdminBlocks());
  }
  await Promise.allSettled(tasks);
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab').forEach((b) => b.classList.toggle('admin-tab-active', b.dataset.tab === tab));
  document.querySelectorAll('.admin-panel').forEach((p) => p.classList.add('hidden'));
  const active = $(`tab-${tab}`);
  if (active) active.classList.remove('hidden');
  if (tab !== 'scanner') stopScanner();

  if (state.adminUser?.role === 'FINANCE' && (tab === 'orders' || tab === 'slips' || tab === 'promo')) {
    loadAdminOrders().catch(() => {});
  }
}

// ===== Admin Promo Controls =====
function syncPromoModeFields() {
  const mode = document.querySelector('input[name="promoMode"]:checked')?.value || 'custom_zone';
  $('promoFieldsCustom').classList.toggle('hidden', mode !== 'custom_zone');
  $('promoFieldsFlat').classList.toggle('hidden', mode !== 'flat_all');
  $('promoFieldsDiscount').classList.toggle('hidden', mode !== 'discount_amount');
  updatePromoPreview();
}

function readPromoFromForm() {
  return {
    enabled: $('promoEnabledInput').checked,
    mode: document.querySelector('input[name="promoMode"]:checked')?.value || 'custom_zone',
    badge: $('promoBadgeInput').value.trim() || 'SPECIAL',
    title: $('promoTitleInput').value.trim() || 'โปรโมชันสุดพิเศษ',
    subtitle: $('promoSubtitleInput').value.trim(),
    start_at: bangkokInputToIso($('promoStartInput').value),
    end_at: bangkokInputToIso($('promoEndInput').value),
    custom_prices: {
      SUITE: Number($('promoPriceSuite').value) || 199,
      KING:  Number($('promoPriceKing').value) || 179,
      QUEEN: Number($('promoPriceQueen').value) || 159,
    },
    flat_price: Number($('promoFlatPrice').value) || 129,
    discount_amount: Number($('promoDiscountAmt').value) || 0,
  };
}

function populatePromoForm() {
  const p = state.promo || DEFAULT_PROMO;
  $('promoEnabledInput').checked = !!p.enabled;
  const radio = document.querySelector(`input[name="promoMode"][value="${p.mode || 'custom_zone'}"]`);
  if (radio) radio.checked = true;
  $('promoPriceSuite').value = p.custom_prices?.SUITE ?? 169;
  $('promoPriceKing').value = p.custom_prices?.KING ?? 149;
  $('promoPriceQueen').value = p.custom_prices?.QUEEN ?? 129;
  $('promoFlatPrice').value = p.flat_price ?? 129;
  $('promoDiscountAmt').value = p.discount_amount ?? 30;
  $('promoBadgeInput').value = p.badge || 'EARLY BIRD';
  $('promoTitleInput').value = p.title || 'ลดราคาพิเศษช่วงเปิดจอง';
  $('promoSubtitleInput').value = p.subtitle || '';
  $('promoStartInput').value = isoToBangkokInput(p.start_at || new Date(serverNowMs()).toISOString());
  $('promoEndInput').value = isoToBangkokInput(p.end_at || new Date(serverNowMs() + 7 * 86400000).toISOString());
  syncPromoModeFields();
}

function updatePromoPreview() {
  const draft = readPromoFromForm();
  const info = computePromoStatus(draft, serverNowMs());
  $('prevPromoBadge').textContent = draft.badge;
  $('prevPromoTitle').textContent = draft.title;
  $('prevPromoSubtitle').textContent = draft.subtitle;
  $('prevPromoStatus').textContent = info.phase;
  $('prevPromoWindow').textContent = `${fmtBangkokShort(draft.start_at)} – ${fmtBangkokShort(draft.end_at)}`;
  $('prevPromoPrices').innerHTML = ['SUITE', 'KING', 'QUEEN'].map((z) => `
    <div class="rounded-xl bg-white text-ink p-2 border border-gold">
      <div class="text-[10px] font-bold text-crimson">${z}</div>
      <div class="text-[10px] line-through text-stone-400">${ZONES[z].base_price}</div>
      <div class="font-bold text-sm text-crimson">${info.prices[z]} ฿</div>
    </div>`).join('');
}

async function savePromoConfig() {
  const draft = readPromoFromForm();
  if (draft.enabled && (!draft.start_at || !draft.end_at || Date.parse(draft.end_at) <= Date.parse(draft.start_at))) {
    return alert('วัน–เวลาสิ้นสุดต้องมากกว่าวัน–เวลาเริ่มต้นครับ');
  }
  try {
    if (IS_SANDBOX) {
      saveSandboxPatch({ promo: draft });
      state.promo = draft;
    } else {
      const { data } = await apiFetch('/api/admin/promo', { method: 'PUT', body: JSON.stringify(draft) });
      state.promo = data.promo;
    }
    renderAllDynamicViews();
    alert('บันทึกโปรโมชันแล้ว มีผลทันที');
  } catch (err) {
    alert(`บันทึกไม่สำเร็จ: ${err.message}`);
  }
}

async function disablePromoNow() {
  try {
    if (IS_SANDBOX) {
      state.promo.enabled = false;
      saveSandboxPatch({ promo: state.promo });
    } else {
      const { data } = await apiFetch('/api/admin/promo/disable', { method: 'POST' });
      state.promo = data.promo;
    }
    populatePromoForm();
    renderAllDynamicViews();
    alert('ปิดโปรโมชันแล้ว กลับมาราคาปกติ');
  } catch (err) {
    alert(err.message);
  }
}

// ===== Admin Showtimes Editor =====
function populateShowtimeEditor() {
  $('showtimeEditorList').innerHTML = state.showtimes.map((s, idx) => `
    <div class="rounded-xl border border-gold/30 bg-ivory p-4 space-y-2">
      <div class="text-xs font-bold text-crimson">${esc(s.id)} — ${esc(s.round_label)}</div>
      <input data-st-idx="${idx}" data-st-field="date_label" value="${esc(s.date_label)}" placeholder="เช่น ศุกร์ที่ 19 กุมภาพันธ์ 2570" class="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs" />
      <div class="grid grid-cols-2 gap-2">
        <input data-st-idx="${idx}" data-st-field="round_label" value="${esc(s.round_label)}" placeholder="รอบที่ 1" class="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs" />
        <input data-st-idx="${idx}" data-st-field="time_label" value="${esc(s.time_label)}" placeholder="13:30 – 15:30 น." class="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs" />
      </div>
    </div>`).join('');
}

async function saveShowtimesConfig() {
  const next = structuredClone(state.showtimes);
  document.querySelectorAll('[data-st-idx]').forEach((inp) => {
    next[Number(inp.dataset.stIdx)][inp.dataset.stField] = inp.value.trim();
  });
  try {
    if (IS_SANDBOX) {
      state.showtimes = next;
      saveSandboxPatch({ showtimes: next });
    } else {
      const { data } = await apiFetch('/api/admin/showtimes', { method: 'PUT', body: JSON.stringify({ showtimes: next }) });
      state.showtimes = data.showtimes;
    }
    renderAllDynamicViews();
    alert('อัปเดตรอบการแสดงครบแล้ว');
  } catch (err) {
    alert(err.message);
  }
}

// ===== Admin PromptPay Settings =====
function populatePromptPayForm() {
  const pp = state.promptpay || DEFAULT_PROMPTPAY;
  const r = document.querySelector(`input[name="ppMode"][value="${pp.mode || 'DYNAMIC'}"]`);
  if (r) r.checked = true;
  $('ppAccountType').value = pp.account_type || 'PHONE';
  $('ppAccountValue').value = pp.account_value || '';
  $('ppAccountName').value = pp.account_name || '';
  syncPromptPayModeUI();
  renderPromptPayPreview();
}

function syncPromptPayModeUI() {
  const mode = document.querySelector('input[name="ppMode"]:checked')?.value || 'DYNAMIC';
  $('ppDynamicFields').classList.toggle('hidden', mode !== 'DYNAMIC');
  $('ppImageFields').classList.toggle('hidden', mode !== 'STATIC_IMAGE');
}

function renderPromptPayPreview() {
  const mode = document.querySelector('input[name="ppMode"]:checked')?.value || 'DYNAMIC';
  if (mode === 'STATIC_IMAGE') {
    renderSingleQr($('ppPreviewBox'), { imageUrl: state.promptpay.qr_image_data_url });
  } else {
    const pl = buildPromptPayPayload($('ppAccountType').value, $('ppAccountValue').value, 199);
    renderSingleQr($('ppPreviewBox'), { payload: pl });
  }
  $('ppPreviewCaption').textContent = `${$('ppAccountName').value || '-'} (${$('ppAccountValue').value || 'Static QR'})`;
}

async function savePromptPayConfig() {
  const mode = document.querySelector('input[name="ppMode"]:checked')?.value || 'DYNAMIC';
  const next = {
    mode,
    account_type: $('ppAccountType').value,
    account_value: $('ppAccountValue').value.trim(),
    account_name: $('ppAccountName').value.trim(),
    qr_image_data_url: state.promptpay.qr_image_data_url || '',
  };
  try {
    if (IS_SANDBOX) {
      state.promptpay = next;
      saveSandboxPatch({ promptpay: next });
    } else {
      const { data } = await apiFetch('/api/admin/promptpay', { method: 'PUT', body: JSON.stringify(next) });
      state.promptpay = data.promptpay;
    }
    renderPromptPayPreview();
    alert('บันทึกพร้อมเพย์แล้ว');
  } catch (err) {
    alert(err.message);
  }
}

function openSlipPreview(order) {
  const slipSrc = order.slip_url || order.slip_data_url || '';
  if (!slipSrc) {
    alert(`รายการ ${order.booking_code} ยังไม่มีไฟล์สลิปในระบบ`);
    return;
  }
  const win = window.open('', '_blank', 'width=540,height=760');
  if (!win) return;
  const code = esc(order.booking_code || '');
  const amount = esc(String(order.amount_detected ?? order.total_amount ?? '-'));
  const safeSrc = String(slipSrc).replace(/"/g, '&quot;');
  win.document.write(`
    <!doctype html>
    <html lang="th">
      <head><meta charset="utf-8"><title>สลิป ${code}</title></head>
      <body style="margin:0;padding:16px;font-family:sans-serif;background:#141414;color:#fff;text-align:center;">
        <p style="margin:0 0 12px;">รหัส ${code} • ยอดตรวจพบ: ${amount} บาท</p>
        <img src="${safeSrc}" alt="สลิป ${code}" style="max-width:100%;height:auto;border-radius:10px;" />
      </body>
    </html>
  `);
  win.document.close();
}

// ===== Admin Orders & VIP Blocks =====
async function loadAdminOrders() {
  const filter = $('orderFilterStatus').value;
  if (IS_SANDBOX) {
    state.adminOrders = loadSandboxStore().bookings.filter((b) => filter === 'ALL' || b.status === filter);
  } else {
    const { data } = await apiFetch(`/api/admin/orders?status=${encodeURIComponent(filter)}`);
    state.adminOrders = data.orders || [];
  }
  $('adminOrdersTbody').innerHTML = state.adminOrders.map((o) => {
    const hasSlip = Boolean(o.slip_url || o.slip_data_url);
    const slipBtn = hasSlip
      ? `<button type="button" data-view-slip="${esc(o.booking_code)}" class="rounded bg-amber-600 px-2 py-1 text-white">ดูสลิป</button>`
      : `<span class="text-xs text-stone-400">ไม่มีสลิป</span>`;
    const statusUpper = String(o.status || '').toUpperCase();
    const canDelete = ['PENDING_PAYMENT', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(statusUpper);
    const deleteBtn = canDelete
      ? `<button type="button" data-delete-order="${esc(o.id)}" class="rounded border border-red-300 bg-red-50 px-2 py-1 text-red-700 hover:bg-red-100">ลบ</button>`
      : '';

    return `
    <tr>
      <td class="p-3 font-bold">${esc(o.booking_code)}</td>
      <td class="p-3">${esc(o.buyer_name || o.block_label || '-')}<br/><span class="text-stone-400">${esc(o.buyer_email || '')}</span></td>
      <td class="p-3">${esc(showtimeById(o.showtime_id)?.round_label || o.showtime_id)}</td>
      <td class="p-3">${esc((o.seats || []).join(', '))}</td>
      <td class="p-3 font-semibold">${fmtBaht(o.total_amount)}</td>
      <td class="p-3">${esc(o.status)}</td>
      <td class="p-3 space-x-1 whitespace-nowrap">
        ${o.status === 'PENDING_REVIEW' ? `${slipBtn}<button type="button" data-approve="${esc(o.id)}" class="rounded bg-emerald-600 px-2 py-1 text-white">อนุมัติ</button><button type="button" data-reject="${esc(o.id)}" class="rounded bg-red-600 px-2 py-1 text-white">ปฏิเสธ</button>` : ''}
        ${o.status === 'PAID' ? `${hasSlip ? slipBtn : ''}<button type="button" data-view-ticket="${esc(o.booking_code)}" class="rounded bg-crimson px-2 py-1 text-goldBright">ดูตั๋ว</button>` : ''}
        ${deleteBtn}
      </td>
    </tr>`;
  }).join('') || '<tr><td colspan="7" class="p-5 text-center text-stone-400">ไม่มีรายการ</td></tr>';

  $('adminOrdersTbody').querySelectorAll('[data-view-slip]').forEach((b) => b.addEventListener('click', () => {
    const found = state.adminOrders.find((x) => x.booking_code === b.dataset.viewSlip);
    if (found) openSlipPreview(found);
  }));
  $('adminOrdersTbody').querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => decideOrder(b.dataset.approve, 'approve')));
  $('adminOrdersTbody').querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', () => decideOrder(b.dataset.reject, 'reject')));
  $('adminOrdersTbody').querySelectorAll('[data-delete-order]').forEach((b) => b.addEventListener('click', () => deleteOrder(b.dataset.deleteOrder)));
  $('adminOrdersTbody').querySelectorAll('[data-view-ticket]').forEach((b) => b.addEventListener('click', () => {
    const found = state.adminOrders.find((x) => x.booking_code === b.dataset.viewTicket);
    if (found) openTicketCard(found);
  }));
}

function populateBlockShowtimeSelect() {
  const sel = $('blockShowtimeSelect');
  if (!sel) return;
  const cur = sel.value || state.selectedShowtimeId;
  sel.innerHTML = (state.showtimes || [])
    .map((s) => `<option value="${esc(s.id)}">${esc(s.round_label)} — ${esc(s.date_label)} (${esc(s.time_label)})</option>`)
    .join('');
  if (cur) sel.value = cur;
}

async function decideOrder(id, action) {
  const isApprove = action === 'approve';
  const label = isApprove ? 'อนุมัติการชำระเงิน' : 'ปฏิเสธรายการ (และคืนที่นั่ง)';
  if (!confirm(`ยืนยัน${label} สำหรับรายการนี้ใช่ไหม?`)) return;

  try {
    if (IS_SANDBOX) {
      const store = loadSandboxStore();
      const idx = store.bookings.findIndex((x) => String(x.id) === String(id));
      if (idx < 0) throw new Error('ไม่พบรายการจอง');
      store.bookings[idx].status = isApprove ? 'PAID' : 'REJECTED';
      saveSandboxPatch({ bookings: store.bookings });
    } else {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(id)}/${isApprove ? 'approve' : 'reject'}`, {
        method: 'POST',
      });
    }

    await Promise.all([
      loadAdminOrders(),
      typeof fetchSeatMap === 'function' ? fetchSeatMap(state.selectedShowtimeId) : Promise.resolve(),
      typeof loadAdminStats === 'function' ? loadAdminStats() : Promise.resolve(),
    ]);

    alert(isApprove ? 'อนุมัติรายการและออกตั๋วเรียบร้อยแล้ว' : 'ปฏิเสธรายการและคืนที่นั่งเรียบร้อยแล้ว');
  } catch (err) {
    alert(`ทำรายการไม่สำเร็จ: ${err.message}`);
  }
}

async function deleteOrder(id, bookingCode = '') {
  const order = state.adminOrders.find((x) =>
    (id && String(x.id) === String(id)) || (bookingCode && String(x.booking_code) === String(bookingCode))
  );
  const targetKey = order?.id || id || bookingCode;
  if (!targetKey) return alert('ไม่พบรหัสรายการสำหรับลบ');

  const label = order ? `${order.booking_code} (${order.status})` : targetKey;
  if (!confirm(`ยืนยันลบรายการ ${label} ออกจากระบบใช่ไหม? ระบบจะคืนที่นั่งและลบไฟล์สลิปที่เกี่ยวข้องด้วย`)) {
    return;
  }

  try {
    if (IS_SANDBOX) {
      const store = loadSandboxStore();
      store.bookings = store.bookings.filter((x) =>
        order?.id ? String(x.id) !== String(order.id) : String(x.booking_code) !== String(bookingCode)
      );
      saveSandboxPatch({ bookings: store.bookings });
    } else {
      const headers = {};
      if (state.adminToken) headers.Authorization = `Bearer ${state.adminToken}`;
      const res = await fetch(`${API_BASE}/api/admin/orders/${encodeURIComponent(targetKey)}/delete`, {
        method: 'POST',
        headers,
        cache: 'no-store',
      });
      const rawText = await res.text();
      let data = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { error: rawText.slice(0, 140) };
        }
      }
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    }

    await Promise.all([
      loadAdminOrders(),
      typeof fetchSeatMap === 'function' ? fetchSeatMap(state.selectedShowtimeId) : Promise.resolve(),
      typeof loadAdminStats === 'function' ? loadAdminStats() : Promise.resolve(),
    ]);
  } catch (err) {
    alert(`ลบรายการไม่สำเร็จ: ${err.message}`);
  }
}

async function loadAdminBlocks() {
  const sid = $('blockShowtimeSelect').value || 'SHOW1';
  await fetchSeatMap(sid);
  renderSeatMapGrid($('adminBlockSeatMap'), true);
  if (IS_SANDBOX) {
    state.adminBlocks = loadSandboxStore().bookings.filter((b) => b.showtime_id === sid && b.block_type && b.status === 'PAID');
  } else {
    const { data } = await apiFetch(`/api/admin/blocks?showtime_id=${encodeURIComponent(sid)}`);
    state.adminBlocks = data.blocks || [];
  }
  $('activeBlocksList').innerHTML = state.adminBlocks.map((b) => `
    <div class="rounded-xl border border-gold/30 bg-ivory p-3 space-y-2">
      <div class="flex justify-between font-bold">
        <span class="${b.block_type === 'VIP' ? 'text-purple-700' : 'text-sky-700'}">${b.block_type} • ${esc(b.booking_code)}</span>
        <span>${fmtBaht(b.total_amount)}</span>
      </div>
      <div>${esc(b.buyer_name || b.block_label || '-')} | ที่นั่ง: ${(b.seats || []).join(', ')}</div>
      <div class="flex gap-2">
        <button type="button" data-block-ticket="${esc(b.booking_code)}" class="rounded bg-crimson px-2.5 py-1 text-goldBright">ดูตั๋ว PNG</button>
        <button type="button" data-release-block="${esc(b.id)}" class="rounded border border-red-300 bg-white px-2.5 py-1 text-red-700">ปลดบล็อกคืนผัง</button>
      </div>
    </div>`).join('') || '<p class="text-stone-400">ยังไม่มีรายการบล็อกในรอบนี้</p>';

  $('activeBlocksList').querySelectorAll('[data-block-ticket]').forEach((btn) => btn.addEventListener('click', () => {
    const found = state.adminBlocks.find((x) => x.booking_code === btn.dataset.blockTicket);
    if (found) openTicketCard(found);
  }));
  $('activeBlocksList').querySelectorAll('[data-release-block]').forEach((btn) => btn.addEventListener('click', async () => {
    if (IS_SANDBOX) {
      const store = loadSandboxStore();
      const idx = store.bookings.findIndex((x) => x.id === btn.dataset.releaseBlock);
      if (idx >= 0) store.bookings[idx].status = 'RELEASED';
      saveSandboxPatch({ bookings: store.bookings });
    } else {
      await apiFetch('/api/admin/blocks/release', { method: 'POST', body: JSON.stringify({ booking_id: btn.dataset.releaseBlock }) });
    }
    loadAdminBlocks();
  }));
}

// ===== Staff QR Scanner =====
async function loadAdminStats() {
  if (IS_SANDBOX) {
    const paid = loadSandboxStore().bookings.filter((b) => b.status === 'PAID');
    const ci = paid.filter((b) => b.checked_in_at).length;
    $('statTotalPaid').textContent = paid.length;
    $('statCheckedIn').textContent = ci;
    $('statRemaining').textContent = Math.max(0, paid.length - ci);
    return;
  }
  try {
    const { data } = await apiFetch(`/api/staff/stats?showtime_id=${encodeURIComponent(state.selectedShowtimeId)}`);
    $('statTotalPaid').textContent = data.total_paid ?? 0;
    $('statCheckedIn').textContent = data.checked_in ?? 0;
    $('statRemaining').textContent = data.remaining ?? 0;
  } catch (_) {}
}

async function startScanner() {
  stopScanner();
  try {
    state.scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: state.scanFacing } });
    $('scannerVideo').srcObject = state.scanStream;
    await $('scannerVideo').play();
    state.scanPaused = false;
    const loop = () => {
      if (!state.scanStream) return;
      if (!state.scanPaused) {
        const v = $('scannerVideo');
        const c = $('scannerCanvas');
        if (v.readyState === 4) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d');
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = window.jsQR ? jsQR(img.data, img.width, img.height) : null;
          if (code && code.data) {
            state.scanPaused = true;
            performCheckin({ qr_token: code.data });
          }
        }
      }
      state.scanRaf = requestAnimationFrame(loop);
    };
    loop();
  } catch (_) {
    alert('ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องหรือใช้ช่องกรอกรหัสด้านข้าง');
  }
}

function stopScanner() {
  if (state.scanRaf) cancelAnimationFrame(state.scanRaf);
  if (state.scanStream) state.scanStream.getTracks().forEach((t) => t.stop());
  state.scanStream = null;
}

async function performCheckin({ qr_token, booking_code }) {
  let ok = false;
  let title = 'ไม่สามารถเข้างานได้';
  let detail = '';
  let normCode = (booking_code || '').trim().toUpperCase();
  if (normCode && !normCode.startsWith('NN35-')) normCode = `NN35-${normCode}`;
  try {
    if (IS_SANDBOX) {
      const store = loadSandboxStore();
      const code = normCode || String(qr_token || '').replace('SANDBOX.', '');
      const item = store.bookings.find((b) => b.booking_code === code);
      if (!item) throw new Error(`ไม่พบรหัส ${code}`);
      if (item.status !== 'PAID') throw new Error(`สถานะยังไม่ชำระเงิน (${item.status})`);
      if (item.checked_in_at) throw new Error(`ตั๋วถูกสแกนแล้วโดย ${item.checked_in_by}`);
      item.checked_in_at = new Date().toISOString();
      item.checked_in_by = state.adminUser?.email || 'staff';
      saveSandboxPatch({ bookings: store.bookings });
      ok = true;
      title = 'เช็กอินสำเร็จ!';
      detail = `${item.buyer_name || item.booking_code} • ที่นั่ง ${item.seats.join(', ')}`;
    } else {
      const { data } = await apiFetch('/api/staff/checkin', { method: 'POST', body: JSON.stringify({ qr_token, booking_code: normCode }) });
      ok = !!data.ok;
      title = data.ok ? 'เช็กอินสำเร็จ!' : (data.status === 'ALREADY_USED' ? 'ตั๋วถูกใช้ไปแล้ว!' : 'ไม่พบตั๋ว / ไม่ถูกต้อง');
      detail = data.message || '';
    }
  } catch (err) {
    detail = err.message;
  }

  const ov = $('scanResultOverlay');
  ov.className = `fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 text-white text-center cursor-pointer ${ok ? 'bg-emerald-700' : 'bg-red-700'}`;
  $('scanResultIcon').textContent = ok ? '✓' : '✕';
  $('scanResultTitle').textContent = title;
  $('scanResultDetail').textContent = detail;
  loadAdminStats();
}

function dismissScanOverlay() {
  $('scanResultOverlay').classList.add('hidden');
  state.scanPaused = false;
}

// ===== Wire Events on DOMContentLoaded =====
document.addEventListener('DOMContentLoaded', () => {
  try { mountSvgLogos(); } catch (e) { console.error(e); }
  try { initCurtainIntro(); } catch (e) { console.error(e); }
  try { renderAllDynamicViews(); } catch (e) { console.error(e); }
  syncConfigAndClock().then(() => {
    if (IS_SANDBOX) fetchSeatMap(state.selectedShowtimeId);
    startCountdownLoop();
  }).catch((e) => {
    console.error(e);
    try { renderSeatMapGrid($('publicSeatMap'), false); } catch (_) {}
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncConfigAndClock();
  });
  setInterval(syncConfigAndClock, 5 * 60 * 1000);

  document.querySelectorAll('[data-close-modal]').forEach((b) => {
    b.addEventListener('click', () => $(b.dataset.closeModal).classList.add('hidden'));
  });

  $('zoomInBtn').addEventListener('click', () => {
    state.zoom = Math.min(1.5, state.zoom + 0.15);
    $('seatMapZoomContainer').style.transform = `scale(${state.zoom})`;
    $('zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  });
  $('zoomOutBtn').addEventListener('click', () => {
    state.zoom = Math.max(0.65, state.zoom - 0.15);
    $('seatMapZoomContainer').style.transform = `scale(${state.zoom})`;
    $('zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
  });

  $('bookingForm').addEventListener('submit', handleBookingSubmit);
  $('submitSlipBtn').addEventListener('click', handleSlipSubmit);
  $('copyPromptPayBtn').addEventListener('click', () => {
    navigator.clipboard?.writeText($('payPromptPayAccount').textContent);
  });
  $('viewTicketFromPayBtn').addEventListener('click', () => {
    if (state.activeBooking) openTicketCard(state.activeBooking.booking);
  });

  const openLookup = () => $('lookupModal').classList.remove('hidden');
  $('openCheckBookingBtn').addEventListener('click', openLookup);
  $('heroCheckBtn').addEventListener('click', openLookup);
  $('lookupSubmitBtn').addEventListener('click', async () => {
    let code = $('lookupCodeInput').value.trim().toUpperCase();
    if (code && !code.startsWith('NN35-')) code = `NN35-${code}`;
    if (!code) return;
    if (IS_SANDBOX) {
      const b = loadSandboxStore().bookings.find((x) => x.booking_code === code);
      if (!b) return ($('lookupResult').textContent = 'ไม่พบรหัสการจองนี้');
      $('lookupModal').classList.add('hidden');
      if (b.status === 'PAID') openTicketCard(b);
      else openPaymentModal(b, {
        mode: state.promptpay.mode,
        account_name: state.promptpay.account_name,
        account_display: state.promptpay.account_value,
        payload: buildPromptPayPayload(state.promptpay.account_type, state.promptpay.account_value, b.total_amount),
        qr_image_url: state.promptpay.qr_image_data_url,
      });
    } else {
      try {
        const { data } = await apiFetch(`/api/bookings/${encodeURIComponent(code)}/status`);
        $('lookupModal').classList.add('hidden');
        if (data.booking.status === 'PAID') openTicketCard(data.booking);
        else openPaymentModal(data.booking, data.promptpay);
      } catch (e) {
        $('lookupResult').textContent = e.message;
      }
    }
  });

  // Secret 5-tap trigger on "THEATER by NourNeer 35"
  let taps = 0;
  let tapTimer = null;
  $('secretAdminTrigger').addEventListener('click', () => {
    taps++;
    clearTimeout(tapTimer);
    if (taps >= 5) {
      taps = 0;
      openAdminLoginModal();
      return;
    }
    tapTimer = setTimeout(() => { taps = 0; }, 2200);
  });

  $('adminEmail').addEventListener('input', updatePasswordHint);
  $('toggleAdminPwdBtn').addEventListener('click', () => {
    const inp = $('adminPassword');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });
  $('adminLoginForm').addEventListener('submit', handleAdminLogin);
  $('adminLogoutBtn').addEventListener('click', () => {
    stopScanner();
    state.adminToken = '';
    state.adminUser = null;
    sessionStorage.removeItem('nn35_admin_token');
    sessionStorage.removeItem('nn35_admin_user');
    $('adminDashboard').classList.add('hidden');
  });
  document.querySelectorAll('.admin-tab').forEach((b) => {
    b.addEventListener('click', () => switchAdminTab(b.dataset.tab));
  });

  // Scanner controls
  $('startScanBtn').addEventListener('click', startScanner);
  $('stopScanBtn').addEventListener('click', stopScanner);
  $('switchCamBtn').addEventListener('click', () => {
    state.scanFacing = state.scanFacing === 'environment' ? 'user' : 'environment';
    if (state.scanStream) startScanner();
  });
  $('manualCheckinBtn').addEventListener('click', () => {
    performCheckin({ booking_code: $('manualTicketInput').value });
  });
  $('scanResultOverlay').addEventListener('click', dismissScanOverlay);
  document.addEventListener('keydown', (e) => {
    if (!$('scanResultOverlay').classList.contains('hidden') && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      dismissScanOverlay();
    }
  });

  // Orders
  $('orderFilterStatus').addEventListener('change', loadAdminOrders);
  $('refreshOrdersBtn').addEventListener('click', loadAdminOrders);
  $('exportCsvBtn').addEventListener('click', () => {
    const rows = [['code', 'name', 'email', 'showtime', 'seats', 'total', 'status']];
    for (const o of state.adminOrders) {
      rows.push([o.booking_code, o.buyer_name || o.block_label || '', o.buyer_email || '', o.showtime_id, (o.seats || []).join('|'), o.total_amount, o.status]);
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'nn35_orders.csv';
    a.click();
  });

  // Blocks
  $('blockShowtimeSelect').addEventListener('change', () => {
    state.blockSelectedSeats = [];
    loadAdminBlocks();
  });
  document.querySelectorAll('[data-select-row]').forEach((b) => {
    b.addEventListener('click', () => {
      const r = ROW_SPECS.find((x) => x.row === b.dataset.selectRow);
      if (!r || r.closed) return;
      for (let i = 0; i < r.count; i++) {
        const sno = r.start + i;
        if (!state.seatMapData[sno] && !state.blockSelectedSeats.includes(sno)) state.blockSelectedSeats.push(sno);
      }
      renderSeatMapGrid($('adminBlockSeatMap'), true);
    });
  });
  $('createBlockBtn').addEventListener('click', async () => {
    if (!state.blockSelectedSeats.length) return alert('กรุณาเลือกที่นั่งที่จะบล็อกก่อนครับ');
    const sid = $('blockShowtimeSelect').value;
    const btype = $('blockTypeSelect').value;
    const label = $('blockLabelInput').value.trim() || btype;
    if (IS_SANDBOX) {
      const pInfo = computePromoStatus(state.promo, serverNowMs());
      const total = btype === 'VIP'
        ? 0
        : state.blockSelectedSeats.reduce((acc, s) => acc + (pInfo.active ? pInfo.prices[seatZone(s)] : ZONES[seatZone(s)].base_price), 0);
      const code = `NN35-${btype[0]}${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      const store = loadSandboxStore();
      store.bookings.unshift({
        id: code,
        booking_code: code,
        showtime_id: sid,
        seats: [...state.blockSelectedSeats],
        buyer_name: label,
        block_label: label,
        block_type: btype,
        status: 'PAID',
        total_amount: total,
        ticket_qr_token: `SANDBOX.${code}`,
      });
      saveSandboxPatch({ bookings: store.bookings });
    } else {
      await apiFetch('/api/admin/blocks', {
        method: 'POST',
        body: JSON.stringify({ showtime_id: sid, seats: state.blockSelectedSeats, block_type: btype, label }),
      });
    }
    state.blockSelectedSeats = [];
    $('blockLabelInput').value = '';
    loadAdminBlocks();
  });

  // Promo controls
  document.querySelectorAll('input[name="promoMode"]').forEach((r) => r.addEventListener('change', syncPromoModeFields));
  [
    'promoEnabledInput', 'promoPriceSuite', 'promoPriceKing', 'promoPriceQueen',
    'promoFlatPrice', 'promoDiscountAmt', 'promoStartInput', 'promoEndInput',
    'promoBadgeInput', 'promoTitleInput', 'promoSubtitleInput',
  ].forEach((id) => $(id).addEventListener('input', updatePromoPreview));

  document.querySelectorAll('.promo-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const days = Number(btn.dataset.presetDays);
      const now = serverNowMs();
      $('promoEnabledInput').checked = true;
      $('promoStartInput').value = isoToBangkokInput(new Date(now).toISOString());
      $('promoEndInput').value = isoToBangkokInput(new Date(now + days * 86400000).toISOString());
      updatePromoPreview();
    });
  });
  $('savePromoBtn').addEventListener('click', savePromoConfig);
  $('disablePromoNowBtn').addEventListener('click', disablePromoNow);

  // Showtimes & PromptPay
  $('saveShowtimesBtn').addEventListener('click', saveShowtimesConfig);
  document.querySelectorAll('input[name="ppMode"]').forEach((r) => {
    r.addEventListener('change', () => {
      syncPromptPayModeUI();
      renderPromptPayPreview();
    });
  });
  ['ppAccountType', 'ppAccountValue', 'ppAccountName'].forEach((id) => $(id).addEventListener('input', renderPromptPayPreview));
  $('ppImageFile').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      state.promptpay.qr_image_data_url = r.result;
      renderPromptPayPreview();
    };
    r.readAsDataURL(f);
  });
  $('savePromptPayBtn').addEventListener('click', savePromptPayConfig);
});
