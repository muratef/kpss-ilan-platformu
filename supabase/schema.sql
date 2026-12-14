-- KPSS Kamu İlan Platformu — Supabase Veritabanı Şeması (1. Aşama)

create extension if not exists pgcrypto;

create table if not exists public.ilanlar (
  id uuid primary key default gen_random_uuid(),
  kurum_adi text not null,
  baslik text not null,
  egitim_duzeyi text check (
    egitim_duzeyi is null
    or egitim_duzeyi in ('Ortaöğretim', 'Ön Lisans', 'Lisans', 'Karma')
  ),
  puan_turu text,
  taban_puan numeric(5, 2),
  nitelik_kodlari text[] not null default '{}',
  sehir text,
  son_basvuru_tarihi date,
  kaynak text not null default 'SBB Kamu İlan',
  kaynak_url text not null,
  ilan_hash text unique,
  ham_metin text,
  olusturulma_tarihi timestamptz not null default now()
);

-- 2. Aşama: Akıllı zenginleştirme sütunları (mevcut tabloyla uyumlu ekleme)
alter table public.ilanlar add column if not exists kadro_unvani text;
alter table public.ilanlar add column if not exists mezuniyet_bolumleri text[] not null default '{}';

-- 3. Aşama: SBB oturum linki yerine kararlı tekilleştirme anahtarı ve çoklu kaynak
alter table public.ilanlar add column if not exists ilan_hash text;
alter table public.ilanlar add column if not exists kaynak text not null default 'SBB Kamu İlan';
alter table public.ilanlar drop constraint if exists ilanlar_kaynak_url_key;
create unique index if not exists idx_ilanlar_ilan_hash
  on public.ilanlar (ilan_hash);
create index if not exists idx_ilanlar_kaynak
  on public.ilanlar (kaynak);

-- Sık kullanılan filtreleme ve sıralama alanları için indeksler
create index if not exists idx_ilanlar_son_basvuru_tarihi
  on public.ilanlar (son_basvuru_tarihi desc);

create index if not exists idx_ilanlar_egitim_duzeyi
  on public.ilanlar (egitim_duzeyi);

create index if not exists idx_ilanlar_puan_turu
  on public.ilanlar (puan_turu);

create index if not exists idx_ilanlar_sehir
  on public.ilanlar (sehir);

create index if not exists idx_ilanlar_nitelik_kodlari
  on public.ilanlar using gin (nitelik_kodlari);

create index if not exists idx_ilanlar_mezuniyet_bolumleri
  on public.ilanlar using gin (mezuniyet_bolumleri);

-- Row Level Security (RLS)
alter table public.ilanlar enable row level security;

drop policy if exists "Herkese acik ilan okuma" on public.ilanlar;
create policy "Herkese acik ilan okuma"
  on public.ilanlar
  for select
  to anon, authenticated
  using (true);
