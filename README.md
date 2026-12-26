# Rapikas

Aplikasi catatan keuangan pribadi: dashboard bulanan, pencatatan manual, dan pembaca bukti transfer (Tesseract.js) yang berjalan di browser.

Next.js 16, TypeScript, Supabase, siap untuk Vercel.

## Jalankan

    npm install
    npm run dev

Buka http://localhost:3000. Tanpa `.env.local`, aplikasi berjalan dalam **mode coba**: catatan hanya tersimpan di browser itu.

## Sambungkan Supabase

1. Buat proyek baru di Supabase.
2. Buka SQL Editor, lalu jalankan semua file di `supabase/migrations/` berurutan dari nama terkecil.
3. Salin `.env.example` menjadi `.env.local`, lalu isi URL dan publishable key. Jangan memakai secret key.
4. Di Authentication > URL Configuration, isi Site URL dengan `http://localhost:3000` dan tambahkan `http://localhost:3000/auth/callback` ke Redirect URLs.
5. Jalankan ulang `npm run dev`, lalu daftar.

Kalau hanya dipakai sendiri, matikan pendaftaran baru di pengaturan Authentication setelah akun Anda jadi.

## Deploy ke Vercel

1. Unggah folder ini ke repo GitHub, lalu impor di Vercel.
2. Isi kedua environment variable dari `.env.example` **sebelum** deploy. Nilainya ditanam saat build, jadi deploy ulang kalau berubah. Tanpa keduanya, situs tampil dalam mode coba.
3. Di Supabase, ganti Site URL ke alamat Vercel dan tambahkan `https://ALAMAT-ANDA/auth/callback` ke Redirect URLs.

## Pembaca AI (opsional)

OCR bawaan gratis tetapi hanya bisa membaca huruf cetak. Untuk nota tulisan tangan, isi `ANTHROPIC_API_KEY` di `.env.local` dan di Vercel (tandai Sensitive), lalu deploy ulang. Foto hanya dikirim kalau pengguna memilihnya.

Setiap akun yang bisa masuk juga bisa memakai kunci ini. Matikan pendaftaran baru di Supabase dan pasang batas pengeluaran di akun API.

## Susunan

| Tempat | Isi |
|---|---|
| `components/` | Layar Ringkasan, Catat, Riwayat, dan login |
| `lib/parser.ts` | Aturan membaca teks bukti transfer. Sesuaikan di sini kalau format suatu bank salah terbaca |
| `lib/sumber.ts`, `lib/ganda.ts` | Bank atau dompet asal uang, dan pencocokan nota toko dengan slip mesin kartu |
| `lib/kategori.ts` | Kata kunci untuk menebak kategori dari tempat dan barang |
| `lib/struk.ts` | Aturan membaca struk belanja: tempat, barang, pajak, cara bayar, dan tebakan kategori |
| `lib/mutasi.ts` | Aturan membaca mutasi rekening dari PDF. Diuji dengan format Danamon |
| `lib/csv.ts` | Membaca CSV mutasi dari KlikBCA, termasuk yang berakhiran `.xls` |
| `lib/pdf.ts` | Membuka PDF di browser, termasuk yang dikunci kata sandi |
| `lib/ai.ts`, `app/api/baca/` | Pembaca AI untuk foto, dipanggil dari server |
| `lib/foto.ts` | Membersihkan foto: memotong kertas, meratakan cahaya, meluruskan teks |
| `lib/ocr.ts` | Gambar menjadi teks |
| `lib/simpan.ts` | Baca dan tulis data, ke Supabase atau browser (mode coba) |
| `proxy.ts` | Menjaga halaman agar hanya bisa dibuka setelah masuk |
| `supabase/migrations/` | Tabel dan aturan akses (Row Level Security) |

`npm test` menguji aturan pembaca bukti transfer dan struk.

## Belum ada

- Lupa kata sandi
- Ekspor CSV dan anggaran per kategori
