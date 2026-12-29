# AlumiFlow Field — tampilan Workshop Field

Implementasi 11 November 2026 mengikuti mockup surveyor yang sudah direvisi dan mockup installer yang disetujui. Source aplikasi berada di proyek saudara `D:\Learning\App\alumiflow-field`.

## Yang diterapkan

- Login dengan ikon monoline AlumiFlow Web, ilustrasi survei lapangan, label input jelas dan pesan gagal dekat form.
- Beranda dan daftar tugas mengikuti workspace dari API. Pengguna dengan dua akses melihat filter Semua / Survei / Pemasangan. Tugas berjalan diprioritaskan; jadwal hari ini, terlewat, mendatang dan selesai dibedakan. Angka progres dihitung dari data lokal, bukan angka contoh.
- Tombol Lihat rute dan WhatsApp sejajar. Tombol tidak aktif jika alamat atau nomor belum tersedia; tidak mengirim pesan otomatis.
- Navigasi native Beranda / Tugas / Panduan / Akun. Form detail tetap memakai navigasi kembali agar pengguna fokus.
- Catat ukuran tanpa ilustrasi produk generik. Thumbnail katalog opsional bisa diperbesar; tidak ada placeholder kosong jika foto tidak tersedia atau gagal dimuat. Kolom ukuran mengikuti skema dan satuan produk. Luas informatif mengikuti lebar, tinggi, satuan dan jumlah; tidak ditampilkan untuk item custom tanpa dasar hitung.
- Jumlah dengan kontrol tambah/kurang, catatan, foto lokasi yang jelas milik survei, serta tombol Simpan pada dock di luar area scroll.
- Detail pemasangan dengan langkah Mulai / Foto / Serah terima, ukuran sebagai informasi, kontak pelanggan, kelompok foto sebelum/sesudah, catatan kantor, dan form kendala serta serah-terima dalam layar modal tersendiri. Validasi dan antrean aksi yang sudah ada dipertahankan.
- Pengaturan berbentuk baris native: bahasa, terang/gelap, animasi aktif/nonaktif, notifikasi, status sinkronisasi, data offline, panduan, diagnostik dan keluar. Preferensi tampilan/animasi disimpan di perangkat. Pengurangan gerakan sistem tetap dihormati. Bahasa akun tetap memakai API yang ada.
- Palet putih hangat/petrol, garis pemisah tipis, header ringkas, kontras tema gelap, dan transisi native ringan tanpa tambahan library motion.

## Perubahan data pendukung

API katalog menambahkan `image_url` opsional tanpa menyertakan harga internal. SQLite versi 10 menambahkan kolom thumbnail pada snapshot produk. Migrasi berjalan saat aplikasi dibuka ulang; data survei/instalasi tidak dihapus. Preview foto katalog disimpan lokal saat sinkronisasi dan dibedakan berdasarkan pembaruan produk.

Ilustrasi login dibuat dengan built-in imagegen dari referensi visual mockup yang disetujui. Aset final: `assets/ui/field-workshop-surveyor.png` di proyek Field. Arahan gambar: ilustrasi teknik petrol, surveyor mengukur bukaan di lapangan, tanpa teks/logo/UI agar copy dirender native dan tetap tajam. Logo menggunakan geometri SVG ikon web yang sudah ada.

## Verifikasi sesi implementasi

- TypeScript Field: lulus.
- Lima regression test: URL media Android, cache preview, jadwal terlewat, tugas gabungan dan konversi satuan luas: lulus.
- Regression API snapshot katalog: lulus, 12 assertion; field harga internal tetap tidak disertakan.
- Expo Android bundle/export: lulus.
- Preview emulator: login, beranda installer, detail penugasan dan pengaturan terang/gelap dibuka. Status pekerjaan tidak dimulai/diselesaikan dalam pemeriksaan visual ini.

Pengujian proses bisnis lengkap, pergantian peran, pengisian survei, kendala dan serah-terima tetap dilanjutkan pada sesi QA berikutnya sesuai permintaan pengguna. Build APK mandiri dan peringatan native Worklets dari sesi sebelumnya belum dinyatakan selesai oleh perubahan UI ini. Preview saat ini memakai dev-client/Metro. Jangan menganggap export JavaScript sebagai APK release.

## Bukti preview lokal

- [Beranda](../../AlumiFlow/test-results/field-new-look-home.png)
- [Pemasangan](../../AlumiFlow/test-results/field-new-look-installation.png)
- [Pengaturan terang](../../AlumiFlow/test-results/field-new-look-settings.png)
- [Pengaturan gelap](../../AlumiFlow/test-results/field-new-look-dark.png)
- [Login](../../AlumiFlow/test-results/field-new-look-login.png)

Ulangi pemeriksaan source dengan `npm run typecheck` dan `npm run test:qa` di proyek Field.
