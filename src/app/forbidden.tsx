export default function Forbidden() {
  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-semibold mb-2">Akses ditolak</h1>
      <p className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2 inline-block">
        Halaman ini khusus Owner. Silakan lanjut ke halaman input data.
      </p>
      <div className="mt-3">
        <a href="/pembelian" className="inline-flex items-center h-10 px-4 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium">
          Buka Pembelian
        </a>
      </div>
    </div>
  );
}