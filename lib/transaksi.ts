import { tebakKategori, tebakMasuk } from "./kategori.ts";
import type { Rincian } from "./struk";

export type Jenis = "masuk" | "keluar" | "pindah";
export type Transaksi = {
  id: string; jumlah: number; jenis: Jenis; kategori: string; tanggal: string;
  pihak: string; referensi: string; catatan: string; dibuat: string; rincian?: Rincian | null; sumber?: string;
};

export const KATEGORI: Record<Jenis, string[]> = {
  keluar: ["Makanan", "Belanja", "Transportasi", "Tagihan", "Kesehatan", "Hiburan", "Lainnya"],
  masuk: ["Gaji", "Usaha", "Lainnya"],
  pindah: [],
};

export const rp = (n: number) => (n < 0 ? "−" : "") + "Rp" + Math.abs(n).toLocaleString("id-ID");
export function ringkas(n: number) {
  const satu = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return n >= 1e9 ? satu(n / 1e9) + " M" : n >= 1e6 ? satu(n / 1e6) + " jt" : n >= 1e3 ? satu(n / 1e3) + " rb" : satu(n);
}
export function hariIni() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** Geser bulan "YYYY-MM" sebanyak n bulan. */
export function geser(bulan: string, n: number) {
  const [y, m] = bulan.split("-").map(Number), t = y * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
export const formatTanggal = (s: string, o: Intl.DateTimeFormatOptions) => new Date(s + "T00:00").toLocaleDateString("id-ID", o);
export const namaBulan = (b: string, o: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) => formatTanggal(b + "-01", o);
export const urut = (a: Transaksi[]) => [...a].sort((x, y) => y.tanggal.localeCompare(x.tanggal) || y.dibuat.localeCompare(x.dibuat));

export function buatId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID tidak ada di http biasa, misalnya saat dibuka dari HP lewat alamat LAN
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

/** Kelompok untuk transaksi yang bank atau dompetnya belum diisi. */
export const BELUM = "Belum diisi";

/** Total per kategori, per bank atau dompet, atau per pihak. Terbesar dulu, yang belum diisi paling akhir. */
export function kelompokkan(data: Transaksi[], bulan: string, jenis: Jenis, per: "kategori" | "sumber" | "pihak") {
  const isi = new Map<string, Transaksi[]>();
  for (const t of data) if (t.jenis === jenis && t.tanggal.startsWith(bulan)) { const k = t[per]?.trim() || BELUM; isi.set(k, [...(isi.get(k) ?? []), t]); }
  return [...isi].map(([nama, daftar]) => ({ nama, total: daftar.reduce((n, t) => n + t.jumlah, 0), daftar: daftar.sort((a, b) => b.jumlah - a.jumlah) }))
    .sort((a, b) => Number(a.nama === BELUM) - Number(b.nama === BELUM) || b.total - a.total);
}

/** Transfer antar dompet sendiri tidak dihitung sebagai masuk atau keluar. */
export function jumlahkan(data: Transaksi[], bulan: string) {
  const r = { masuk: 0, keluar: 0 };
  for (const t of data) {
    if (!t.tanggal.startsWith(bulan) || t.jenis === "pindah") continue;
    r[t.jenis] += t.jumlah;
  }
  return r;
}
const samakan = (s: string) => s.toLowerCase().replace(/[^\p{L} ]+/gu, " ").replace(/\s+/g, " ").trim(); // "Indomaret 17" dianggap sama dengan "Indomaret"
/** Pilihan Anda yang dulu untuk tempat yang sama didahulukan, lalu saran (kalau ada), lalu tebakan dari tempat dan barang. */
export function pilihKategori(data: Transaksi[], jenis: Jenis, pihak: string, barang: { nama: string; total: number }[] = [], saran?: string): string {
  if (jenis === "pindah") return "Antar dompet";
  const nama = samakan(pihak), lama = nama.length > 2 ? urut(data).find((t) => t.jenis === jenis && t.kategori !== "Lainnya" && samakan(t.pihak) === nama)?.kategori : undefined;
  return [lama, saran, jenis === "keluar" ? tebakKategori(pihak, barang) : tebakMasuk(pihak)].find((k) => k && KATEGORI[jenis].includes(k)) ?? "Lainnya";
}

/** Angka contoh untuk tampilan awal. Tidak pernah disimpan. */
export function dataContoh(): Transaksi[] {
  const kini = hariIni(), pola: [string, Jenis, string, string, number][] = [
    ["01", "masuk", "Gaji", "Gaji bulanan", 6500000], ["05", "keluar", "Tagihan", "Listrik dan internet", 640000], ["07", "keluar", "Belanja", "Belanja mingguan", 875000],
    ["10", "keluar", "Transportasi", "Bensin", 300000], ["12", "keluar", "Makanan", "Makan di luar", 720000], ["18", "keluar", "Hiburan", "Nonton dan langganan", 210000]];
  return [1, 0.92, 1.18, 0.85, 1.05, 0.97].flatMap((k, i) => pola.map(([hari, jenis, kategori, pihak, n], j) => ({
    id: `contoh-${i}-${j}`, tanggal: `${geser(kini.slice(0, 7), -i)}-${hari}`, jenis, kategori, pihak, referensi: "", catatan: "", dibuat: "", sumber: ["BCA", "BCA", "GoPay", "BCA", "GoPay", "Tunai"][j],
    jumlah: jenis === "masuk" ? n : Math.round((n * k * (1 + ((i * j) % 4) / 10)) / 1000) * 1000,
  }))).filter((t) => t.tanggal <= kini);
}
