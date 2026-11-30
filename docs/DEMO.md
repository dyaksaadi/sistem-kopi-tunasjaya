# Demo end-to-end — UD. Tunas Jaya (≈10 menit)

Mengikuti User Flow PRD bagian 5. Jangan tulis password di sini; pakai akun demo seed.

## Akun demo
- **Admin** (input data): username `admin`; password = env `ADMIN_PASSWORD` saat seed.
- **Owner** (semua + Dashboard + Akurasi + ubah parameter): username `owner`; password = env `OWNER_PASSWORD` saat seed.
- Login Admin → `/pembelian`, Owner → `/dashboard`.

## Data yang disiapkan
`npm run seed` membuat **DATA DUMMY**: 5 petani, 2 PT, ±90 hari harga acuan Robusta, transaksi pembelian/proses/penjualan, ±8 minggu Kopi Ndeso A/B, kemasan, batas minimum, pengaturan. Banner DATA DUMMY tampil.

## Reset demo (aman)
```bash
CONFIRM_DEMO_RESET=yes npm run demo:reset
```
Menolak jalan di `NODE_ENV=production`; hanya `development`/`demo`/`test`; meminta `CONFIRM_DEMO_RESET=yes`; tidak mencetak connection string/password. Butuh `OWNER_PASSWORD` & `ADMIN_PASSWORD` (min 8 karakter).

## Langkah

1. **Admin login** → `/pembelian`. Hasil: menu Admin (tanpa Dashboard/Akurasi/Pengaturan). (Owner-only → 403 untuk Admin.)
2. **Catat pembelian**: tanggal, petani, tahap (Kopi Basah/Kopi Jemur/Green Bean), kg, harga/kg, metode bayar. Hasil: saldo tahap bertambah; harga beli rata-rata tertimbang diperbarui.
3. **Proses**: Kopi Basah → Kopi Jemur → Green Bean. Hasil: susut kg & % otomatis; harga pokok baru naik karena susut.
4. **Input harga acuan**: `/harga-ramalan` (Admin boleh). Form manual + upload CSV `date,price`. Hasil: upsert per tanggal; titik ditambah.
5. **Owner login** → `/dashboard`. Hasil: kartu ringkas, grafik harga, peringatan, rekomendasi.
6. **Lihat ramalan** `/harga-ramalan`: SES & Naive, horizon 30/60/90, satuan Rp/kg.
7. **MAPE**: `/akurasi`. Hasil: MAPE SES/Naive + label + jumlah titik + rentang.
8. **Status risiko**: potensi untung/rugi Rp & %, Aman/Waspada/Bahaya.
9. **Rekomendasi**: aturan + disclaimer.
10. **Kalibrasi** `/akurasi` (Owner): "Kalibrasi ulang" → tabel kandidat → "Terapkan". Hasil: parameter aktif berubah; riwayat tercatat.

## Skenario harga turun menjadi Bahaya
Isi harga acuan turun signifikan (mis. dari ~48.000 → ~40.000 Rp/kg) pada 10+ hari. Lalu `/dashboard`:
- Status risiko **Bahaya** (harga terkini < harga beli rata-rata tertimbang).
- Tren **Turun**.
- Rekomendasi: "Pertimbangkan menjual sebagian stok untuk menekan kerugian." (Bahaya + tren turun).
- Peringatan aktif + "Keputusan akhir tetap di tangan pemilik usaha."

## Hasil yang diharapkan per langkah
Lihat penanda di atas. Semua angka dari database; kurang data = "Data belum cukup".