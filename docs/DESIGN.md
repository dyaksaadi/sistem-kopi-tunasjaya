# Design Token & Aturan Desain — UD. Tunas Jaya SCM

## 1. Prinsip Utama
- **Estetika**: Bersih, tenang, seperti alat kerja (accounting software / Linear / Stripe dashboard).
- **Warna**: Basis netral (slate/gray), SATU warna aksen (`emerald-700` atau `slate-900`), warna status (hijau/kuning/merah) hanya untuk indikator. Tanpa gradien, glassmorphism, glow, blur.
- **Ikon**: Minimal (hanya navigasi sidebar 1 ikon kecil per menu, dan panah tren naik/turun). Tanpa emoji, tanpa ikon di judul kartu/tombol/badge.
- **Tipografi**: `font-sans` (Inter/system-ui), skala 24/16/14/12px, `tabular-nums` untuk angka.
- **Layout & Komponen**: Border tipis `border-slate-200`, radius `rounded-md` atau `rounded-lg`, tanpa bayangan tebal. Tabel sebagai komponen utama.

## 3. Layout & Lebar
- **Area konten utama mengisi seluruh sisa lebar di sebelah sidebar**, tanpa pembatas max-width 1200px. Padding konsisten: **24px mobile / 32px desktop**. Sidebar tetap sticky setinggi layar (`h-[100dvh]`, menu scroll sendiri, "Keluar" selalu terlihat di dasar). Bottom-nav di mobile (lebar 390px) tanpa scroll horizontal body.
- **Layar sangat lebar (>1920px)**: batas `max-w-[1800px]` agar angka/tabel tidak terlalu berjauhan; konten tetap rata kiri.
- **Dashboard**: kartu angka ringkas grid `auto-fit minmax(200px,1fr)` (baris terisi penuh). Grafik + (peringatan + rekomendasi) `lg:grid-cols-3` (grafik 2/3, panel 1/3); menumpuk satu kolom di layar sempit.
- **Halaman tabel** (riwayat, ledger, stok, akurasi): tabel `w-full`, kolom angka rata kanan + tabular-nums; tidak dipusatkan dengan ruang kosong kiri/kanan. Tabel `overflow-x-auto`.
- **Form + tabel** (Pembelian, Proses, Penjualan): form kiri ~360–420px, tabel mengisi sisa lebar kanan (`lg:grid-cols-[380px_1fr]`).
- **Form tunggal** (Pengaturan, Import/Export): max-width ~640px, rata kiri, tidak direntangkan penuh.
- **Teks penjelasan panjang** (Tentang Metode, catatan): max-width ~75 karakter per baris.

## 2. Token Tailwind / CSS Variables
- Background: `bg-slate-50` (app), `bg-white` (card/sidebar)
- Text: `text-slate-900` (utama), `text-slate-500` (sekunder)
- Aksen: `bg-slate-900 text-white` (tombol utama)
- Border: `border-slate-200`
- Status Aman: `bg-emerald-50 text-emerald-800 border-emerald-200`
- Status Waspada: `bg-amber-50 text-amber-800 border-amber-200`
- Status Bahaya: `bg-rose-50 text-rose-800 border-rose-200`
