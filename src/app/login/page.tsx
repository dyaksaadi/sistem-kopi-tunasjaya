import { LoginForm } from './login-form';

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold mb-1">Masuk</h1>
        <p className="text-sm text-muted mb-6">
          Sistem Informasi SCM &amp; Peramalan — UD. Tunas Jaya
        </p>
        <div className="bg-surface border border-line rounded-lg p-5">
          <LoginForm />
        </div>
        <p className="text-xs text-faint mt-4">
          Akun demo (data dummy): owner / admin — lihat README untuk password.
        </p>
      </div>
    </main>
  );
}
