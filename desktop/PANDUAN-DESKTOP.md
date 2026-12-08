# Kasirku Desktop (Windows)

Aplikasi kasir offline untuk komputer/laptop Windows. Data tersimpan di komputer, tidak perlu internet atau server.

## 1. Pasang
1. Unduh **Kasirku-Setup-1.3.0.exe** (installer) atau **Kasirku-Portable-1.3.0.exe** (langsung jalan tanpa pasang).
2. Windows SmartScreen mungkin memperingatkan karena aplikasi belum bertanda tangan digital: klik **Informasi lebih lanjut > Tetap jalankan**.
3. Buka Kasirku, buat akun pemilik. Masa percobaan 7 hari; sesudahnya masukkan kunci lisensi `KSR1-...` dari generator lisensi.

Data berada di `%APPDATA%\Kasirku`. Mencopot aplikasi tidak menghapus data. Cadangan harian otomatis: `Dokumen\Kasirku` (14 hari terakhir).

## 2. Menyambungkan printer (Pengaturan > Printer struk)
Ada empat jenis sambungan:

| Jenis | Kapan dipakai |
|---|---|
| **Printer Windows (USB / driver)** | Disarankan. Printer sudah terpasang di Windows (driver Xprinter). Struk dikirim RAW langsung, tanpa dialog. |
| **Port serial / COM** | Kabel USB-serial, RS-232, atau printer **Bluetooth** yang sudah dipasangkan di Windows (muncul sebagai port COM). Atur *baud* (Xprinter umumnya 9600). |
| **Bluetooth (BLE langsung)** | Printer Bluetooth Low Energy tanpa kabel dan tanpa driver. Pilih printer dari daftar perangkat sekitar. |
| **USB langsung (WebUSB)** | Tanpa driver Windows; printer harus memakai driver WinUSB (mis. lewat Zadig). Untuk kasus khusus. |

### Xprinter XP-58IIZ lewat USB
1. Pasang driver Xprinter, colok kabel USB, nyalakan printer. Cek di *Printers & scanners* Windows.
2. Di Kasirku pilih **Printer Windows**, tekan **Pilih printer**, pilih XP-58, lalu **Tes cetak**.
3. Pilih lebar kertas 58 mm (32 karakter).

### Lewat Bluetooth langsung (BLE)
1. Nyalakan printer dan Bluetooth komputer (Windows 10/11).
2. Di Kasirku pilih **Bluetooth (BLE langsung)**, tekan **Pilih printer**, pilih printer dari daftar, lalu **Tes cetak**.
3. Setelah aplikasi ditutup dan dibuka lagi, printer dipilih ulang satu kali dari daftar. Jika printer tidak muncul di daftar, printer memakai Bluetooth klasik: gunakan cara COM di bawah.
4. Kecepatan kirim **Aman** (20 byte per paket) paling stabil; **Cepat** untuk printer yang kuat.

### Lewat Bluetooth klasik (sebagai COM)
1. Pasangkan XP-58IIZ di *Pengaturan Windows > Bluetooth* (PIN 0000 atau 1234).
2. Di *Pengaturan Bluetooth lainnya > Port COM*, pastikan ada port **Keluar (Outgoing)**.
3. Di Kasirku pilih **Port serial / COM**, atur baud 9600, tekan **Pilih printer**, pilih COM tersebut.

Jika pencetakan langsung gagal, aplikasi membuka dialog cetak Windows biasa sebagai cadangan.

## 3. Ekspor dan impor selektif (Pengaturan > Ekspor dan impor selektif)
**Ekspor data pilihan**
- Centang jenis data: *Stok & produk*, *Transaksi*, atau keduanya.
- Cari, filter tanggal (transaksi), lalu centang item tertentu. Hasilnya satu file `.json`.
- **Unduh cadangan** (tombol lama) tetap untuk cadangan seluruh database termasuk akun dan pengaturan.

**Impor data**
1. Pilih file `.json` Kasirku (cadangan lengkap atau hasil ekspor selektif).
2. Centang item yang ingin dimasukkan. Label *Baru* / *Sudah ada* membantu memilih.
3. Pilih mode:
   - **Tambahkan**: hanya item baru; yang sudah ada tidak diubah.
   - **Timpa yang sudah ada**: yang sudah ada diperbarui sesuai file, yang baru ditambahkan.
   - **Ganti semua**: data lama jenis itu dihapus lalu diisi hanya dengan item yang dicentang (perlu konfirmasi dua kali).
4. Produk dicocokkan lewat ID, lalu SKU, lalu nama. Transaksi lewat ID. Impor transaksi tidak mengubah stok.
5. Sebelum impor, salinan pengaman otomatis disimpan.

## 3b. Arsip dan purge transaksi (Pengaturan > Arsip dan purge transaksi)
Supaya aplikasi tetap ringan, transaksi lama bisa disimpan ke file lalu dihapus dari database aktif.

1. **Arsipkan transaksi lama...**: pilih tanggal batas (atau tombol 3 bulan / 6 bulan / 1 tahun lalu). Aplikasi menampilkan jumlah transaksi, omzet, dan periode yang akan diarsipkan. Transaksi hari ini tidak bisa diarsipkan.
2. **Buat file arsip**: file `kasirku-arsip-<tanggal>_sd_<tanggal>.json.gz` (terkompresi, sekitar 3% dari ukuran asli) disimpan lewat dialog simpan. Simpan di flashdisk atau cloud.
3. **Verifikasi**: pilih file yang baru Anda simpan. Aplikasi memeriksa jumlah dan isi transaksinya. Tombol **Purge sekarang** baru aktif setelah file cocok (ada juga "Purge tanpa verifikasi" dengan konfirmasi dua kali).
4. **Purge**: transaksi itu dihapus dari database aktif. Salinan pengaman disimpan lebih dulu, dan stok tidak berubah. Jika ada perubahan data sejak arsip dibuat, purge ditolak dan arsip harus dibuat ulang.

**Melihat arsip kembali**: **Muat arsip dari file...** lalu **Buka**. Arsip dimuat di tempat terpisah, hanya baca (cari, filter tanggal, ringkasan omzet, rincian item), dan **tidak digabung** dengan transaksi aktif, laporan, atau stok. Jika sudah tidak diperlukan, klik **Hapus** pada daftar arsip (purge arsip); file aslinya tetap aman di tempat Anda menyimpannya dan bisa dimuat lagi kapan saja.

Jika suatu saat ingin menggabungkan arsip ke data aktif, pakai **Impor data** (file arsip `.json.gz` juga bisa dibaca di sana).

Uji kecepatan (browser): 18.750 transaksi diarsipkan dalam sekitar 1,4 detik, purge sekitar 3 detik.

## 3c. Scan barcode
Barcode dicocokkan dengan kolom **SKU / kode produk**. Isi SKU setiap produk dengan angka barcode di kemasannya (EAN-13, UPC-A, dll.).

- **Scanner USB / Bluetooth mode keyboard** (paling umum): langsung dikenali, tanpa pengaturan. Aplikasi membedakan scan dari ketikan manusia lewat kecepatan tombol. Jika scanner Bluetooth sering tidak terbaca, ubah **Pengaturan > Pemindai barcode > Kecepatan scanner** ke *Lambat*.
- **Kasir**: scan menambah barang ke pesanan (scan lagi = jumlah naik; stok habis ditolak). Mengetik SKU lalu Enter di kolom cari juga bekerja.
- **Form produk**: scan mengisi kolom SKU dan memperingatkan jika SKU sudah dipakai.
- **Stok**: scan membuka restok produk tersebut. Tombol **Terima barang (scan)** untuk menerima banyak barang sekaligus: scan berulang menambah jumlah, bisa diubah, lalu simpan. Barcode yang belum terdaftar bisa langsung dibuatkan produknya.
- **Barcode tak dikenal**: muncul tawaran *Tambah produk baru* dengan SKU terisi.
- **Scanner serial / COM**: Pengaturan > Pemindai barcode > Pilih port.
- **Kamera**: tombol Kamera di Kasir (jika Windows/Chromium mendukung `BarcodeDetector`).
- Tes: Pengaturan > Pemindai barcode > kolom *Tes pemindai*.

## 4. Membangun sendiri
`npm install` lalu `npm start` untuk menjalankan, `npm run dist` untuk membuat installer (di Windows). Workflow GitHub Actions `build-desktop.yml` membuat installer otomatis dan menerbitkannya di Releases.

## Catatan jujur
Alur cetak, port serial, USB dan Bluetooth diuji dengan perangkat tiruan dan Electron asli di Linux. Cetak RAW lewat driver Windows, port COM, USB dan Bluetooth sungguhan belum diuji dengan XP-58IIZ asli. Lakukan tes cetak dulu sebelum dipakai di toko.
