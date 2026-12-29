import type { FieldIconName } from '@/components/field-icon';

export type GuideCategory = 'all' | 'start' | 'survey' | 'installation' | 'offline';
type Copy = { id: string; en: string };
export type GuideArticle = {
  id: string; category: Exclude<GuideCategory, 'all'>; workspace?: 'surveys' | 'installations';
  icon: FieldIconName; title: Copy; summary: Copy; steps: { title: Copy; body: Copy }[];
  note?: Copy; action: { label: Copy; route: '/tasks' | '/surveys' | '/installations' | '/settings' | '/diagnostics' };
};
const copy = (id: string, en: string): Copy => ({ id, en });
const step = (idTitle: string, enTitle: string, idBody: string, enBody: string) => ({ title: copy(idTitle, enTitle), body: copy(idBody, enBody) });

export const guideArticles: GuideArticle[] = [
  {
    id: 'start', category: 'start', icon: 'clipboard',
    title: copy('Pertama kali pakai Field?', 'New to Field?'),
    summary: copy('Mulai dari tugas Anda, satu langkah setiap kali.', 'Start with your assignment, one step at a time.'),
    steps: [
      step('Masuk dan sinkronkan', 'Sign in and sync', 'Gunakan akun dari admin bengkel. Saat masih ada internet, tunggu sampai data selesai tersinkron.', 'Use the account from your workshop admin. While online, wait for synchronization to finish.'),
      step('Lihat kerja hari ini', 'Check today’s work', 'Buka Beranda atau Tugas. Cocokkan nama pelanggan, alamat, jam, dan jenis pekerjaannya.', 'Open Home or Tasks. Check the customer, address, time and work type.'),
      step('Buka tugas yang benar', 'Open the right task', 'Survei dipakai untuk mencatat kebutuhan dan ukuran. Pemasangan dipakai untuk dokumentasi hasil kerja dan serah-terima.', 'Surveys record requirements and measurements. Installations document work and handover.'),
      step('Periksa sebelum selesai', 'Review before finishing', 'Periksa ukuran, foto, dan catatan. Setelah selesai bekerja, sambungkan internet dan cek status sinkronisasi.', 'Review measurements, photos and notes. After working, reconnect and check synchronization.'),
    ],
    action: { label: copy('Lihat tugas saya', 'View my tasks'), route: '/tasks' },
  },
  {
    id: 'survey-measurements', category: 'survey', workspace: 'surveys', icon: 'edit',
    title: copy('Mencatat ukuran survei', 'Record survey measurements'),
    summary: copy('Pilih item, periksa satuan, lalu simpan hasil ukur.', 'Choose an item, check its units and save the measurements.'),
    steps: [
      step('Mulai survei', 'Start the survey', 'Buka survei pelanggan yang sesuai, lalu mulai survei sebelum menambah ukuran.', 'Open the correct customer survey and start it before adding measurements.'),
      step('Pilih produk atau item custom', 'Choose a product or custom item', 'Cari produk katalog. Jika belum ada, gunakan item custom dan beri nama yang mudah dikenali, misalnya Jendela kamar depan.', 'Search the catalog. If it is unavailable, use a custom item with a clear name, such as Front bedroom window.'),
      step('Isi ukuran dan jumlah', 'Enter measurements and quantity', 'Baca satuan di tiap kolom: cm berbeda dengan mm. Isi jumlah unit yang sama. Luas otomatis hanya muncul jika produk punya dasar hitungnya.', 'Read each field’s unit: cm differs from mm. Enter the number of identical units. Automatic area appears only when the product supports it.'),
      step('Simpan, foto, lalu periksa', 'Save, photograph and review', 'Simpan ukuran. Foto lokasi berlaku untuk survei tersebut. Tambahkan catatan kondisi lapangan, lalu periksa semua item sebelum menyelesaikan survei.', 'Save the measurements. Site photos belong to the survey. Add field notes and review all items before completing the survey.'),
    ],
    note: copy('Foto katalog adalah referensi produk. Foto lokasi mencatat kondisi nyata di pelanggan.', 'Catalog photos are product references. Site photos record the customer’s actual conditions.'),
    action: { label: copy('Buka daftar survei', 'Open surveys'), route: '/surveys' },
  },
  {
    id: 'price-range', category: 'survey', workspace: 'surveys', icon: 'message',
    title: copy('Pelanggan menanyakan harga', 'When the customer asks about price'),
    summary: copy('Minta kisaran dari kantor agar harga tidak jauh berbeda.', 'Ask the office for a range to avoid a large price difference.'),
    steps: [
      step('Lengkapi kebutuhan', 'Record the requirements', 'Catat item, jumlah, ukuran, serta kondisi lapangan yang memengaruhi pekerjaan.', 'Record items, quantities, measurements and site conditions that affect the work.'),
      step('Minta kisaran harga', 'Request a price range', 'Di detail survei, minta kisaran lalu tunggu persetujuan admin atau pemilik bengkel. Cek kembali saat tersambung internet.', 'Request a range in survey details and wait for office approval. Check again when connected.'),
      step('Sampaikan yang sudah disetujui', 'Share the approved range', 'Bagikan kisaran beserta cakupannya setelah disetujui. Jika pelanggan memilih menunggu surat penawaran, teruskan hasil survei ke kantor.', 'Share the approved range and its scope. If the customer prefers a formal quotation, send the survey results to the office.'),
    ],
    note: copy('Kisaran bukan harga final. Surat penawaran tetap disiapkan dan ditinjau di web.', 'A price range is not the final price. The formal quotation is prepared and reviewed on the web.'),
    action: { label: copy('Buka daftar survei', 'Open surveys'), route: '/surveys' },
  },
  {
    id: 'installation', category: 'installation', workspace: 'installations', icon: 'briefcase',
    title: copy('Menjalankan pemasangan', 'Carry out an installation'),
    summary: copy('Cek arahan kantor dan simpan foto sebelum serta sesudah.', 'Check office instructions and save before and after photos.'),
    steps: [
      step('Periksa penugasan', 'Check the assignment', 'Cocokkan pelanggan, alamat, jadwal, tim, item, dan catatan kantor. Ukuran dari kantor adalah informasi acuan.', 'Check the customer, address, schedule, team, items and office notes. Office measurements are reference information.'),
      step('Mulai pekerjaan', 'Start work', 'Tekan Mulai Instalasi ketika siap bekerja. Lokasi dicatat sebagai bukti aktivitas jika tersedia, bukan pelacakan terus-menerus.', 'Press Start Installation when ready. Location is recorded as activity evidence when available, not continuous tracking.'),
      step('Ambil foto sebelum dan sesudah', 'Take before and after photos', 'Foto kondisi awal sebelum memasang. Setelah selesai, foto hasil pemasangan dengan sudut yang jelas.', 'Photograph the initial conditions before installation, then take clear photos of the finished work.'),
      step('Periksa hasilnya', 'Review the result', 'Jika ada masalah, laporkan kendala. Jika hasil sudah diperiksa dan kendala penghambat selesai, lanjutkan ke serah-terima.', 'Report any issues. After reviewing the work and resolving blocking issues, proceed to handover.'),
    ],
    note: copy('Jika ukuran atau bahan tidak sesuai, hubungi kantor. Jangan menebak perubahan ukuran produksi.', 'If measurements or materials do not match, contact the office rather than guessing production changes.'),
    action: { label: copy('Buka tugas pemasangan', 'Open installations'), route: '/installations' },
  },
  {
    id: 'issue', category: 'installation', workspace: 'installations', icon: 'info',
    title: copy('Ada kendala di lokasi', 'Report an on-site issue'),
    summary: copy('Jelaskan masalah dan apakah pekerjaan masih bisa dilanjutkan.', 'Explain the problem and whether work can continue.'),
    steps: [
      step('Buka Laporkan kendala', 'Open Report issue', 'Dari detail pemasangan, pilih jenis kendala. Tulis judul singkat dan jelaskan apa yang perlu dibantu.', 'From installation details, choose the issue type and describe what help is needed.'),
      step('Pilih kondisi pekerjaan', 'Choose the work condition', 'Pilih Bisa jika pekerjaan tetap dapat dilanjutkan. Pilih Belum bisa jika masalah menghambat penyelesaian.', 'Choose Can continue if work can proceed. Choose Cannot continue yet if the issue blocks completion.'),
      step('Simpan dan lengkapi foto', 'Save and add photos', 'Simpan laporan. Foto kendala dapat ditambahkan setelah laporan tersimpan. Tandai jika pelanggan sudah diberi tahu.', 'Save the report, then add issue photos. Indicate whether the customer has been informed.'),
      step('Tunggu penyelesaian kantor', 'Wait for office resolution', 'Kendala penghambat perlu diselesaikan oleh tim kantor. Sinkronkan kembali untuk menerima perubahan status.', 'The office must resolve blocking issues. Sync again to receive the updated status.'),
    ],
    action: { label: copy('Buka tugas pemasangan', 'Open installations'), route: '/installations' },
  },
  {
    id: 'handover', category: 'installation', workspace: 'installations', icon: 'check',
    title: copy('Serah-terima ke pelanggan', 'Hand over work to the customer'),
    summary: copy('Periksa hasil bersama dan catat penerima pekerjaan.', 'Review the result together and record the recipient.'),
    steps: [
      step('Periksa bukti pemasangan', 'Review installation evidence', 'Cek item, foto sebelum dan sesudah, serta kendala yang belum selesai. Kendala penghambat harus diselesaikan dahulu.', 'Check items, before and after photos, and unresolved issues. Blocking issues must be resolved first.'),
      step('Isi nama penerima', 'Enter the recipient’s name', 'Catat nama pelanggan atau perwakilan yang menerima hasil pekerjaan. Tambahkan catatan serah-terima bila perlu.', 'Record the customer or representative receiving the work and add handover notes if needed.'),
      step('Minta tanda tangan', 'Request a signature', 'Minta penerima menandatangani kotak yang tersedia. Jika tidak bisa, pilih tanda tangan tidak tersedia dan tulis alasannya.', 'Ask the recipient to sign. If unavailable, select the alternative and give an explicit reason.'),
      step('Selesaikan dan sinkronkan', 'Complete and sync', 'Selesaikan setelah hasil diperiksa bersama. Saat tersambung, tunggu sampai perubahan terkirim agar laporan tersedia di kantor.', 'Complete after reviewing the work together. When connected, wait for sync so the report reaches the office.'),
    ],
    note: copy('Nama dan tanda tangan diisi oleh penerima sebenarnya. Jangan mengisi atas nama pelanggan tanpa persetujuannya.', 'Use the actual recipient’s name and signature. Do not sign on the customer’s behalf without consent.'),
    action: { label: copy('Buka tugas pemasangan', 'Open installations'), route: '/installations' },
  },
  {
    id: 'offline', category: 'offline', icon: 'cloud',
    title: copy('Foto atau catatan belum terkirim', 'Photos or notes have not synced'),
    summary: copy('Pahami status offline dan kirim perubahan saat koneksi kembali.', 'Understand offline status and send changes when connection returns.'),
    steps: [
      step('Siapkan sebelum berangkat', 'Prepare before leaving', 'Masuk dan sinkronkan saat masih ada internet supaya penugasan dan data produk tersedia di perangkat.', 'Sign in and sync while online so assignments and product data are available on the device.'),
      step('Tetap catat pekerjaan', 'Keep recording work', 'Saat offline, perubahan disimpan di perangkat. Menunggu sync berarti data belum terkirim ke kantor.', 'While offline, changes stay on this device. Waiting for sync means the office has not received them yet.'),
      step('Sambungkan dan periksa', 'Reconnect and check', 'Saat internet kembali, biarkan sinkronisasi selesai. Jika masih menunggu, tekan Sinkronisasi dan periksa statusnya.', 'When connection returns, let synchronization finish. If changes remain pending, run sync and check the status.'),
    ],
    note: copy('Selama masih ada perubahan menunggu, jangan hapus aplikasi, bersihkan datanya, atau keluar akun.', 'While changes are pending, do not uninstall the app, clear its storage or log out.'),
    action: { label: copy('Periksa sinkronisasi di Akun', 'Check sync in Account'), route: '/settings' },
  },
  {
    id: 'storage', category: 'offline', icon: 'database',
    title: copy('Melihat penyimpanan lokal', 'Check local storage'),
    summary: copy('Ketahui ukuran data, foto, dan cache yang ada di perangkat.', 'See the size of data, photos and cache on this device.'),
    steps: [
      step('Buka Akun', 'Open Account', 'Di bagian Data lapangan, lihat Penyimpanan lokal. Angka dihitung dari data yang benar-benar tersimpan.', 'Under Field data, check Local storage. The amount comes from actual files on the device.'),
      step('Pahami angkanya', 'Understand the amount', 'Ukuran mencakup database, foto, dan cache aplikasi. Ini bukan ukuran file pemasangan aplikasi.', 'It includes the database, photos and app cache, not the installed application package.'),
      step('Periksa sebelum membersihkan', 'Check before clearing anything', 'Jika ruang perangkat hampir habis, sinkronkan pekerjaan dahulu dan minta arahan admin sebelum menghapus data aplikasi.', 'If device storage is low, sync your work and ask your admin before clearing app data.'),
    ],
    action: { label: copy('Lihat penyimpanan di Akun', 'View storage in Account'), route: '/settings' },
  },
  {
    id: 'missing-task', category: 'start', icon: 'sync',
    title: copy('Tugas saya belum muncul', 'My assignment is missing'),
    summary: copy('Cek sinkronisasi dan pastikan penugasan sesuai akun.', 'Check sync and confirm the assignment belongs to your account.'),
    steps: [
      step('Periksa akun dan bengkel', 'Check your account and workshop', 'Pastikan nama pengguna dan perusahaan sesuai. Tugas muncul mengikuti akses dan penugasan akun tersebut.', 'Check the user and company. Tasks follow that account’s access and assignments.'),
      step('Sinkronkan saat online', 'Sync while online', 'Sambungkan internet, lalu jalankan Sinkronisasi dari Beranda atau Akun. Cek daftar Tugas lagi.', 'Connect and run sync from Home or Account, then check Tasks again.'),
      step('Minta kantor memeriksa', 'Ask the office to check', 'Sebutkan nama pelanggan dan jadwal ke admin. Jika masih bermasalah, buka Diagnostik untuk melihat status koneksi dan sinkronisasi.', 'Give your admin the customer and schedule. If it still fails, Diagnostics shows connection and sync status.'),
    ],
    action: { label: copy('Periksa Diagnostik', 'Check Diagnostics'), route: '/diagnostics' },
  },
];

export function findGuideArticles(articles: GuideArticle[], workspaces: readonly string[], query: string, category: GuideCategory, locale: 'id' | 'en'): GuideArticle[] {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return articles.filter(article => {
    if (article.workspace && !workspaces.includes(article.workspace)) return false;
    if (category !== 'all' && article.category !== category) return false;
    const text = normalize([article.title[locale], article.summary[locale], article.note?.[locale] ?? '', ...article.steps.flatMap(s => [s.title[locale], s.body[locale]])].join(' '));
    return words.every(word => text.includes(word));
  });
}
