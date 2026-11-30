'use client';

// Tab sederhana (client) — penanda tab aktif = teks aksen + garis bawah, bukan kotak outline.
import { useState, type ReactNode } from 'react';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export function Tabs({ tabs }: { tabs: TabItem[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? '');

  return (
    <div>
      <div role="tablist" aria-label="Jenis penjualan" className="flex gap-2 border-b border-line mb-4">
        {tabs.map((tab) => {
          const selected = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.id)}
              className={`h-10 px-3 text-sm ${
                selected ? 'text-accent font-medium underline underline-offset-4 decoration-2' : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div key={tab.id} role="tabpanel" hidden={active !== tab.id}>
          {tab.content}
        </div>
      ))}
    </div>
  );
}
