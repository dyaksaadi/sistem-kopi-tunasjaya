// Daftar menu bersama (bukan modul client) agar bisa dibaca layout server
// untuk menyaring menu per peran, dan dipakai komponen nav di klien.
import {
  ArrowLeftRight,
  BarChart3,
  Coffee,
  FileSpreadsheet,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sprout,
  Target,
  TrendingUp,
  Wheat,
  type LucideIcon
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  pembelian: ShoppingCart,
  proses: ArrowLeftRight,
  penjualan: ShoppingBag,
  'stok-green-bean': Sprout,
  'stok-kopi-ndeso': Coffee,
  'riwayat-stok': ScrollText,
  'musim-panen': Wheat,
  'akurasi': Target,
  'harga-ramalan': TrendingUp,
  'ramalan-permintaan': BarChart3,
  'import-export': FileSpreadsheet,
  pengaturan: Settings
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  ownerOnly?: boolean;
}

/** Urutan menu sesuai docs/PRD.md bagian 8. Ikon hanya dipakai di navigasi. */
export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard', ownerOnly: true },
  { href: '/akurasi', label: 'Akurasi', icon: 'akurasi', ownerOnly: true },
  { href: '/pembelian', label: 'Pembelian', icon: 'pembelian' },
  { href: '/proses', label: 'Proses', icon: 'proses' },
  { href: '/penjualan', label: 'Penjualan', icon: 'penjualan' },
  { href: '/harga-ramalan', label: 'Harga & Ramalan', icon: 'harga-ramalan' },
  { href: '/ramalan-permintaan', label: 'Ramalan Permintaan', icon: 'ramalan-permintaan' },
  { href: '/stok-green-bean', label: 'Stok Green Bean', icon: 'stok-green-bean' },
  { href: '/stok-kopi-ndeso', label: 'Stok Kopi Ndeso & Kemasan', icon: 'stok-kopi-ndeso' },
  { href: '/riwayat-stok', label: 'Riwayat Stok', icon: 'riwayat-stok' },
  { href: '/musim-panen', label: 'Musim Panen', icon: 'musim-panen' },
  { href: '/import-export', label: 'Import/Export', icon: 'import-export' },
  { href: '/pengaturan', label: 'Pengaturan', icon: 'pengaturan', ownerOnly: true }
];

export function navIcon(key: NavItem['icon']): LucideIcon {
  return ICONS[key];
}
