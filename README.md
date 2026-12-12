# FreshOrder — Aplikasi Belanja Sayur & Sembako Segar

Platform e-commerce belanja sayur, buah, bumbu, dan sembako segar berbasis **Next.js App Router**, **Prisma + MySQL/MariaDB**, **Tailwind CSS v4**, dan **Framer Motion**.

Dirancang dengan antarmuka **Mobile-First untuk Customer & Kurir** serta **Desktop-First Command Center untuk Admin**, mengikuti 100% seluruh diagram alur bisnis di folder [`flowBisnis/`](./flowBisnis).

## Fitur & Alur Bisnis Lengkap

1. **Toko Buka / Tutup Logic** (`lib/store-status.ts`, `/admin/settings`)
   - Cek `status_toko`, `tutup_sementara` + rentang tanggal tutup (`tanggal_tutup_mulai`–`tanggal_tutup_sampai`), serta jam operasional WIB (`jam_buka`–`jam_tutup`).
   - Banner status real-time di storefront & validasi ketat saat checkout.
2. **Auth OTP Email, Profil & Alamat GPS** (`/login`, `/register`, `/forgot-password`, `/profile`)
   - Registrasi, login, dan reset password berbasis OTP 6 digit + JWT HTTP-only session.
   - Manajemen alamat dengan deteksi GPS & estimasi jarak + ongkir otomatis (Haversine).
3. **Katalog Produk & Keranjang Fleksibel** (`/`, `/cart`)
   - Mendukung produk `FIXED` (per satuan) dan `WEIGHT` (beli per gram dengan min/max gram **atau** beli per nominal rupiah + jumlah paket).
   - Validasi stok tersedia real-time (`jumlah_stok - stok_reserved`) & progress bar minimum order.
4. **Checkout Flow (Paling Detail)** (`/checkout`, `/api/checkout`)
   - Hitung subtotal → pilih alamat → hitung jarak & ongkir (`PengaturanOngkir`) → pilih jadwal (`SLOT_JADWAL` dengan kuota / `KAPAN_SAJA` / `CUSTOM`) → validasi minimum order → cek voucher → hitung total akhir (+ biaya layanan + biaya aplikasi - diskon) → cek status toko → cek stok semua item → buat `Pesanan` + `ItemPesanan` → reservasi stok (`StokMutasi RESERVED`) → buat record `Pembayaran`.
5. **Payment Flow & Callback Signature** (`/payment/[invoice]`, `/api/payments/callback`)
   - **COD**: Status `UNPAID`, menunggu konfirmasi & verifikasi kurir.
   - **Payment Gateway**: Generate kode pembayaran/VA & QRIS + simulator webhook HMAC signature (`PAID` → otomatis ubah status pesanan ke `DIKONFIRMASI`; `FAILED`/`EXPIRED` → batal + release stok).
6. **Order Status & Processing Flow** (`/admin/orders`, `/orders/[invoice]`)
   - `PENDING` → `DIKONFIRMASI` → `DIBELANJAKAN` → `DIKEMAS` → `Assign Kurir` → `DIANTAR` → `SAMPAI` → `SELESAI` / `DIBATALKAN` (+ auto release stok & antrean refund jika sudah lunas).
7. **Kurir Delivery Flow & Verifikasi COD** (`/kurir`)
   - `MENUNGGU` → Ambil Barang (`DIANTAR`) → `SAMPAI` → Verifikasi COD (GPS + Foto Rumah + Video/Foto Selfie) + Upload Bukti Foto → `SELESAI` (atau `GAGAL` → batal & release stok).
8. **Stock Management Flow** (`/admin/stock`, `lib/stock.ts`)
   - 6 tipe mutasi stok lengkap (`MASUK`, `KELUAR`, `RESERVED`, `RELEASE`, `KOREKSI`, `RETUR`) dengan audit trail di `StokMutasi`.
9. **Keuangan, Pengeluaran, Laporan & Refund** (`/admin/finance`)
   - Pencatatan pengeluaran operasional, generate `LaporanPendapatan` & `LaporanLabaRugi` harian, serta pemrosesan `RefundPembayaran`.

## Menjalankan Proyek

1. Pastikan kredensial MySQL/MariaDB di `.env` sesuai dengan server database lokal Anda (`DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`, `DATABASE_HOST`, `DATABASE_PORT`).
2. Jalankan migrasi & seed database:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka [http://localhost:3000](http://localhost:3000).

## Akun Demo (Hasil Seed)

| Role     | Email                    | Password     | Halaman Utama |
| -------- | ------------------------ | ------------ | ------------- |
| Customer | `customer@tokosayur.com` | `customer123`| `/`           |
| Admin    | `admin@tokosayur.com`    | `admin123`   | `/admin`      |
| Kurir    | `kurir@tokosayur.com`    | `kurir123`   | `/kurir`      |
