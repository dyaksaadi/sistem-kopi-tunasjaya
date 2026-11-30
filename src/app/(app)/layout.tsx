import { redirect } from 'next/navigation';
import { getSessionUser, destroySession } from '@/lib/auth';
import { isDummyData } from '@/lib/services/movements';
import { NAV_ITEMS } from '@/components/nav-items';
import { NavList, BottomNav } from '@/components/nav';

// Layout membaca cookie session & pengaturan, jadi dirender per-request
export const instant = false;

function RoleLabel({ role }: { role: 'OWNER' | 'ADMIN' }) {
  return <>{role === 'OWNER' ? 'Owner' : 'Admin'}</>;
}

function LogoutForm() {
  return (
    <form
      action={async () => {
        'use server';
        await destroySession();
        redirect('/login');
      }}
    >
      <button type="submit" className="text-accent hover:underline text-[13px] min-h-[40px] inline-flex items-center">
        Keluar
      </button>
    </form>
  );
}

/**
 * Penjagaan sesi di server: pengguna belum login diarahkan ke /login.
 * Menu menyesuaikan peran (FR-2): Admin tidak melihat Dashboard & Pengaturan.
 * Route group (app) tidak ikut masuk URL, jadi /pembelian tetap /pembelian.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const items = NAV_ITEMS.filter((item) => !item.ownerOnly || user.role === 'OWNER');
  const dummy = await isDummyData();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="hidden lg:flex lg:flex-col w-56 shrink-0 border-r border-line bg-surface lg:sticky lg:top-0 h-[100dvh] overflow-hidden">

        <div className="h-14 flex items-center px-4 border-b border-line">
          <span className="text-sm font-semibold">UD. Tunas Jaya</span>
        </div>
        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto py-3 px-2 min-h-0">
          <NavList items={items} />
        </nav>
        <div className="shrink-0 border-t border-line px-3 py-3 bg-surface mt-auto">
          <div className="text-[13px] text-muted mb-1 leading-tight">
            {user.username} · <RoleLabel role={user.role} />
          </div>
          <LogoutForm />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden border-b border-line bg-surface">
          <div className="px-4 h-14 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold truncate">UD. Tunas Jaya</span>
            <div className="flex items-center gap-3 text-xs text-muted shrink-0">
              <span>
                {user.username} · <RoleLabel role={user.role} />
              </span>
              <LogoutForm />
            </div>
          </div>
        </header>

        {dummy && (
          <div role="status" className="bg-warn-bg border-b border-warn-line text-warn-ink text-xs px-4 py-2">
            <span className="font-semibold">DATA DUMMY</span> — data berasal dari seed untuk keperluan demo,
            bukan data usaha sebenarnya.
          </div>
        )}

        <main className="flex-1 pb-20 lg:pb-8">{children}</main>
      </div>

      <BottomNav items={items} />
    </div>
  );
}
