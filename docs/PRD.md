# PRD v1.0 MVP — Sistem Informasi SCM & Peramalan Komoditas Kopi
## UD. Tunas Jaya (Desa Sidomulyo, Kec. Silo, Jember)

Dokumen ini adalah kontrak spesifikasi. Jika prompt bertentangan dengan PRD, PRD yang menang.
ID kebutuhan (FR-x.x) dipakai di komentar kode, nama test, dan tabel traceability (`docs/TRACEABILITY.md`).

## 1. Konteks Bisnis
- 14 tahun sebagai pengepul kopi Robusta. Dua jalur rantai pasok:
  1. **Green bean**: beli dari petani (Jember, Bondowoso, dll) → giling basah → jemur 3-4 hari (bisa 8-9 hari saat hujan) → giling kering → jual ke PT pengolah. Harga mengikuti bursa London Robusta. Masa panen hanya ±3 bulan; saat paceklik hasil bisa anjlok (1 ton → 1 kuintal).
  2. **Kopi bubuk "Kopi Ndeso"** (±20 kg/bulan): Grade A = Robusta murni, Grade B = campur beras jagung. Dijual di toko dan via WhatsApp (kirim lokal dan luar pulau via ekspedisi).
- Masalah inti: pengepul sudah beli dari petani, lalu harga di PT turun drastis dalam beberapa hari, sehingga margin tipis atau rugi. Produksi bubuk masih berdasarkan perkiraan dan pencatatan masih manual.
- Pengguna non-teknis: UI sederhana, bahasa Indonesia, mobile-friendly, tombol besar.

## 2. Peran Pengguna
- **Owner**: akses penuh, melihat dashboard, grafik, MAPE, peringatan; mengubah pengaturan (ambang tren, margin minimum, batas stok, parameter peramalan, rasio konversi).
- **Admin (staf gudang dan toko)**: input stok, proses, penjualan, harga acuan. Tidak bisa mengubah pengaturan strategis dan tidak bisa mengelola akun.

Implementasi: login username + password (hash), session cookie, role-based access di server (bukan hanya menyembunyikan menu). Seed 1 akun Owner dan 1 akun Admin (password dari env var / seed script).

## 3. Functional Requirements

### Modul 1: Dashboard & Manajemen Stok Gudang
- **FR-1.1** Stok green bean bertahap: kopi basah → kopi jemur → green bean siap kirim/gudang. Transaksi Pembelian (tanggal, petani, tahap, kg, harga/kg, metode bayar) dan transaksi Proses perpindahan tahap (kg masuk, kg keluar, susut kg dan % otomatis). Penjualan green bean ke PT (tanggal, PT, kg, harga jual/kg, catatan potongan timbangan). Saldo stok per tahap real-time. Harga beli rata-rata tertimbang (moving weighted average; susut menaikkan harga pokok per kg; penjualan tidak mengubah rata-rata).
- **FR-1.2** Stok Kopi Ndeso Grade A dan Grade B, plus stok bahan kemasan. Transaksi Produksi bubuk (green bean keluar → bubuk Grade A/B masuk, dengan kemasan terpakai) dan Penjualan bubuk (kanal: toko / WhatsApp / ekspedisi, pelanggan opsional).
- **FR-1.3** Riwayat stok masuk/keluar per tanggal (stock ledger, filter per item dan rentang tanggal) dan peringatan batas minimum (reorder point) per item dengan level amber (mendekati) dan red (di bawah). Batas bisa diatur Owner.
- **FR-1.4** Digitalisasi bertahap tanpa integrasi berat:
  - Import dan export CSV semua transaksi, kompatibel Google Sheets (header jelas, UTF-8, template unduhan).
  - Kanal "WhatsApp" pada pesanan bubuk, plus tombol buka `wa.me` dengan pesan template (tanpa WhatsApp API sungguhan).
  - Dokumentasikan di README alur: WA Business (pesanan) → Google Sheets (catat) → import ke aplikasi.
- **FR-1.5** (tambahan konteks panen) Tabel Musim Panen (nama, target kg, tanggal mulai/selesai); tampilkan realisasi vs target.

### Modul 2: Peramalan Harga & Permintaan
- **FR-2.1** Peramalan harga green bean dengan Single Exponential Smoothing:
  - Rumus: `F(t+1) = F(t) + α(A(t) − F(t))`, inisialisasi `F(1) = A(1)`.
  - Input: harga acuan London Robusta harian (form manual, upload CSV `date,price`, dan adapter API harga komoditas sebagai interface/stub yang aktif hanya bila env var key tersedia; aplikasi HARUS berfungsi penuh tanpa API). Simpan juga harga beli petani dan harga jual ke PT (dari transaksi), serta catatan musim panen dan cuaca (tabel catatan harian: tanggal, kondisi cuaca, catatan; hanya tampil sebagai konteks di grafik, tidak masuk rumus).
  - Output: grafik harga aktual vs ramalan dengan selector horizon 30 / 60 / 90 hari, indikasi tren Naik / Turun / Stabil, dan peringatan risiko margin. Beri catatan jujur di UI bahwa SES memberi indikasi tren, bukan kepastian.
  - Pembanding: Naive (`F(t+1) = A(t)`) sebagai baseline di samping SES, dinilai dengan MAPE yang sama.
  - Tren: bandingkan ramalan dengan harga terkini; selisih > +ambang% = Naik, < −ambang% = Turun, selainnya Stabil. Ambang default 2%, diatur Owner.
  - Risiko margin: bandingkan harga terkini dengan harga beli rata-rata stok. Aman (≥ HPP + margin minimum), Waspada (antara HPP dan HPP + margin minimum, atau tren turun), Bahaya (< HPP). Margin minimum default 5%, diatur Owner. Tampilkan potensi untung/rugi Rp = (harga terkini − HPP) × stok green bean.
- **FR-2.2** Peramalan permintaan Kopi Ndeso dengan Moving Average:
  - Rumus: `F(t+1) = (A(t) + A(t−1) + ... + A(t−n+1)) / n`.
  - Input: penjualan bubuk harian/mingguan (toko + WhatsApp), terpisah Grade A dan Grade B; agregasi harian/mingguan bisa dipilih.
  - Output: estimasi kebutuhan produksi dan penjualan per grade, plus estimasi kebutuhan green bean bulanan (kg bubuk → kg green bean memakai rasio konversi yang bisa diatur; Grade B memperhitungkan rasio campuran beras jagung yang bisa diatur). Tampilkan peringatan potensi stockout bila stok bubuk < ramalan periode berikutnya, dan indikasi penumpukan bila stok jauh di atas ramalan.

### Modul 3: Evaluasi Akurasi (MAPE) & Dukungan Keputusan
- **FR-3.1** Setiap kali ramalan (SES, Naive, MA) dihitung, sistem otomatis menghitung `MAPE = (1/n) Σ |A(t) − F(t)| / A(t) × 100%` terhadap data aktual (hindari pembagian nol; abaikan titik A=0 dan tampilkan jumlah titik yang dipakai).
- **FR-3.2** Kalibrasi parameter: grid search α = 0.1…0.9 (step 0.1) untuk SES, dan n = 3, 5, 7 untuk Moving Average. Pilih parameter dengan MAPE terkecil; tampilkan tabel semua hasil uji. Simpan parameter terpilih sebagai pengaturan aktif (Owner bisa override manual). Sinyal evaluasi berkala: MAPE aktif > 10% = peringatan kuning, > 20% = merah "model perlu disesuaikan"; sediakan tombol "Kalibrasi ulang" dan catat riwayat MAPE per kalibrasi (tanggal, metode, parameter, MAPE) untuk ditinjau akhir bulan / akhir musim panen.
- **FR-3.3** Acuan keputusan: MAPE < 10% = "Akurasi sangat baik"; 10-20% = "Cukup, gunakan hati-hati"; > 20% = "Perlu disesuaikan".
- **FR-3.4** Dashboard Owner (satu halaman): angka ringkas stok per tahap + bubuk A/B + kemasan, harga beli rata-rata, harga terkini, potensi margin, tren, status risiko, MAPE aktif; grafik harga 30-90 hari + ramalan; estimasi produksi bubuk; daftar peringatan aktif; dan rekomendasi berbasis aturan (bukan AI):
  - Bahaya + tren turun → "Pertimbangkan menjual sebagian stok sekarang untuk menekan kerugian."
  - Aman + tren naik + MAPE < 10% → "Pertimbangkan menahan stok."
  - Waspada/stabil → "Pantau harga harian; hindari menambah pembelian di harga tinggi."
  - Bila MAPE > 20%, beri catatan bahwa keandalan model rendah.
  - Selalu tampilkan: "Keputusan akhir tetap di tangan pemilik usaha."

## 4. Di Luar Cakupan MVP (JANGAN DIBANGUN)
Sensor IoT suhu/kelembaban gudang; ARIMA / machine learning / LSTM / Theta-ATA / K-means / ABC / stok pengaman; kasir POS penuh; modul perencanaan pajak dan arus kas; integrasi WhatsApp API resmi dan integrasi Google Sheets API (cukup CSV).

## 5. Non-Fungsi­onal
- Adopsi bertahap dan praktis: form singkat, nilai default masuk akal, validasi jelas.
- Evaluasi berkala mudah: halaman "Riwayat Akurasi" dengan grafik tren MAPE antar kalibrasi.
- Performa wajar untuk puluhan ribu baris transaksi; indeks DB pada kolom tanggal dan item.
- Semua perhitungan angka (rata-rata tertimbang, SES, MA, MAPE, grid search) ada di service/library murni yang teruji, bukan di komponen UI.

## 6. Tech Stack
Next.js (App Router) + TypeScript + Tailwind CSS; **PostgreSQL di Neon via Prisma** (`DATABASE_URL` pooled, `DIRECT_URL` untuk migrate/seed, keduanya `sslmode=require`); uang & kuantitas kg bertipe `Decimal`, tanggal `DateTime` (UTC, ditampilkan WIB); Recharts, Zod, papaparse, Vitest. Arsitektur berlapis: UI → server actions/API routes → service layer → data layer.
- Logika peramalan di `/src/lib/forecast/` (SES, Naive, MA, MAPE, grid search, klasifikasi tren, klasifikasi risiko) dengan unit test berisi contoh hitung manual.
- Logika weighted average cost di `/src/lib/inventory/` juga dengan unit test.

## 7. Data Seed
Seed script: 1 Owner + 1 Admin, 4-5 petani, 2 PT, ±90 hari harga acuan Robusta dummy (fluktuatif wajar), beberapa transaksi pembelian/proses/penjualan, ±8 minggu penjualan bubuk A/B dummy, 1 musim panen dengan target, batas minimum stok. SEMUA data seed ditandai "DATA DUMMY" di UI (banner atau badge) dan mudah di-reset.

## 8. UI/UX
Bahasa Indonesia, Rupiah (Rp 1.234.567), tanggal Indonesia. Mobile-first. Menu (sesuai role): Dashboard, Stok Green Bean, Stok Kopi Ndeso & Kemasan, Pembelian, Proses, Penjualan, Harga & Ramalan Harga, Ramalan Permintaan, Akurasi (MAPE), Musim Panen, Import/Export, Pengaturan (Owner saja). Rincian gaya ada di `docs/DESIGN.md`.
