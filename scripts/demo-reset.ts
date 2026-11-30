// Skrip reset data demo (TAMBAHAN). Menolak jalan di production; meminta konfirmasi eksplisit.
// Tidak mencetak connection string atau password.
// Butuh OWNER_PASSWORD & ADMIN_PASSWORD di env (min 8 karakter).
const nodeEnv = process.env.NODE_ENV ?? '';
const appEnv = process.env.APP_ENV ?? '';
const allowed = ['development', 'demo', 'test'];

function die(msg: string): never {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

if (nodeEnv === 'production') die('demo reset tidak boleh dijalankan di production (NODE_ENV=production).');
if (!allowed.includes(appEnv || nodeEnv)) die(`demo reset hanya di development/demo/test (APP_ENV/NODE_ENV='${appEnv || nodeEnv}').`);

const confirm = process.env.CONFIRM_DEMO_RESET;
if (confirm !== 'yes') {
  die('Konfirmasi eksplisit diperlukan: jalankan dengan CONFIRM_DEMO_RESET=yes npm run demo:reset');
}

// Tidak mencetak connection string/password. Delegasikan ke seed (yang juga memvalidasi).
import { spawnSync } from 'node:child_process';
const res = spawnSync('npx', ['prisma', 'db', 'seed'], { stdio: 'inherit', env: process.env });
if (res.status !== 0) die('seed gagal.');
console.log('Demo data direset.');