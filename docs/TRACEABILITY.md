# Traceability FR → Halaman/Endpoint → Service → Test

Format: `FR-x.x → halaman/endpoint → service → test`. Diperbarui setiap modul selesai.
Status: **Selesai** / **Sebagian** / **Belum** / **Selesai**. Modul 1 (FR-1.1 → FR-1.4 + FR-1.5) selesai per 2026-11-28.

## Status saat ini (per 2026-11-28, setelah setup + perbaikan 404)

| FR | Status | Bukti |
| :--- | :--- | :--- |
| Setup: skema DB Neon, migrasi, seed, auth/role, design tokens | **Selesai** | `prisma/migrations/20261128140810_init`, `prisma/seed.ts` OK, `src/lib/auth.ts`, `src/app/globals.css` |
| FR-2 (peran pengguna): login, session cookie, Admin ditolak halaman Owner di server | **Selesai** | `src/app/login/*` (Owner → `/dashboard`, Admin → `/pembelian`), `src/app/(app)/layout.tsx` (menu per peran), `src/components/nav-items.ts`, `requireRole('OWNER')` di `/pengaturan` & `/dashboard`; verifikasi HTTP via `scripts/verify-modul1.ps1` (Owner 200, Admin ditolak, tanpa login 307 → `/login`) |
| FR-1.1 Pembelian (tanggal, petani, tahap, kg, harga/kg, metode bayar) | **Selesai** | `src/app/(app)/pembelian/*`, `src/lib/services/purchases.ts`, `src/lib/inventory/weightedAverage.ts`; `npm test` 49/49; HTTP verify `scripts/verify-write.ps1` (valid + tolak input) LULUS |
| FR-1.1 Proses (masuk, keluar, susut kg & % otomatis, harga pokok baru) | **Selesai** | `src/app/(app)/proses/*`, `src/lib/services/processes.ts`, `calculateProcessShrinkage` |
| FR-1.1 Penjualan green bean ke PT (+ potongan timbangan) | **Selesai** | `src/app/(app)/penjualan/*`, `src/lib/services/sales.ts` (`createSaleGb`) |
| FR-1.1 Saldo per tahap + harga beli rata-rata tertimbang | **Selesai** | `src/lib/inventory/weightedAverage.ts` (`replayStock`), `src/lib/services/movements.ts`, `src/app/(app)/stok-green-bean/page.tsx` |
| FR-1.2 Stok Kopi Ndeso Grade A/B + kemasan + produksi bubuk | **Selesai** | `src/app/(app)/stok-kopi-ndeso/*`, `src/lib/services/powder.ts`, `src/lib/inventory/powder.ts` (`greenBeanNeeded`) |
| FR-1.3 Stock ledger masuk/keluar per tanggal + filter | **Selesai** | `src/app/(app)/riwayat-stok/page.tsx`, `src/lib/services/ledger.ts`, `src/lib/inventory/ledger.ts` (`buildLedger`, `buildStockEvents`) |
| FR-1.3 Peringatan batas minimum (amber/red) | **Selesai** | `src/lib/inventory/alerts.ts`, `src/lib/services/movements.ts` (`getLimits`), `src/app/(app)/pengaturan/*` (Owner-only) |
| FR-1.4 Import/Export CSV (UTF-8, header jelas, kompatibel Google Sheets) | **Selesai** | `src/app/(app)/import-export/*`, `src/lib/services/importExport.ts`, `src/lib/services/csv.ts`, `src/app/api/export/route.ts` |
| FR-1.4 Tombol `wa.me` (tanpa WhatsApp API) | **Selesai** | `src/lib/services/sales.ts` (`waMeLink`, `waMessageTemplate`), tab Penjualan bubuk |
| TAMBAHAN-2 Pembatalan transaksi (void) | **Selesai** | `voidPurchase`, `voidProcess`, `voidSaleGb`, `voidPowderSale`, `voidProduction` (services); server actions `void*Action`; `voidedAt/voidedBy/voidReason` (migrasi `add_void_fields`); tidak dihitung di saldo/ledger/ramalan; ditolak jika membuat stok minus |
| FR-1.5 (Musim Panen): tabel + realisasi vs target | **Selesai** | `src/app/(app)/musim-panen/*`, `src/lib/services/harvest.ts`, `src/lib/inventory/harvest.ts` (`realizedKgInWindow`) |
| FR-2.1 Peramalan harga (SES + Naive, horizon 30/60/90, tren, risiko margin, input harga manual/CSV, stub API) | **Selesai** | `src/app/(app)/harga-ramalan/*`, `src/lib/services/prices.ts`, `src/lib/services/forecast.ts`, `src/lib/services/priceApi.ts` (stub) |
| FR-2.2 Peramalan permintaan (MA n=3/5/7 per grade, stockout/penumpukan, konversi green bean) | **Selesai** | `src/app/(app)/ramalan-permintaan/page.tsx`, `src/lib/services/forecast.ts`, `src/lib/forecast/demand.ts` |
| FR-3.1/3.2/3.3 rumus murni (MAPE, grid search, label akurasi) | **Sebagian** | `src/lib/forecast/formulas.ts` + `formulas.test.ts`; **belum dipakai halaman/service** (Modul 3) |
| FR-3.4 | **Belum (sengaja)** | placeholder `src/app/(app)/dashboard/page.tsx` — dibangun di Modul 3 |

---

## Modul 1 (FR-1.1 → FR-1.4 + FR-1.5) — selesai (2026-11-28)

### Halaman per role
| URL | Isi | FR | Owner | Admin |
| :--- | :--- | :--- | :---: | :---: |
| `/pembelian` | form + tabel transaksi Pembelian (tanggal, petani, tahap, kg, harga/kg, metode bayar) | FR-1.1 | ✓ | ✓ |
| `/proses` | form + tabel transaksi Proses (masuk, keluar, susut kg & % otomatis, harga pokok baru) | FR-1.1 | ✓ | ✓ |
| `/penjualan` | tab Penjualan Green Bean ke PT (+ potongan timbangan) & tab Penjualan Kopi Ndeso (kanal toko/WA/ekspedisi, tombol `wa.me`) | FR-1.1, FR-1.2 | ✓ | ✓ |
| `/stok-green-bean` | saldo per tahap (basah → jemur → green bean), harga beli rata-rata tertimbang, peringatan batas minimum | FR-1.1, FR-1.3 | ✓ | ✓ |
| `/stok-kopi-ndeso` | saldo Grade A/B + stok kemasan, form Produksi bubuk, peringatan batas minimum | FR-1.2, FR-1.3 | ✓ | ✓ |
| `/riwayat-stok` | stock ledger: masuk/keluar per tanggal, filter item + rentang tanggal | FR-1.3 | ✓ | ✓ |
| `/musim-panen` | tabel Musim Panen + realisasi vs target | FR-1.5 | ✓ | ✓ |
| `/import-export` | import/export CSV (template unduhan, UTF-8, kompatibel Google Sheets) | FR-1.4 | ✓ | ✓ |
| `/pengaturan` | ubah Batas Minimum (reorder point) per item | FR-1.3 | ✓ | **ditolak di server** |
| `/dashboard` | placeholder (Modul 3) — tidak diubah | — | ✓ | ✓ |

- **Setelah login**: Admin → `/pembelian`, Owner → `/dashboard` (diubah di `src/app/login/actions.ts`).
- **Navigasi**: sidebar desktop / bottom-nav mobile dengan ikon lucide 16px hanya di menu; penanda menu aktif = **garis bawah + teks aksen** (bukan kotak outline); fokus keyboard hanya via `:focus-visible` (sudah ada di `globals.css`). Menu Admin: Pembelian, Proses, Penjualan, Stok Green Bean, Stok Kopi Ndeso & Kemasan, Riwayat Stok, Musim Panen, Import/Export. Owner: semua + Dashboard + Pengaturan.

### Tabel DB yang dipakai
`Supplier`, `CustomerPT`, `PurchaseTransaction`, `ProcessTransaction`, `SalesTransaction`, `PowderProduction`, `PowderSales`, `PackagingStock`, `StockLimit`, `HarvestTarget`, `Setting` (semua sudah ada di skema + terisi seed).

### Service yang dibuat (service layer, bukan di UI)
| Service | Isi | FR |
| :--- | :--- | :--- |
| `src/lib/services/movements.ts` | baca semua mutasi dari DB, batas minimum (StockLimit + PackagingStock.minLimit), pengaturan, penanda data dummy | FR-1.1, FR-1.3 |
| `src/lib/services/purchases.ts` | create/list pembelian, saldo per tahap + weighted average | FR-1.1 |
| `src/lib/services/processes.ts` | create/list proses, susut + harga pokok baru | FR-1.1 |
| `src/lib/services/sales.ts` | penjualan green bean ke PT & bubuk, `waMeLink`/`waMessageTemplate` | FR-1.1, FR-1.2, FR-1.4 |
| `src/lib/services/powder.ts` | produksi bubuk, saldo A/B, stok kemasan | FR-1.2 |
| `src/lib/services/ledger.ts` | agregasi masuk/keluar per tanggal + level alert amber/red | FR-1.3 |
| `src/lib/services/harvest.ts` | realisasi vs target musim panen | FR-1.5 |
| `src/lib/services/csv.ts` | parse/serialize CSV (Zod) | FR-1.4 |
| `src/lib/services/importExport.ts` | exportRows/exportCsv/importCsv/importRows (validasi stok berjalan) | FR-1.4 |

Server action per halaman (`src/app/(app)/<halaman>/actions.ts`), semua memanggil service; validasi Zod di server.

### Test yang ditulis (Vitest, fungsi murni tanpa DB)
| Test | Kasus | FR |
| :--- | :--- | :--- |
| `src/lib/inventory/weightedAverage.test.ts` | 100 kg @40.000 + 50 kg @46.000 → 150 kg @42.000; susut 500 kg @15.000 → 200 kg ⇒ Rp37.500/kg; penjualan tidak mengubah rata-rata | FR-1.1 |
| `src/lib/inventory/ledger.test.ts` (baru) | saldo Σ masuk − Σ keluar per tahap/bubuk/kemasan; level amber (≥1,2× batas) dan red (<1,0× batas); filter item & rentang tanggal | FR-1.1, FR-1.2, FR-1.3 |
| `src/lib/inventory/powder.test.ts` (diperluas) | saldo Grade A/B, rasio green bean → bubuk (`greenBeanNeeded`) | FR-1.2 |
| `src/lib/inventory/harvest.test.ts` (diperluas) | persentase pencapaian target, realisasi = kg pembelian dalam rentang | FR-1.5 |
| `src/lib/inventory/alerts.test.ts` | level OK/AMBER/RED berdasarkan batas minimum | FR-1.3 |

### Verifikasi akhir Modul 1 (lulus)
- `npm test` → 7 file / 49 test lulus (Vitest, tanpa DB).
- `npx tsc --noEmit` bersih.
- `npm run build` → lulus (semua route Modul 1 `ƒ` dinamis, `/api/export` `ƒ`).
- `scripts/verify-modul1.ps1` → SEMUA PEMERIKSAAN LULUS (Owner/Admin 200, Admin ditolak di `/pengaturan` & `/dashboard` dengan pesan khusus Owner + arahan halaman input, banner DATA DUMMY, menu per peran, menu aktif garis bawah, data nyata dari DB, export CSV 200 + 401 tanpa login).
- `scripts/verify-write.ps1` → SEMUA PEMERIKSAAN TULIS LULUS (simpan pembelian valid + tolak kg=0 + saldo 320 → 327 kg).
- DB dikembalikan ke data dummy (`npm run seed`) setelah pengujian tulis.
- **Berhenti sebelum Modul 2.**

---

## Modul 2: Peramalan Harga & Permintaan — selesai (2026-11-29)

### Halaman per role
| URL | Isi | FR | Owner | Admin |
| :--- | :--- | :--- | :---: | :---: |
| `/harga-ramalan` | Input harga acuan Robusta (form manual + upload CSV kolom `date,price` dengan pratinjau & laporan baris valid/ditolak); adapter API harga (stub, aktif hanya jika env var key ada); grafik aktual vs ramalan SES/Naive, horizon 30/60/90, tren, risiko margin; catatan cuaca/musim sebagai konteks | FR-2.1 | ✓ (ubah parameter/ambang) | ✓ (input harga & lihat ramalan) |
| `/ramalan-permintaan` | Moving Average n=3/5/7 per grade A & B, agregasi harian/mingguan; estimasi kebutuhan produksi & penjualan, kebutuhan green bean bulanan (rasio dari Pengaturan), peringatan stockout & penumpukan | FR-2.2 | ✓ | ✓ |

- **Setelah login**: tidak berubah (Owner → `/dashboard`, Admin → `/pembelian`).
- **Navigasi**: tambah menu "Harga & Ramalan" dan "Ramalan Permintaan" (keduanya untuk Owner & Admin). Ikon lucide 16px hanya di sidebar; aktif = teks aksen + penanda kiri 2px.
- **Catatan cuaca/musim**: input harian (tanggal, kondisi, catatan) ditampilkan sebagai konteks di grafik, tidak masuk rumus.

### Service & lib yang dibuat
| Service / Lib | Isi | FR |
| :--- | :--- | :--- |
| `src/lib/services/prices.ts` | create/list harga acuan Robusta, validasi Zod, urutan tanggal, upload CSV (`date,price`) | FR-2.1 |
| `src/lib/services/weather.ts` | catat/baca catatan cuaca/musim harian (konteks grafik) | FR-2.1 |
| `src/lib/services/forecast.ts` | hitung SES/Naive/MAPE/tren/risiko margin untuk harga; MA permintaan A/B, kebutuhan GB bulanan, stockout/penumpukan | FR-2.1, FR-2.2 |
| `src/lib/forecast/formulas.ts` (sudah ada, dipakai) | `calculateSES`, `calculateNaive`, `calculateMA`, `calculateMAPE`, `determineTrend`, `classifyMarginRisk`, `calculateMovingAverage` | FR-2.1, FR-2.2 |
| `src/lib/services/recommendation.ts` | **belum** (Modul 3) | — |

- **Adapter API harga**: interface/stub di `src/lib/services/priceApi.ts`, aktif hanya jika env var key ada; aplikasi berfungsi penuh tanpa API.
- **Parameter & ambang** (Owner-only, di `/pengaturan`): ambang tren default 2%, margin minimum default 5%, rasio green bean→bubuk default 0,85 (semua ditandai ASUMSI, dari tabel `Setting`).

### Test yang akan ditulis (Vitest, fungsi murni tanpa DB)
| Test | Kasus | FR |
| :--- | :--- | :--- |
| `src/lib/forecast/formulas.test.ts` (diperluas) | SES contoh manual α=0,3 (F(1)=A(1), F(t+1)=F(t)+α(A(t)−F(t))); Naive; MAPE abaikan A=0 + jumlah titik | FR-2.1 |
| `src/lib/forecast/formulas.test.ts` (diperluas) | MA n=3 contoh manual; agregasi harian/mingguan | FR-2.2 |
| `src/lib/services/prices.test.ts` | validasi Zod harga, urutan tanggal, parse CSV `date,price` | FR-2.1 |
| `src/lib/services/forecast.test.ts` | tren Naik/Turun/Stabil berdasarkan ambang; risiko Aman/Waspada/Bahaya + potensi untung/rugi Rp; "Data belum cukup" jika <10 titik; stockout/penumpukan | FR-2.1, FR-2.2 |

### Aturan Modul 2
- Semua rumus di `/lib/forecast/` (fungsi murni) dengan unit test berisi contoh hitung manual; rumus sama persis dengan PRD.
- Tidak mengarang angka: ambang & rasio dari tabel `Setting`.
- Admin boleh input harga & melihat ramalan; hanya Owner mengubah parameter/ambang (ditolak di server).
- Ikuti `docs/DESIGN.md`. Tidak ada ID "FR-x.x" di teks UI. Label bahasa Indonesia.
- **Tidak** membuat halaman Akurasi (grid search, riwayat kalibrasi) dan Dashboard — itu Modul 3.

### Verifikasi akhir Modul 2 (lulus)
- `npm test` → 9 file / 67 test lulus (Vitest, tanpa DB) — termasuk conversion, demand, formulas edge cases.
- `npx tsc --noEmit` bersih.
- `npm run build` → lulus (route `/harga-ramalan` & `/ramalan-permintaan` `ƒ` dinamis).
- HTTP: `/harga-ramalan` & `/ramalan-permintaan` → 200 (Owner & Admin); write path upsert (valid, upsert, tolak USD tanpa kurs, tolak masa depan, tolak harga ≤ 0) LULUS.
- DB dikembalikan ke data dummy (`npm run seed`).
- **Berhenti sebelum Modul 3.**

### Status baris (per 2026-11-29, setelah implementasi)
| FR | Status |
| :--- | :--- |
| FR-2.1 Peramalan harga (SES + Naive, horizon 30/60/90, tren, risiko margin, input harga manual/CSV, stub API) | **Selesai** |
| FR-2.2 Moving Average permintaan Grade A/B, n=3/5/7, rasio konversi, peringatan stockout | **Selesai** |

## Modul 3: Akurasi & Dukungan Keputusan � selesai

### Halaman per role
| URL | Isi | FR | Owner | Admin |
| :--- | :--- | :--- | :---: | :---: |
| `/akurasi` | MAPE otomatis untuk SES, Naive, MA (abaikan A=0, jumlah titik, rentang tanggal); tombol "Kalibrasi ulang" (grid search alpha=0,1..0,9 step 0,1 untuk SES, n=3/5/7 untuk MA); tabel semua hasil uji dengan tanda parameter MAPE terkecil (seri: pilih alpha/n lebih kecil); simpan sebagai pengaturan aktif (Owner bisa override manual); riwayat kalibrasi (tanggal, metode, parameter, MAPE, jumlah titik, pelaksana); grafik tren MAPE antar kalibrasi; label akurasi (<10% sangat baik, 10-20% cukup, >20% perlu disesuaikan); peringatan berkala bila MAPE aktif >10% atau >20% | FR-3.1, FR-3.2, FR-3.3 | ? | ditolak di server |
| `/dashboard` | Satu halaman: baris angka ringkas (stok kopi basah/jemur/green bean, bubuk A/B, kemasan, harga beli rata-rata, harga acuan terkini, potensi untung/rugi Rp & %, tren, status risiko, MAPE aktif + label); grafik harga aktual vs ramalan SES (horizon 30/60/90); estimasi kebutuhan produksi bubuk per grade + green bean bulanan; daftar peringatan aktif (tabel); panel rekomendasi berbasis aturan + "Keputusan akhir tetap di tangan pemilik usaha." | FR-3.4 | ? | ditolak di server |

### Service & lib yang dibuat
| Service / Lib | Isi | FR |
| :--- | :--- | :--- |
| `src/lib/services/calibration.ts` | grid search SES (alpha=0,1..0,9) & MA (n=3/5/7), simpan parameter aktif, riwayat kalibrasi, override manual | FR-3.2 |
| `src/lib/services/accuracy.ts` | klasifikasi label akurasi, peringatan berkala | FR-3.3 |
| `src/lib/services/recommendation.ts` | rekomendasi berbasis aturan (4 aturan + default aman) | FR-3.4 |
| `src/lib/forecast/formulas.ts` (sudah ada, dipakai) | `gridSearchSES`, `gridSearchMA`, `classifyMape` | FR-3.2, FR-3.3 |
| `src/lib/forecast/recommendation.ts` (baru) | fungsi murni rekomendasi | FR-3.4 |

### Test yang akan ditulis (Vitest, fungsi murni tanpa DB)
| Test | Kasus | FR |
| :--- | :--- | :--- |
| `src/lib/forecast/formulas.test.ts` (diperluas) | grid search menghasilkan MAPE minimum; aturan seri (pilih alpha/n lebih kecil); MAPE contoh manual | FR-3.2 |
| `src/lib/forecast/recommendation.test.ts` (baru) | 4 aturan + default aman (kombinasi tidak tercakup) | FR-3.4 |
| `src/lib/services/calibration.test.ts` | validasi simpan parameter, riwayat | FR-3.2 |

### Aturan Modul 3
- Semua rumus di `/lib/forecast/` (fungsi murni) dengan unit test berisi contoh hitung manual.
- Kalibrasi memerlukan >= 10 titik harga; kurang -> "Data belum cukup".
- Grid search dan klasifikasi di `/lib/forecast/` sebagai fungsi murni.
- Server action kalibrasi dan override memakai `requireRole('OWNER')`.
- Ikuti `docs/DESIGN.md`. Tanpa ID "FR-" di teks UI. Label bahasa Indonesia.

### Verifikasi akhir Modul 3
`npm test` lulus -> `npm run build` lulus -> cek HTTP per halaman + peran -> tabel self-audit. **Berhenti.**

### Status baris (per 2026-11-29, sebelum implementasi)
| FR | Status |
| :--- | :--- |
| FR-3.1 MAPE otomatis, abaikan A=0, tampilkan jumlah titik | **Selesai** |
| FR-3.2 Grid search, kalibrasi, riwayat MAPE | **Selesai** |
| FR-3.3 Label akurasi | **Selesai** |
| FR-3.4 Dashboard Owner | **Selesai** |
