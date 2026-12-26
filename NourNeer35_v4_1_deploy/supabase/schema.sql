-- NourNeer 35 | Supabase PostgreSQL Schema
create extension if not exists "pgcrypto";

create table if not exists public.showtimes (
  id text primary key,
  date_label text not null,
  round_label text not null,
  time_label text not null,
  sort_order integer not null default 0
);

create table if not exists public.site_config (
  key text primary key,
  value_json jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text unique not null,
  showtime_id text not null references public.showtimes(id),
  buyer_name text,
  buyer_phone text,
  buyer_email text,
  faculty text,
  block_type text,
  block_label text,
  status text not null default 'PENDING_PAYMENT',
  base_total integer not null default 0,
  discount_total integer not null default 0,
  total_amount integer not null default 0,
  promo_snapshot_json jsonb,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  slip_hash text,
  slip_data_url text,
  amount_detected integer,
  ticket_qr_token text,
  checked_in_at timestamptz,
  checked_in_by text,
  email_sent_at timestamptz
);

create table if not exists public.booking_seats (
  id bigserial primary key,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  showtime_id text not null references public.showtimes(id),
  seat_no integer not null,
  zone_code text not null,
  price integer not null,
  unique (showtime_id, seat_no)
);

create index if not exists idx_booking_seats_showtime on public.booking_seats(showtime_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_bookings_slip_hash on public.bookings(slip_hash);

-- ปิด RLS บนตารางหลักชั่วคราวหรือให้เข้าถึงผ่าน Service Role Key ของ Cloudflare Worker เท่านั้น
alter table public.showtimes enable row level security;
alter table public.site_config enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_seats enable row level security;

insert into public.showtimes (id, date_label, round_label, time_label, sort_order) values
  ('SHOW1', 'ศุกร์ที่ 19 กุมภาพันธ์ 2570',  'รอบที่ 1', '13:30 – 15:30 น.', 1),
  ('SHOW2', 'ศุกร์ที่ 19 กุมภาพันธ์ 2570',  'รอบที่ 2', '18:00 – 20:00 น.', 2),
  ('SHOW3', 'เสาร์ที่ 20 กุมภาพันธ์ 2570',  'รอบที่ 3', '13:30 – 15:30 น.', 3),
  ('SHOW4', 'เสาร์ที่ 20 กุมภาพันธ์ 2570',  'รอบที่ 4', '18:00 – 20:00 น.', 4),
  ('SHOW5', 'อาทิตย์ที่ 21 กุมภาพันธ์ 2570', 'รอบที่ 5', '13:30 – 15:30 น.', 5),
  ('SHOW6', 'อาทิตย์ที่ 21 กุมภาพันธ์ 2570', 'รอบที่ 6', '18:00 – 20:00 น.', 6)
on conflict (id) do nothing;

insert into public.site_config (key, value_json) values
  ('promo', '{"enabled":false,"mode":"custom_zone","badge":"EARLY BIRD","title":"ลดราคาพิเศษช่วงเปิดจอง","subtitle":"ลดราคารอบแรก รีบจองก่อนหมดเวลา","start_at":"","end_at":"","custom_prices":{"SUITE":169,"KING":149,"QUEEN":129},"flat_price":129,"discount_amount":30}'::jsonb),
  ('promptpay', '{"mode":"DYNAMIC","account_type":"PHONE","account_value":"0812345678","account_name":"NourNeer 35 KKU Engineering","qr_image_data_url":""}'::jsonb)
on conflict (key) do nothing;
