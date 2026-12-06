# KPSS Kamu İlan Platformu (MVP)

KPSS puanı ile personel alımı yapan kamu ilanlarını `kamuilan.sbb.gov.tr` üzerinden toplayıp ayrıştıran ve kullanıcı profiline göre filtreleyen web uygulaması iskeleti.

## Klasör Yapısı

- **`/web`**: Next.js 15 (App Router), TypeScript ve Tailwind CSS tabanlı arayüz projesi.
- **`/worker`**: `kamuilan.sbb.gov.tr` üzerindeki aktif ilanları tarayan, PDF detay metinlerini ayrıştıran ve KPSS dışı ilanları (akademik kadro, sürekli işçi vb.) eleyen Python 3 veri çekme modülü.
- **`/supabase`**: PostgreSQL `ilanlar` tablosu, indeksler ve RLS politikalarını içeren `schema.sql` dosyası.

## Kurulum ve Çalıştırma

### 1. Veritabanı (`/supabase`)
Supabase projenizde **SQL Editor** ekranını açıp `supabase/schema.sql` dosyasının içeriğini çalıştırın.

### 2. Python Veri Çekme Modülü (`/worker`)
Modül `uv` ile yönetilir:

```powershell
cd worker
uv sync
uv run python main.py
```

Çalıştırma sonrasında KPSS filtresinden geçen ilanlar `worker/sample_ilanlar.json` dosyasına yazılır ve konsola özet istatistikler basılır.

### 3. Web Arayüzü (`/web`)

```powershell
cd web
copy .env.local.example .env.local
npm install
npm run dev
```
