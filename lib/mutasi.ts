// Membaca tabel mutasi rekening dari teks PDF. CSV BCA ada di csv.ts. Dibuat umum (tanggal, keterangan, debit, kredit, saldo) dan diuji dengan format Danamon.
import { tebakKategori, tebakMasuk } from "./kategori.ts";
import { cariKembar } from "./ganda.ts";
import { bankMutasi } from "./sumber.ts";
import type { Transaksi } from "./transaksi.ts";

export type BarisPdf = { y?: number; teks: string; kata: { x: number; x2: number; s: string }[] };
export type Mutasi = { tanggal: string; jenis: "masuk" | "keluar" | "pindah"; masuk: boolean; jumlah: number; nama: string; kategori: string; referensi: string; asli: string; berita?: string };
export type HasilMutasi = { baris: Mutasi[]; cocok: boolean | null; lewatiValas: number; bank: string };

const BULAN: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const UANG = /^\(?[-+]?(?:rp\.?\s*)?\(?\d{1,3}(?:([.,])\d{3})*(?:[.,]\d{2})\)?-?$|^[-+]?\d{1,3}(?:[.,]\d{3})+$|^[-+]\d{1,3}$/i;
/** Nilai dalam sen, supaya pencocokan saldo tepat. */
const sen = (s: string) => Number(s.replace(/\D/g, "")) * (/[.,]\d{2}\)?-?$/.test(s) ? 1 : 100) * (/^\(?-|\)$|-$/.test(s) ? -1 : 1);

function tanggalAwal(teks: string, tahun: number): [string, string] | null {
  const iso = teks.match(/^(\d{4})-(\d\d)-(\d\d)\b/), m = iso ? null : teks.match(/^(\d{1,2})[\s\/.-]([a-z]{3,9}|\d{1,2})(?:[\s\/.-](\d{4}|\d{2})(?![\d.,]))?(?=\s|$)/i);
  if (!iso && !m) return null;
  const y = iso ? +iso[1] : m![3] ? +m![3] + (m![3].length === 2 ? 2000 : 0) : tahun, b = iso ? +iso[2] : BULAN[m![2].slice(0, 3).toLowerCase()] ?? +m![2], d = iso ? +iso[3] : +m![1];
  const t = new Date(Date.UTC(y, b - 1, d));
  if (!b || y < 2000 || t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) return null;
  return [t.toISOString().slice(0, 10), (iso ?? m)![0]];
}

const NAMA: [RegExp, string, string?][] = [
  [/credit interest|bunga (?:tabungan|rekening)|^bunga\b|interest/i, "Bunga tabungan"],
  [/tax deducted|pajak bunga|^pajak\b/i, "Pajak bunga tabungan", "Lainnya"],
  [/^ib pmt/i, "Pembayaran internet banking", "Tagihan"],
  [/biaya adm|admin(?:istration)? fee|^admin (?:rekening|kartu)/i, "Biaya admin", "Tagihan"],
  [/^kpn\b.*?\b(ori|sr|sbr|st)\d+/i, "Kupon obligasi"],
];
export const rapikanNama = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s&/(-])\p{L}/gu, (c) => c.toUpperCase()) : s);
function kenaliNama(asli: string): [string, string | undefined] {
  for (const [pola, nama, kategori] of NAMA) if (pola.test(asli)) return [nama, kategori];
  const nama = asli.replace(/^QRIS\s*\d{6,}\s*/i, "").replace(/^POS\s+\d+\s+(?:POS\d+\s*)?/i, "").replace(/\b[A-Z]{0,4}\d{7,}[A-Z\d]*\b/g, " ").replace(/\s+/g, " ").replace(/^[\s\-/|:]+|[\s\-/|:]+$/g, "");
  return [rapikanNama(nama || asli).slice(0, 120), /pembayaran|payment|tagihan/i.test(asli) ? "Tagihan" : undefined];
}

/** Nama, jenis, dan kategori satu baris. `nama` dan `berita` diisi kalau berkasnya sudah memisahkannya. */
export function kategoriMutasi(asli: string, masuk: boolean, namaJadi = "", berita = ""): Pick<Mutasi, "nama" | "jenis" | "kategori"> {
  const [tebakan, kategori] = kenaliNama(asli), nama = namaJadi || tebakan;
  if (/top\s?up\s.*(shopee|go\s?pay|ovo|dana|linkaja)/i.test(asli)) return { nama, jenis: "pindah", kategori: "Antar dompet" }; // isi saldo dompet sendiri bukan pengeluaran
  if (masuk) return { nama, jenis: "masuk", kategori: tebakMasuk(berita || asli) ?? "Lainnya" };
  return { nama, jenis: "keluar", kategori: (namaJadi ? undefined : kategori) ?? tebakKategori(`${nama} ${namaJadi ? berita : asli}`) ?? "Lainnya" };
}

export function bacaMutasi(halaman: BarisPdf[][]): HasilMutasi | null {
  const semua = halaman.flat(), teks = semua.map((b) => b.teks).join("\n");
  if (!/saldo|balance/i.test(teks) || !/debe?t|kredit|credit|mutasi|\bdb\b|\bcr\b/i.test(teks)) return null;
  const tahun = Number(teks.match(/(?:periode|period|\b[a-z]{3,9})\D{0,12}(20\d\d)/i)?.[1] ?? new Date().getFullYear());
  let kolom: { debit?: number; kredit?: number; saldo?: number } = {}, valas = false, saldo: number | null = null, terakhir: Mutasi | null = null, lewatiValas = 0, dicek = 0, beda = 0;
  const hasil: Mutasi[] = []; let tunda: BarisPdf | null = null;

  for (let b of semua) {
    // BNI: tanggal, jumlah, dan jam dicetak di tiga ketinggian yang berbeda, jadi disatukan dulu
    const awalan = tanggalAwal(b.teks, tahun), angkaSaja = b.kata.every((k) => k.s.split(/\s+/).every((s) => UANG.test(s)));
    if (tunda && angkaSaja && Math.abs((tunda.y ?? 0) - (b.y ?? 0)) <= 14) { b = { teks: `${tunda.teks} ${b.teks}`, kata: [...tunda.kata, ...b.kata], y: b.y }; tunda = null; }
    else if (awalan && !b.kata.some((k) => k.s.split(/\s+/).some((s) => UANG.test(s)))) { tunda = b; continue; }
    else tunda = null;
    b = { ...b, teks: b.teks.replace(/^\d{2}[:.]\d{2}[:.]\d{2}\s*(?:WIB|WITA|WIT)?\s*/i, "") }; if (!b.teks) continue;
    const t = tanggalAwal(b.teks, tahun), uang = b.kata.flatMap((k) => k.s.split(/\s+/).map((s) => ({ s, x2: k.x2 }))).filter((k) => UANG.test(k.s));
    if (!t || !uang.length) {
      // Judul bagian dan kepala kolom: tentukan mata uang serta letak kolomnya
      const mata = b.teks.match(/\((IDR|USD|EUR|GBP|AUD|NZD|CAD|SGD|JPY|HKD|CNY|SAR|CHF)\)/i)?.[1];
      const cari = (r: RegExp) => b.kata.find((k) => r.test(k.s))?.x2, debit = cari(/debe?t|keluar/i), kredit = cari(/kredit|credit|masuk/i), akhir = cari(/saldo|balance/i);
      if (mata && (!uang.length)) { const baru = mata.toUpperCase() !== "IDR"; if (baru !== valas || /\)\s*-\s*\d/.test(b.teks)) saldo = null; valas = baru; }
      if (debit && kredit) kolom = { debit, kredit, saldo: akhir };
      const awal = /saldo awal|initial balance|beginning balance|opening balance/i.test(b.teks) && uang.length === 1; if (awal) saldo = sen(uang[0].s);
      if (debit || kredit || awal || /^(total|saldo|page|halaman|rincian|tanggal)\b|_$/i.test(b.teks) || uang.length) { if (!/^_$/.test(b.teks)) terakhir = null; }
      else if (terakhir) {
        // Baris lanjutan: kode panjang menjadi nomor referensi, sisanya menambah keterangan
        if (!terakhir.referensi && /^[A-Z0-9/-]{10,80}$/i.test(b.teks) && /\d{4}/.test(b.teks)) terakhir.referensi = b.teks;
        else if (terakhir.asli.length < 160) terakhir.asli += " " + b.teks;
      }
      continue;
    }
    if (valas) { lewatiValas++; terakhir = null; continue; }
    const ket = b.teks.slice(t[1].length).trim();
    if (/saldo awal|beginning balance|opening balance/i.test(ket)) { saldo = sen(uang.at(-1)!.s); terakhir = null; continue; }
    const adaSaldo = uang.length > 1, akhir = adaSaldo ? sen(uang.at(-1)!.s) : null, nilai = uang.slice(0, adaSaldo ? -1 : undefined).filter((u) => sen(u.s) !== 0).at(-1);
    if (!nilai) continue;
    const mutlak = Math.abs(sen(nilai.s)), ekor = b.teks.slice(b.teks.lastIndexOf(nilai.s) + nilai.s.length).match(/^\s*(DB|DR|CR|K|D)\b/i)?.[1]?.toUpperCase();
    // Urutan bukti arah uang: selisih saldo, tanda minus, kode DB/CR, lalu letak kolom
    let masuk: boolean | null = null;
    if (akhir !== null && saldo !== null) { dicek++; if (saldo + mutlak === akhir) masuk = true; else if (saldo - mutlak === akhir) masuk = false; else beda++; }
    if (masuk === null) masuk = sen(nilai.s) < 0 ? false : ekor ? ["CR", "K"].includes(ekor) : kolom.debit && kolom.kredit ? Math.abs(nilai.x2 - kolom.kredit) < Math.abs(nilai.x2 - kolom.debit) : false;
    if (akhir !== null) saldo = akhir;
    let asli = ket; for (const u of uang) asli = asli.replace(u.s, " "); asli = asli.replace(/\s+(DB|DR|CR)\b/i, "").replace(/\s+/g, " ").trim();
    terakhir = { tanggal: t[0], jenis: masuk ? "masuk" : "keluar", masuk, jumlah: Math.round(mutlak / 100), nama: "", kategori: "", referensi: "", asli };
    if (terakhir.jumlah > 0) hasil.push(terakhir);
  }
  if (!hasil.length) return null;
  for (const m of hasil) {
    const bersih = m.asli.replace(/^(?:transfer|virtual account|e-?wallet|pembayaran qris|lainnya|biaya)\s+(?=\S)/i, "").replace(/^(?:[A-Z]{3,8}\s+)?-\s+/, "");
    const [nama, kategori] = kenaliNama(bersih), h = kategoriMutasi(m.asli, m.masuk, nama, m.asli);
    Object.assign(m, h, h.jenis === "keluar" && kategori && { kategori });
  }
  return { baris: hasil, cocok: dicek ? beda === 0 : null, lewatiValas, bank: bankMutasi(teks) };
}

/** "sudah" = pasti sama, "mirip" = tanggal dan jumlahnya sama dengan catatan lain. */
export function cekGanda(m: Mutasi, data: Transaksi[]): "sudah" | "mirip" | null {
  const ref = m.referensi.toLowerCase(), sama = data.filter((t) => t.tanggal === m.tanggal && t.jenis === m.jenis && t.jumlah === m.jumlah);
  if (ref ? data.some((t) => t.referensi.toLowerCase() === ref) : sama.some((t) => t.pihak.toLowerCase() === m.nama.toLowerCase())) return "sudah";
  return cariKembar(data.filter((t) => !ref || !t.referensi || !t.catatan.startsWith("Mutasi")), { ...m, id: "", pihak: m.nama, catatan: "", dibuat: "" }, 2) ? "mirip" : null;
}
