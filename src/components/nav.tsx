'use client';

// Navigasi berbasis peran (FR-2 / PRD bagian 8).
// Ikon lucide 16px HANYA di menu navigasi; menu aktif = teks aksen + garis bawah (bukan kotak outline).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS, navIcon, type NavItem } from './nav-items';

export type { NavItem };
export { NAV_ITEMS };

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavList({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = navIcon(item.icon);
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className="flex items-center gap-2 h-9 px-3 rounded-md text-sm border-l-2 border-transparent text-muted hover:text-ink hover:bg-app aria-[current=page]:text-accent aria-[current=page]:font-semibold aria-[current=page]:border-accent aria-[current=page]:bg-transparent"
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Menu utama"
      className="lg:hidden fixed bottom-0 inset-x-0 border-t border-line bg-surface overflow-x-auto"
    >
      <ul className="flex min-w-max">
        {items.map((item) => {
          const Icon = navIcon(item.icon);
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className="flex flex-col items-center justify-center gap-0.5 h-14 px-3 text-[11px] leading-tight text-muted aria-[current=page]:text-accent aria-[current=page]:font-semibold"
              >
                <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
