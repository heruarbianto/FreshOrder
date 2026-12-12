import "dotenv/config";
import { prisma, setBcrypt } from "@/app/fungsi/general";
import { Prisma } from "@/app/generated/prisma/client";
import { TipePembelian, RoleUser } from "@/app/generated/prisma/enums";

async function main() {
  console.log("🌱 Mulai seeding data FreshOrder...");

  // 1. KATEGORI
  const kategoriData = [
    { nama: "Sayuran Hijau", slug: "sayuran-hijau", icon: "🥬" },
    { nama: "Sayuran Umbi", slug: "sayuran-umbi", icon: "🥕" },
    { nama: "Sayuran Buah", slug: "sayuran-buah", icon: "🍆" },
    { nama: "Bumbu & Rempah", slug: "bumbu-rempah", icon: "🧄" },
    { nama: "Buah Segar", slug: "buah-segar", icon: "🍎" },
    { nama: "Sembako Pokok", slug: "sembako-pokok", icon: "🍚" },
    { nama: "Minyak & Cairan", slug: "minyak-cairan", icon: "🛢️" },
    { nama: "Telur & Protein", slug: "telur-protein", icon: "🥚" },
    { nama: "Kacang & Biji", slug: "kacang-biji", icon: "🥜" },
  ];

  await prisma.kategori.createMany({ data: kategoriData, skipDuplicates: true });
  const kategoriMap = new Map(
    (await prisma.kategori.findMany()).map((k) => [k.slug, k.id])
  );
  console.log("✅ Kategori selesai");

  // 2. PENGATURAN TOKO (Jam buka lebar agar mudah diuji)
  await prisma.pengaturanToko.upsert({
    where: { id: 1 },
    update: {},
    create: {
      nama_toko: "Toko Sayur Fresh",
      nomor_whatsapp: "6281234567890",
      latitude_toko: -6.2088,
      longitude_toko: 106.8456,
      radius_pengiriman_km: 15,
      minimum_order: 25000,
      biaya_layanan: 3000,
      jam_buka: "06:00",
      jam_tutup: "22:00",
      status_toko: true,
      tutup_sementara: false,
    },
  });

  // 3. PENGATURAN ONGKIR
  const existingOngkir = await prisma.pengaturanOngkir.findFirst();
  if (!existingOngkir) {
    await prisma.pengaturanOngkir.create({
      data: {
        nama: "Ongkir Standar FreshOrder",
        jarak_minimal_km: 3,
        ongkir_minimal: 8000,
        biaya_per_km: 2500,
        radius_maksimal_km: 15,
        aktif: true,
      },
    });
  }

  // 4. SLOT PENGIRIMAN
  const existingSlots = await prisma.slotPengiriman.count();
  if (existingSlots === 0) {
    await prisma.slotPengiriman.createMany({
      data: [
        { nama: "Pagi (08:00 - 11:00)", hari: 1, jam_mulai: "08:00", jam_selesai: "11:00", maksimal_pesanan: 30 },
        { nama: "Siang (11:00 - 14:00)", hari: 1, jam_mulai: "11:00", jam_selesai: "14:00", maksimal_pesanan: 25 },
        { nama: "Sore (15:00 - 18:00)", hari: 1, jam_mulai: "15:00", jam_selesai: "18:00", maksimal_pesanan: 35 },
      ],
    });
  }

  // 5. METODE PEMBAYARAN TERSEDIA
  const metodeData = [
    { kode: "COD", nama: "Bayar di Tempat (COD)", provider: "COD", biaya_admin: 0, aktif: true },
    { kode: "QRIS", nama: "QRIS Instant (Semua E-Wallet/Bank)", provider: "MIDTRANS", biaya_admin: 1500, aktif: true },
    { kode: "VA_BCA", nama: "BCA Virtual Account", provider: "MIDTRANS", biaya_admin: 4000, aktif: true },
    { kode: "VA_MANDIRI", nama: "Mandiri Virtual Account", provider: "XENDIT", biaya_admin: 4000, aktif: true },
    { kode: "GOPAY", nama: "GoPay / QRIS", provider: "MIDTRANS", biaya_admin: 2000, aktif: true },
  ];
  await prisma.metodePembayaranTersedia.createMany({
    data: metodeData,
    skipDuplicates: true,
  });

  // 6. USER (Admin + Kurir + Customer dengan password bcrypt asli)
  await prisma.user.upsert({
    where: { no_hp: "6281111111111" },
    update: {
      email: "admin@tokosayur.com",
      password: setBcrypt("admin123"),
      email_terverifikasi: true,
    },
    create: {
      nama: "Admin Utama",
      no_hp: "6281111111111",
      email: "admin@tokosayur.com",
      email_terverifikasi: true,
      password: setBcrypt("admin123"),
      role: RoleUser.ADMIN,
      aktif: true,
    },
  });

  await prisma.user.upsert({
    where: { no_hp: "6282222222222" },
    update: {
      email: "kurir@tokosayur.com",
      password: setBcrypt("kurir123"),
      email_terverifikasi: true,
    },
    create: {
      nama: "Kurir Andi",
      no_hp: "6282222222222",
      email: "kurir@tokosayur.com",
      email_terverifikasi: true,
      password: setBcrypt("kurir123"),
      role: RoleUser.KURIR,
      aktif: true,
    },
  });

  const customer = await prisma.user.upsert({
    where: { no_hp: "6283333333333" },
    update: {
      email: "customer@tokosayur.com",
      password: setBcrypt("customer123"),
      email_terverifikasi: true,
    },
    create: {
      nama: "Siti Rahma",
      no_hp: "6283333333333",
      email: "customer@tokosayur.com",
      email_terverifikasi: true,
      password: setBcrypt("customer123"),
      role: RoleUser.CUSTOMER,
      aktif: true,
    },
  });

  const existingAddr = await prisma.alamat.count({ where: { user_id: customer.id } });
  if (existingAddr === 0) {
    await prisma.alamat.create({
      data: {
        user_id: customer.id,
        label: "Rumah",
        nama_penerima: "Siti Rahma",
        no_hp_penerima: "6283333333333",
        provinsi: "DKI Jakarta",
        kota: "Jakarta Pusat",
        kecamatan: "Menteng",
        kelurahan: "Menteng",
        kode_pos: "10310",
        detail_alamat: "Jl. Teuku Umar No. 18, Pagar Hijau",
        catatan: "Tekan bel di sebelah kiri pagar",
        latitude: -6.1975,
        longitude: 106.8358,
        default_alamat: true,
      },
    });
  }

  console.log("✅ User (Admin, Kurir, Customer) selesai");

  // 7. PRODUK + GAMBAR + HARGA + STOK
  const produkList = [
    { slugKategori: "sayuran-hijau", sku: "SG001", nama: "Bayam Segar", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 200, max: 2000, modal: 8000, jual: 14000 },
    { slugKategori: "sayuran-hijau", sku: "SG002", nama: "Kangkung Organik", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 300, max: 3000, modal: 7000, jual: 12000 },
    { slugKategori: "sayuran-hijau", sku: "SG003", nama: "Sawi Hijau", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 250, max: 2500, modal: 8500, jual: 14500 },
    { slugKategori: "sayuran-hijau", sku: "SG004", nama: "Pakcoy Hidroponik", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 300, max: 2500, modal: 12000, jual: 19000 },
    { slugKategori: "sayuran-umbi", sku: "SU001", nama: "Kentang Dieng", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 500, max: 5000, modal: 14000, jual: 22000 },
    { slugKategori: "sayuran-umbi", sku: "SU002", nama: "Wortel Berastagi", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 300, max: 3000, modal: 11000, jual: 18000 },
    { slugKategori: "bumbu-rempah", sku: "BR001", nama: "Bawang Merah Brebes", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 100, max: 2000, modal: 28000, jual: 42000 },
    { slugKategori: "buah-segar", sku: "BS001", nama: "Pisang Cavendish", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 500, max: 5000, modal: 15000, jual: 24000 },
    { slugKategori: "buah-segar", sku: "BS002", nama: "Apel Fuji Manis", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 250, max: 3000, modal: 25000, jual: 38000 },
    { slugKategori: "sembako-pokok", sku: "SP001", nama: "Beras Premium Pandan Wangi", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 1000, max: 20000, modal: 13500, jual: 17500 },
    { slugKategori: "sembako-pokok", sku: "SP002", nama: "Gula Pasir Kristal", tipe: TipePembelian.WEIGHT, satuan: "gram", min: 500, max: 5000, modal: 14500, jual: 18500 },
    { slugKategori: "minyak-cairan", sku: "MC001", nama: "Minyak Goreng Premium", tipe: TipePembelian.FIXED, satuan: "liter", modal: 15500, jual: 19500 },
    { slugKategori: "telur-protein", sku: "TP001", nama: "Telur Ayam Negeri Fresh", tipe: TipePembelian.FIXED, satuan: "butir", modal: 1800, jual: 2400 },
  ];

  for (const p of produkList) {
    const kategori_id = kategoriMap.get(p.slugKategori);
    if (!kategori_id) continue;

    const slug = p.nama.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const produk = await prisma.produk.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        kategori_id,
        sku: p.sku,
        nama: p.nama,
        slug,
        tipe_pembelian: p.tipe,
        satuan: p.satuan,
        minimal_gram: p.min ?? null,
        maksimal_gram: p.max ?? null,
        deskripsi: `${p.nama} segar pilihan langsung dari petani lokal, dikemas higienis untuk dapur Anda.`,
        tersedia: true,
        aktif: true,
      },
    });

    const imgCount = await prisma.produkGambar.count({ where: { produk_id: produk.id } });
    if (imgCount === 0) {
      await prisma.produkGambar.createMany({
        data: [
          { produk_id: produk.id, url: `https://picsum.photos/seed/${slug}-1/800/600`, alt_text: `${p.nama} 1`, urutan: 1 },
          { produk_id: produk.id, url: `https://picsum.photos/seed/${slug}-2/800/600`, alt_text: `${p.nama} 2`, urutan: 2 },
        ],
      });
    }

    const priceCount = await prisma.hargaProduk.count({ where: { produk_id: produk.id } });
    if (priceCount === 0) {
      await prisma.hargaProduk.create({
        data: {
          produk_id: produk.id,
          harga_modal: p.modal,
          harga_jual: p.jual,
          tanggal_berlaku: new Date(),
          aktif: true,
        },
      });
    }

    const stokAwal =
      p.tipe === TipePembelian.WEIGHT
        ? new Prisma.Decimal(120)
        : new Prisma.Decimal(300);

    await prisma.stokProduk.upsert({
      where: { produk_id: produk.id },
      update: {},
      create: {
        produk_id: produk.id,
        jumlah_stok: stokAwal,
        stok_reserved: new Prisma.Decimal(0),
        satuan_stok: p.tipe === TipePembelian.WEIGHT ? "kg" : "unit",
      },
    });
  }

  console.log("✅ Produk, gambar, harga & stok selesai");

  // 8. VOUCHER
  await prisma.voucher.createMany({
    data: [
      { kode: "DISKON10", jenis: "PERSEN", nilai: 10, minimum_belanja: 50000, maksimal_diskon: 15000, batas_penggunaan: 100 },
      { kode: "HEMAT25RB", jenis: "NOMINAL", nilai: 25000, minimum_belanja: 75000, batas_penggunaan: 50 },
      { kode: "SEGAR5RB", jenis: "NOMINAL", nilai: 5000, minimum_belanja: 25000, batas_penggunaan: 200 },
    ],
    skipDuplicates: true,
  });

  console.log("🎉 Seeding FreshOrder selesai 100%!");
}

main()
  .catch((e) => console.error(e))
  .finally(async () => await prisma.$disconnect());
