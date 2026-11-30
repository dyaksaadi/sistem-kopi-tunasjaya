# Rencana Teknis (Plan) — SCM & Peramalan UD. Tunas Jaya

## 1. Struktur folder
```
prisma/
  schema.prisma            # Skema PostgreSQL (Neon)
  migrations/              # Migrasi terlacak (prisma migrate)
  seed.ts                  # Data dummy (Owner/Admin, petani, PT, harga 90 hari, transaksi)
src/
  app/
    login/                 # Login username+password
    (app)/                 # Rute terproteksi (layout dengan sidebar/bottom-nav)
      dashboard/           # FR-3.4
      stok-green-bean/     # FR-1.1, FR-1.3
      stok-kopi-ndeso/     # FR-1.2, FR-1.3
      pembelian/           # FR-1.1
      proses/              # FR-1.1
      penjualan/           # FR-1.1, FR-1.2
      harga-ramalan/       # FR-2.1, FR-3.1, FR-3.2
      ramalan-permintaan/  # FR-2.2, FR-3.1
      akurasi/             # FR-3.1, FR-3.2, FR-3.3 (riwayat MAPE)
      musim-panen/         # FR-1.5
      import-export/       # FR-1.4
      pengaturan/          # Owner saja
    api/                   # Endpoint: csv import/export, harga, kalibrasi
  components/ui/           # Button, Input, Select, Table, Card, Badge, Tabs, PageHeader
  components/AppShell.tsx  # Sidebar desktop / bottom-nav mobile
  lib/
    auth.ts                # scrypt hash, session cookie, requireRole (server)
    prisma.ts              # singleton PrismaClient
    forecast/formulas.ts   # SES, Naive, MA, MAPE, grid search, tren, risiko (murni)
    inventory/weightedAverage.ts # weighted average cost + susut (murni)
    services/              # service layer (transaksi, stok, harga, permintaan)
docs/                      # PRD, DESIGN, TRACEABILITY, OPEN_QUESTIONS
```

## 2. ERD (teks)
```
User 1---* Session
Supplier 1---* PurchaseTransaction *---1 (tahap: WET | DRYING | GREEN_BEAN)
ProcessTransaction (fromStage -> toStage, inputKg, outputKg, shrinkage, costPerKg)
CustomerPT 1---* SalesTransaction (green bean -> PT, scaleShrinkageKg)
PowderProduction (grade A/B, outputKg, greenBeanUsedKg, packagingUsedPcs)
PowderSales (grade A/B, quantityKg, channel: TOKO|WHATSAPP|EKSPEDISI)
PackagingStock (quantity, minLimit)
StockLimit (itemKey -> minLimit)          # Batas Minimum (reorder point)
ReferencePrice (date unique, price, source, isDummy)
DailyNote (date unique, weather, note)     # konteks, tidak masuk rumus
HarvestTarget (seasonName, targetKg, startDate, endDate)
CalibrationHistory (date, modelType, parameters, mape)
Setting (key -> value)                     # ambang, margin, rasio, parameter aktif
```
Hubungan stok per tahap dihitung dari agregasi transaksi (saldo = Σ masuk − Σ keluar), bukan tabel saldo terpisah, agar ledger selalu konsisten.

## 3. Halaman per role
| Halaman | Owner | Admin |
| :--- | :---: | :---: |
| Dashboard | ya | ya (ringkasan operasional) |
| Stok Green Bean, Stok Kopi Ndeso & Kemasan | ya | ya |
| Pembelian, Proses, Penjualan | ya | ya |
| Harga & Ramalan Harga, Ramalan Permintaan | ya | lihat (input harga: ya) |
| Akurasi (MAPE) | ya | lihat |
| Musim Panen | ya | lihat |
| Import/Export | ya | ya |
| Pengaturan | ya | ditolak di server |

## 4. Urutan pengerjaan
1. Setup: skema Neon + migrasi, auth/role, design tokens, komponen dasar. ✅ (lihat laporan status)
2. Modul 1: pembelian → proses → penjualan → stok Ndeso/kemasan → ledger → import/export → musim panen.
3. Modul 2: harga acuan + SES/Naive + tren/risiko + MA permintaan.
4. Modul 3: MAPE, grid search, kalibrasi, dashboard owner + rekomendasi.
