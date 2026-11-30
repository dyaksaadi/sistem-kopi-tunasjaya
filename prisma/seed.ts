// Seed data dummy UTS SCM Kelompok 8 — UD. Tunas Jaya
// SEMUA data di bawah ini DATA DUMMY dan ditandai di UI (Setting data_dummy).
// Konsistensi stok (semua saldo >= 0):
//   WET:      500 + 320 masuk, 500 keluar proses  -> sisa 320 kg
//   DRYING:   180 beli + 200 proses masuk, 380 keluar proses -> sisa 0 kg
//   GREEN BEAN: 323 proses masuk, 60 jual PT + 57,6 dipakai produksi bubuk -> sisa 205,4 kg
//   Bubuk A:  32 hasil - 12 terjual = 20 kg | Bubuk B: 24 hasil - 14 terjual = 10 kg
import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

// Hash password sederhana (scrypt) — tanpa dependensi eksternal
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

async function main() {
  // Guard: jangan jalankan seed di production
  const nodeEnv = process.env.NODE_ENV ?? '';
  const appEnv = process.env.APP_ENV ?? '';
  const allowedEnvs = ['development', 'demo', 'test'];
  if (nodeEnv === 'production' || !allowedEnvs.includes(appEnv || nodeEnv)) {
    if (nodeEnv === 'production') {
      console.error('ERROR: seed tidak boleh dijalankan di production (NODE_ENV=production).');
      process.exit(1);
    }
    if (!allowedEnvs.includes(appEnv || nodeEnv)) {
      console.error(`ERROR: seed hanya boleh dijalankan di development/demo/test (APP_ENV/NODE_ENV='${appEnv || nodeEnv}').`);
      process.exit(1);
    }
  }

  const ownerPassword = process.env.OWNER_PASSWORD;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!ownerPassword || ownerPassword.length < 8) {
    console.error('ERROR: OWNER_PASSWORD wajib diisi dan minimal 8 karakter.');
    process.exit(1);
  }
  if (!adminPassword || adminPassword.length < 8) {
    console.error('ERROR: ADMIN_PASSWORD wajib diisi dan minimal 8 karakter.');
    process.exit(1);
  }

  console.log('Menyiapkan data dummy UD. Tunas Jaya...');

  // Reset agar mudah diulang (mudah di-reset sesuai PRD DATA SEED)
  await prisma.session.deleteMany();
  await prisma.calibrationHistory.deleteMany();
  await prisma.dailyNote.deleteMany();
  await prisma.referencePrice.deleteMany();
  await prisma.harvestTarget.deleteMany();
  await prisma.stockLimit.deleteMany();
  await prisma.powderSales.deleteMany();
  await prisma.powderProduction.deleteMany();
  await prisma.salesTransaction.deleteMany();
  await prisma.processTransaction.deleteMany();
  await prisma.purchaseTransaction.deleteMany();
  await prisma.packagingStock.deleteMany();
  await prisma.customerPT.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.setting.deleteMany();
  await prisma.user.deleteMany();

  // ---- 1 akun Owner + 1 akun Admin (password dari env, wajib, sudah divalidasi di atas) ----

  await prisma.user.create({
    data: { username: 'owner', passwordHash: hashPassword(ownerPassword), role: 'OWNER' }
  });
  await prisma.user.create({
    data: { username: 'admin', passwordHash: hashPassword(adminPassword), role: 'ADMIN' }
  });
  console.log(`Akun: owner / ${ownerPassword} dan admin / ${adminPassword}`);

  // ---- Master data petani/pemasok ----
  const suppliers = await Promise.all([
    prisma.supplier.create({ data: { name: 'Kelompok Tani Makmur Teras', region: 'Jember', contact: '081234567890' } }),
    prisma.supplier.create({ data: { name: 'Pak Slamet', region: 'Bondowoso', contact: '081987654321' } }),
    prisma.supplier.create({ data: { name: 'Koperasi Tani Silo Jaya', region: 'Jember', contact: '081122334455' } }),
    prisma.supplier.create({ data: { name: 'Bu Sukarti', region: 'Silo, Jember', contact: '081223344556' } }),
    prisma.supplier.create({ data: { name: 'Kelompok Tani Wringin Asri', region: 'Binakal, Bondowoso', contact: '081334455667' } })
  ]);

  // ---- Master data pembeli/PT ----
  const pt1 = await prisma.customerPT.create({ data: { name: 'PT Kapal Api Surabaya', contact: '031-5000111' } });
  await prisma.customerPT.create({ data: { name: 'PT Kopi Nusantara Sejahtera', contact: '031-5000222' } });

  // ---- Stok kemasan (dibuat dulu agar produksi bubuk bisa menautkannya) ----
  const pouch250 = await prisma.packagingStock.create({
    data: { name: 'Pouch Aluminium Foil 250g', quantity: 420, minLimit: 150 }
  });
  const pouch500 = await prisma.packagingStock.create({
    data: { name: 'Pouch Plastik 500g', quantity: 95, minLimit: 100 }
  });

  // ---- ±90 hari harga acuan Robusta (DATA DUMMY, fluktuasi wajar) ----
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 90; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    // fluktuasi wajar sekitar 45.000-52.000 Rp/kg (dummy)
    const base = 48000 + Math.sin(i / 6) * 3200 + Math.sin(i / 2.5) * 900;
    await prisma.referencePrice.create({
      data: {
        date: d,
        price: Math.round(base),
        priceOriginal: Math.round(base),
        unitOriginal: 'RP_KG',
        source: 'MANUAL',
        isDummy: true
      }
    });
  }

  // ---- Catatan cuaca harian (konteks, tidak masuk rumus) ----
  await prisma.dailyNote.createMany({
    data: [
      { date: new Date(today.getTime() - 6 * 86400000), weather: 'Hujan', note: 'Jemur kopi tertahan, proses lebih lama' },
      { date: new Date(today.getTime() - 3 * 86400000), weather: 'Cerah', note: 'Jemur lancar, kadar air turun cepat' },
      { date: new Date(today.getTime() - 1 * 86400000), weather: 'Mendung', note: 'Aktivitas gudang normal' }
    ]
  });

  // ---- FR-1.1 Transaksi pembelian (stok kopi basah/jemur) ----
  await prisma.purchaseTransaction.create({
    data: {
      date: new Date(today.getTime() - 70 * 86400000),
      supplierId: suppliers[0].id,
      stage: 'WET',
      quantityKg: 500,
      purchasePricePerKg: 15000,
      paymentMethod: 'TRANSFER'
    }
  });
  await prisma.purchaseTransaction.create({
    data: {
      date: new Date(today.getTime() - 65 * 86400000),
      supplierId: suppliers[1].id,
      stage: 'WET',
      quantityKg: 320,
      purchasePricePerKg: 15500,
      paymentMethod: 'TUNAI'
    }
  });
  await prisma.purchaseTransaction.create({
    data: {
      date: new Date(today.getTime() - 63 * 86400000),
      supplierId: suppliers[2].id,
      stage: 'DRYING',
      quantityKg: 180,
      purchasePricePerKg: 32000,
      paymentMethod: 'TRANSFER'
    }
  });

  // ---- FR-1.1 Transaksi proses (perpindahan tahap + susut) ----
  // Kopi basah 500 kg -> kopi jemur 200 kg (susut 300 kg / 60%, harga pokok naik)
  await prisma.processTransaction.create({
    data: {
      date: new Date(today.getTime() - 60 * 86400000),
      fromStage: 'WET',
      toStage: 'DRYING',
      inputKg: 500,
      outputKg: 200,
      shrinkageKg: 300,
      shrinkagePct: 60,
      costPerKg: 37500
    }
  });
  // Kopi jemur 380 kg (180 beli + 200 proses) -> green bean 323 kg (susut 57 kg / 15%)
  // Harga pokok = (180*32000 + 200*37500) / 323 = 13.260.000 / 323 = 41.052,63
  await prisma.processTransaction.create({
    data: {
      date: new Date(today.getTime() - 58 * 86400000),
      fromStage: 'DRYING',
      toStage: 'GREEN_BEAN',
      inputKg: 380,
      outputKg: 323,
      shrinkageKg: 57,
      shrinkagePct: 15,
      costPerKg: 41052.63
    }
  });

  // ---- FR-1.1 Penjualan green bean ke PT ----
  await prisma.salesTransaction.create({
    data: {
      date: new Date(today.getTime() - 1 * 86400000),
      customerId: pt1.id,
      quantityKg: 60,
      sellingPricePerKg: 49000,
      scaleShrinkageKg: 12,
      notes: 'Potongan timbangan 12 kg di PT'
    }
  });

  // ---- FR-1.2 Produksi Kopi Ndeso (±20 kg/bulan, 8 minggu dummy) ----
  // Grade A: 4 kg/minggu (roasting, rasio 0,85) | Grade B: 3 kg/minggu (70% kopi + 30% jagung)
  for (let w = 8; w >= 1; w--) {
    const d = new Date(today.getTime() - w * 7 * 86400000);
    await prisma.powderProduction.create({
      data: {
        date: d,
        grade: 'GRADE_A',
        outputKg: 4,
        greenBeanUsedKg: 4.7, // 4 / 0,85
        packagingUsedPcs: 16, // 4 kg / 250 g
        packagingId: pouch250.id
      }
    });
    await prisma.powderProduction.create({
      data: {
        date: d,
        grade: 'GRADE_B',
        outputKg: 3,
        greenBeanUsedKg: 2.5, // 3 kg * 70% / 0,85
        packagingUsedPcs: 6, // 3 kg / 500 g
        packagingId: pouch500.id
      }
    });

    // ---- FR-1.2 Penjualan bubuk per minggu (toko + WhatsApp + ekspedisi) ----
    await prisma.powderSales.create({
      data: { date: d, grade: 'GRADE_A', quantityKg: 1, channel: 'TOKO', sellingPrice: 60000 }
    });
    if (w % 2 === 1) {
      await prisma.powderSales.create({
        data: { date: d, grade: 'GRADE_A', quantityKg: 1, channel: 'WHATSAPP', sellingPrice: 60000 }
      });
    }
    await prisma.powderSales.create({
      data: { date: d, grade: 'GRADE_B', quantityKg: 1, channel: 'TOKO', sellingPrice: 45000 }
    });
    if (w === 8 || w === 6 || w === 4) {
      await prisma.powderSales.create({
        data: { date: d, grade: 'GRADE_B', quantityKg: 2, channel: 'EKSPEDISI', customerName: 'Toko Liar Jember', sellingPrice: 45000 }
      });
    }
  }

  // ---- FR-1.5 Musim panen ----
  await prisma.harvestTarget.create({
    data: {
      seasonName: 'Musim Panen 2026',
      targetKg: 5000,
      startDate: new Date(today.getTime() - 75 * 86400000),
      endDate: new Date(today.getTime() + 15 * 86400000)
    }
  });

  // ---- FR-1.3 Batas minimum stok (reorder point), diatur Owner ----
  await prisma.stockLimit.upsert({ where: { itemKey: 'WET' }, update: { minLimit: 200 }, create: { itemKey: 'WET', minLimit: 200 } });
  await prisma.stockLimit.upsert({ where: { itemKey: 'DRYING' }, update: { minLimit: 100 }, create: { itemKey: 'DRYING', minLimit: 100 } });
  await prisma.stockLimit.upsert({ where: { itemKey: 'GREEN_BEAN' }, update: { minLimit: 100 }, create: { itemKey: 'GREEN_BEAN', minLimit: 100 } });
  await prisma.stockLimit.upsert({ where: { itemKey: 'POWDER_A' }, update: { minLimit: 10 }, create: { itemKey: 'POWDER_A', minLimit: 10 } });
  await prisma.stockLimit.upsert({ where: { itemKey: 'POWDER_B' }, update: { minLimit: 10 }, create: { itemKey: 'POWDER_B', minLimit: 10 } });

  // ---- Pengaturan (semua angka = ASUMSI, perlu konfirmasi pemilik) ----
  const settings: Array<{ key: string; value: string }> = [
    { key: 'data_dummy', value: 'true' },           // penanda banner DATA DUMMY
    { key: 'min_margin_pct', value: '5.0' },        // ASUMSI
    { key: 'trend_threshold_pct', value: '2.0' },   // ASUMSI
    { key: 'ses_alpha', value: '0.3' },             // ASUMSI (hasil grid search dapat di-override)
    { key: 'ma_n', value: '5' },                    // ASUMSI (pilihan: 3, 5, 7)
    { key: 'bean_to_powder_ratio', value: '0.85' }, // ASUMSI: rendemen sangrai 0,85 kg bubuk per 1 kg green bean
    { key: 'grade_b_corn_ratio', value: '0.30' },   // ASUMSI: porsi beras jagung pada Grade B (30%)
    { key: 'usd_to_idr_rate', value: '' },           // ASUMSI: kurs USD->IDR, wajib diisi Owner bila input USD/ton
    { key: 'ton_to_kg_factor', value: '1000' }      // ASUMSI: 1 ton = 1000 kg
  ];
  for (const s of settings) {
    await prisma.setting.upsert({ where: { key: s.key }, update: { value: s.value }, create: { key: s.key, value: s.value } });
  }

  console.log('Selesai. SEMUA data adalah DATA DUMMY.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
