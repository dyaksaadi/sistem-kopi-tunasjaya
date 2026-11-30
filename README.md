# Sistem Informasi SCM & Peramalan Komoditas Kopi — UD. Tunas Jaya

Deliverable UTS Supply Chain Management Kelompok 8. Spesifikasi lengkap: [`docs/PRD.md`](docs/PRD.md) (PRD v1.0 MVP). Gaya tampilan: [`docs/DESIGN.md`](docs/DESIGN.md). Pelacakan kebutuhan: [`docs/TRACEABILITY.md`](docs/TRACEABILITY.md). Pertanyaan & asumsi: [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md).

## Instalasi & Menjalankan

```bash
npm install
cp .env.example .env            # isi DATABASE_URL, DIRECT_URL, OWNER_PASSWORD, ADMIN_PASSWORD
npx prisma migrate deploy       # terapkan migrasi ke Neon
npm run seed                    # isi data dummy (butuh OWNER_PASSWORD & ADMIN_PASSWORD, min. 8 karakter)
npm run dev                     # http://localhost:3000
```

Perintah lain:

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | server pengembangan |
| `npm test` | unit test logika murni (tanpa koneksi database) |
| `npx tsc --noEmit` | type-check TypeScript |
| `npm run build` | `prisma generate` + build produksi |
| `npm run seed` | reset & isi ulang data dummy (menolak di production) |
| `npm run migrate` | buat/terapkan migrasi Prisma (`prisma migrate dev`) |

## Setup Neon (PostgreSQL)

- Provider Prisma `postgresql`, serverless Neon. Skema `prisma/schema.prisma`, migrasi `prisma/migrations/` (memakai `prisma migrate`, bukan `db push`).
- **`DATABASE_URL`** (pooled, host berakhiran `-pooler`) untuk query aplikasi. **`DIRECT_URL`** (direct, tanpa `-pooler`) untuk `prisma migrate` dan seed. Keduanya `sslmode=require`.
- Uang dan kuantitas kg bertipe `Decimal`; tanggal `DateTime` disimpan UTC, ditampilkan WIB (Asia/Jakarta). Format Rupiah `Rp 1.234.567`; tanggal bahasa Indonesia.

## Environment Variables

Lihat `.env.example`. `.env` ada di `.gitignore`. Tidak ada connection string atau password di kode, log, atau dokumen ini.

| Variabel | Keterangan |
| :--- | :--- |
| `DATABASE_URL` | Koneksi pooled Neon, `sslmode=require`. |
| `DIRECT_URL` | Koneksi direct Neon, `sslmode=require`. |
| `OWNER_PASSWORD` | (wajib) password akun Owner saat seed, min. 8 karakter. Tidak ada default. |
| `ADMIN_PASSWORD` | (wajib) password akun Admin saat seed, min. 8 karakter. Tidak ada default. |
| `NODE_ENV` / `APP_ENV` | Seed menolak jalan di production; hanya `development`/`demo`/`test`. |
| `COMMODITY_PRICE_API_KEY` | (opsional) kunci adapter API harga komoditas. Tanpa ini aplikasi tetap berfungsi penuh (input manual/CSV). |

Akun seed: username `owner` (Owner) dan `admin` (Admin); password dari env di atas.

## Seed & Reset data demo

`npm run seed` menghapus semua data lalu mengisi **DATA DUMMY** (ditandai di UI). Data: 1 Owner + 1 Admin, 5 petani, 2 PT, ±90 hari harga acuan Robusta, transaksi pembelian/proses/penjualan, ±8 minggu penjualan Kopi Ndeso A/B, musim panen, stok kemasan, batas minimum, pengaturan awal. Untuk demo aman ada skrip reset (lihat `docs/DEMO.md`, ditolak di production).

## Format CSV

Kolom jelas, UTF-8, kompatibel Google Sheets. Template unduhan tersedia di halaman Import/Export dan `/api/export`. **Harga acuan** (`date,price`, opsional `unit`): header `date,price`, tanggal `YYYY-MM-DD` atau `DD/MM/YYYY`, angka desimal titik atau koma, satu harga per tanggal (upsert, tidak dobel), tolak harga ≤ 0, tanggal masa depan, baris ambigu.

```csv
date,price
2026-11-01,48500
```

Jenis transaksi CSV: PEMBELIAN, PROSES, PENJUALAN_GB, PRODUKSI_BUBUK, PENJUALAN_BUBUK. Header wajib persis.

## Rumus

Semua rumus di `src/lib/forecast/` (fungsi murni, diuji). Tidak ada pembulatan di tengah perhitungan (pembulatan hanya di tampilan).

- **Single Exponential Smoothing (SES)**: `F(1)=A(1); F(t+1)=F(t)+α(A(t)−F(t))`. α aktif dari Setting (default 0,3). Horizon 30/60/90 hari dari SES bernilai konstan (satu langkah diulang) — indikasi tren, bukan kepastian. **Ramalan minimal 10 titik harga**; kurang = "Data belum cukup".
- **Naive**: `F(t+1)=A(t)`.
- **Moving Average (MA)**: `F(t+1)=(A(t)+A(t-1)+…+A(t-n+1))/n`, n=3/5/7. Periode tanpa penjualan = 0; periode tanpa ramalan (n awal) tidak dihitung. n hanya ditawarkan jika data ≥ n+1. Grade A & B terpisah; agregasi mingguan (awal minggu = Senin).
- **MAPE**: `mean(|(A−F)/A|)×100`, abaikan A=0, tampilkan jumlah titik; **null** bila tidak ada titik valid ("Data belum cukup"). **Titik pertama SES (F(1)=A(1)) dikeluarkan** (opsional `skipFirst`, MA=n). SES & Naive ditampilkan pada rentang titik yang sama.
- **Weighted average cost**: `harga_pokok_baru = (Q1·P1 + Q2·P2)/(Q1+Q2)`. Susut menaikkan harga pokok per kg; penjualan tidak mengubah rata-rata.
- **Konversi harga acuan** (satuan kerja Rp/kg): RP_KG = as-is; USD_TON = `price×usd_to_idr_rate/1000`. Kurs belum diisi → "Kurs belum diatur".
- **Konversi kebutuhan**: kg green bean = kg bubuk ÷ rendemen (default 0,85); Grade B hanya (1 − porsi jagung) bagian kopi (default 30%).
- **Tren**: Naik/Turun/Stabil vs ambang tren (default 2%). **Risiko margin**: harga terkini vs harga beli rata-rata tertimbang + margin minimum (default 5%); Aman/Waspada/Bahaya; potensi untung/rugi Rp & %.
- **Label akurasi**: MAPE <10% sangat baik; 10–20% cukup; >20% perlu disesuaikan; null = "Data belum cukup". **Kalibrasi**: grid search α=0,1…0,9 (step 0,1) SES & n=3/5/7 MA; seri pilih α/n lebih kecil; ≥10 titik; catatan parameter & MAPE sama (optimis). Rekomendasi berbasis aturan (3×3×4 kombinasi), default aman, "Keputusan akhir tetap di tangan pemilik usaha."
- **MAPE aktif (Dashboard)**: MAPE SES harga dengan α aktif + rentang tanggal. MAPE MA per grade hanya di halaman Akurasi.

## Asumsi

Semua angka bisnis ditandai **ASUMSI** sampai konfirmasi pemilik usaha (rasio konversi 0,85, porsi jagung Grade B 30%, kurs, ambang tren 2%, margin minimum 5%, ambang amber/red 1,2×, α 0,3, awal minggu Senin, titik pertama SES dikeluarkan, dll.). Lihat `docs/OPEN_QUESTIONS.md`.

## Batasan sistem (MVP)

Tanpa IoT, tanpa ARIMA/LSTM/K-means/ABC, tanpa POS/PPN/kas/WhatsApp API/DB offline. Hanya CSV + `wa.me`. Peramalan hanya harga acuan London Robusta & permintaan Kopi Ndeso (bukan model harga lokal). Kalibrasi hanya harga acuan (Modul 3). Rekomendasi indikatif. **Harga acuan London tidak sama dengan harga beli lokal; selisih/premium lokal tidak dimodelkan di MVP.** Halaman memakai data nyata; kurang = "Data belum cukup".

- **Pengaman Owner (403):** memakai `forbidden()` dari `next/navigation` yang menghasilkan HTTP 403, dengan `experimental.authInterrupts: true` di `next.config.ts`. Diuji pada **Next.js 16.4.6**. Jika versi Next.js dinaikkan, perilaku 403 harus diuji ulang.

## Traceability FR

| FR | Halaman | Service / Lib | Test |
| :--- | :--- | :--- | :--- |
| FR-1.1 | `/pembelian`, `/proses`, `/penjualan` | `purchases.ts`, `processes.ts`, `sales.ts`, `weightedAverage.ts` | `weightedAverage.test.ts`, `ledger.test.ts`, `void.integration.test.ts` |
| FR-1.2 | `/stok-kopi-ndeso`, `/penjualan` | `powder.ts`, `ledger.ts` | `powder.test.ts`, `ledger.test.ts` |
| FR-1.3 | `/riwayat-stok`, `/pengaturan` | `ledger.ts`, `alerts.ts`, `movements.ts` | `ledger.test.ts`, `alerts.test.ts` |
| FR-1.4 | `/import-export`, `/api/export`, `/harga-ramalan` | `importExport.ts`, `csv.ts`, `prices.ts` | `csv.test.ts` |
| FR-1.5 | `/musim-panen` | `harvest.ts`, `realizedKgInWindow` | `harvest.test.ts` |
| FR-2.1 | `/harga-ramalan` | `prices.ts`, `forecast.ts`, `conversion.ts`, `priceForecast.ts`, `priceApi.ts` | `conversion.test.ts`, `priceForecast.test.ts`, `formulas.test.ts` |
| FR-2.2 | `/ramalan-permintaan` | `forecast.ts`, `demand.ts` | `demand.test.ts` |
| FR-3.1 | `/akurasi`, `/dashboard` | `calculateMAPE`, `mapeLabel` | `formulas.test.ts`, `priceForecast.test.ts` |
| FR-3.2 | `/akurasi` | `calibration.ts`, `gridSearchSES`, `gridSearchMA` | `formulas.test.ts`, `recommendation.test.ts` |
| FR-3.3 | `/akurasi`, `/dashboard` | `classifyMape`, `mapeLabel` | `formulas.test.ts`, `recommendation.test.ts` |
| FR-3.4 | `/dashboard` | `recommend`, `dashboard` | `recommendation.test.ts` |

Detail lengkap: `docs/TRACEABILITY.md`.

## Peran

Admin: input data + lihat ramalan. Owner: semua + Dashboard + Akurasi + ubah parameter/ambang + ubah batas minimum + kurs/rasio + kalibrasi (ditolak di server untuk Admin). Login Owner → `/dashboard`, Admin → `/pembelian`. Banner **DATA DUMMY** bila data seed.

## Pengembangan lanjutan (di luar cakupan MVP)

Model harga lokal/premium London-lokal; MAPE MA per grade di kalibrasi harga; kalibrasi per grade; ARIMA/LSTM; void point-in-time penuh; adapter API harga nyata; offline; POS; multi-toko. Lihat `docs/OPEN_QUESTIONS.md`.