// Nota toko dan slip mesin kartu dari pembelian yang sama tidak boleh tercatat dua kali.
import type { Transaksi } from "./transaksi.ts";

const UMUM = new Set(["mall", "plaza", "city", "surabaya", "jakarta", "denpasar", "bali", "pakuwon", "toko", "store", "center", "centre", "trade", "level", "lantai", "unit", "indonesia"]);
const kata = (s: string) => s.toLowerCase().split(/[^\p{L}\d]+/u).filter((k) => k.length >= 3 && !UMUM.has(k));
const beda = (a: string, b: string) => { let l = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; } return l[b.length]; };
const miripNama = (a: string, b: string) => { const kb = kata(b); return kata(a).some((x) => kb.some((y) => x === y || (x.length > 4 && y.length > 4 && (x.slice(0, 5) === y.slice(0, 5) || beda(x, y) <= Math.floor(Math.min(x.length, y.length) / 4))))); };
const selisihHari = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

export type Kembar = { lama: Transaksi; sebagian: boolean };
/** Cari catatan yang kemungkinan pembelian yang sama. "sebagian" = slip hanya membayar sebagian dari nota. */
export function cariKembar(data: Transaksi[], t: Transaksi, hari = 1): Kembar | null {
  if (!t.jumlah || !t.tanggal) return null;
  const dekat = data.filter((x) => x.id !== t.id && x.jenis === t.jenis && selisihHari(x.tanggal, t.tanggal) <= hari);
  const sama = dekat.filter((x) => Math.abs(x.jumlah - t.jumlah) <= 100); // slip kadang membuang sen atau pembulatan
  const pas = sama.find((x) => miripNama(x.pihak, t.pihak)) ?? sama[0] ?? dekat.find((x) => miripNama(x.pihak, t.pihak) && Math.abs(x.jumlah - t.jumlah) <= x.jumlah * 0.01); // satu angka bisa salah baca
  if (pas) return { lama: pas, sebagian: false };
  const bagian = dekat.find((x) => miripNama(x.pihak, t.pihak) && ((t.rincian?.slip && t.jumlah < x.jumlah && !x.rincian?.slip) || (x.rincian?.slip && x.jumlah < t.jumlah && !t.rincian?.slip)));
  return bagian ? { lama: bagian, sebagian: true } : null;
}

/** Satukan dua catatan: rincian dari nota toko, kartu dan nomor referensi dari slip. */
export function gabungkan({ lama, sebagian }: Kembar, baru: Transaksi): Transaksi {
  const baruNota = !!lama.rincian?.slip && !baru.rincian?.slip, nota = baruNota ? baru : lama, lain = baruNota ? lama : baru;
  const { slip: _, ...rincian } = { ...lain.rincian, ...nota.rincian };
  return { ...lama, pihak: nota.pihak || lain.pihak, kategori: nota.kategori === "Lainnya" ? lain.kategori : nota.kategori, jumlah: sebagian ? Math.max(lama.jumlah, baru.jumlah) : lama.jumlah, referensi: lama.referensi || baru.referensi, catatan: lama.catatan || baru.catatan, sumber: lama.sumber || baru.sumber || "", rincian: Object.keys(rincian).length ? rincian : lama.rincian };
}
