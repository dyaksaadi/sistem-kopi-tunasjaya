# Daftar Pertanyaan Terbuka & Asumsi MVP UD. Tunas Jaya

## 1. Pertanyaan Terbuka
- Apakah rasio konversi green bean ke bubuk diasumsikan 1:1 setelah susut roasting, atau ada rasio khusus?
- Apakah rasio campuran beras jagung pada Kopi Ndeso Grade B diasumsikan 50:50?

## 2. Asumsi Sederhana (Diterapkan di MVP)
- Rasio konversi green bean ke bubuk: 1 kg green bean menghasilkan ±0.85 kg bubuk matang (susut roasting 15%).
- Campuran Kopi Ndeso Grade B: 70% Robusta murni + 30% beras jagung sangrai.
- Satuan harga: Rupiah (IDR) per Kg.
- Ambang tren default: 2.0%.
- Margin minimum default: 5.0%.
- Batas minimum stok green bean default: 100 kg.
- Ambang peringatan stok: level amber (mendekati batas) = stok < 1,2× batas minimum; level red (di bawah batas) = stok < 1,0× batas minimum. Faktor 1,2 ditandai ASUMSI.

## 3. Asumsi Modul 1 (FR-1.5 Musim Panen)

## 4. Asumsi Modul 2 (Peramalan Harga & Permintaan)

## 5. TAMBAHAN-2: Pembatalan transaksi (void)
- Pembelian, Proses, Penjualan (green bean & bubuk), dan Produksi bubuk bisa dibatalkan (bukan dihapus permanen). Wajib isi alasan; simpan siapa dan kapan (`voidedAt`, `voidedBy`, `voidReason`).
- Transaksi yang dibatalkan tidak dihitung dalam saldo, harga beli rata-rata, ledger, dan ramalan permintaan, tetapi tetap tampil di riwayat dengan penanda "Dibatalkan".
- Pembatalan ditolak jika membuat stok minus di titik waktu mana pun.
- Admin dan Owner boleh membatalkan (guard di server action).
- Harga acuan Robusta London tidak sama dengan harga beli lokal; hubungan keduanya (selisih/premium lokal) tidak dimodelkan di MVP.
- Rendemen sangrai: 1 kg green bean → 0,85 kg bubuk (sama dengan `bean_to_powder_ratio`).
- Porsi beras jagung pada Kopi Ndeso Grade B: 30% (`grade_b_corn_ratio`).
- Kurs USD→IDR (`usd_to_idr_rate`): wajib diisi Owner bila ada harga dalam USD/ton; default kosong.
- Faktor ton→kg: 1000.
- Awal minggu untuk agregasi: Senin.
- α SES default 0,3; ambang tren default 2%; margin minimum default 5% (semua ASUMSI sampai kalibrasi Modul 3).
- Ramalan SES horizon 30/60/90 hari bernilai konstan (satu langkah ke depan diulang) - indikasi tren, bukan kepastian.
- MAPE mengabaikan titik pertama SES (F(1)=A(1), error pasti 0) agar akurasi tidak tampak lebih baik dari kenyataan. Catatan ini juga ditulis di halaman "Tentang Metode".

## 3. Asumsi Modul 1 (FR-1.5 Musim Panen)
- Realisasi musim panen = total kg pembelian dari petani (PurchaseTransaction) yang jatuh dalam rentang tanggal musim panen (inklusif, dihitung menurut kalender WIB). Aplikasi tidak mencatat target panen petani secara langsung; realisasi disimpulkan dari volume beli. Perlu konfirmasi pemilik usaha apakah definisi ini sesuai praktik (mis. pembelian bisa berasal dari stok panen musim sebelumnya).
