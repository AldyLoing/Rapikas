import type { Rincian } from "./struk";

export type Jenis = "masuk" | "keluar" | "pindah";
export type Transaksi = {
  id: string; jumlah: number; jenis: Jenis; kategori: string; tanggal: string;
  pihak: string; referensi: string; catatan: string; dibuat: string; rincian?: Rincian | null;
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

/** Transfer antar dompet sendiri tidak dihitung sebagai masuk atau keluar. */
export function jumlahkan(data: Transaksi[], bulan: string) {
  const r = { masuk: 0, keluar: 0, kategori: {} as Record<string, number> };
  for (const t of data) {
    if (!t.tanggal.startsWith(bulan) || t.jenis === "pindah") continue;
    r[t.jenis] += t.jumlah;
    if (t.jenis === "keluar") r.kategori[t.kategori] = (r.kategori[t.kategori] ?? 0) + t.jumlah;
  }
  return r;
}
export const kategoriLama = (data: Transaksi[], pihak: string, jenis: Jenis) =>
  pihak ? urut(data).find((t) => t.jenis === jenis && t.pihak.toLowerCase() === pihak.toLowerCase())?.kategori : undefined;

/** Angka contoh untuk tampilan awal. Tidak pernah disimpan. */
export function dataContoh(): Transaksi[] {
  const kini = hariIni(), pola: [string, Jenis, string, string, number][] = [
    ["01", "masuk", "Gaji", "Gaji bulanan", 6500000], ["05", "keluar", "Tagihan", "Listrik dan internet", 640000], ["07", "keluar", "Belanja", "Belanja mingguan", 875000],
    ["10", "keluar", "Transportasi", "Bensin", 300000], ["12", "keluar", "Makanan", "Makan di luar", 720000], ["18", "keluar", "Hiburan", "Nonton dan langganan", 210000]];
  return [1, 0.92, 1.18, 0.85, 1.05, 0.97].flatMap((k, i) => pola.map(([hari, jenis, kategori, pihak, n], j) => ({
    id: `contoh-${i}-${j}`, tanggal: `${geser(kini.slice(0, 7), -i)}-${hari}`, jenis, kategori, pihak, referensi: "", catatan: "", dibuat: "",
    jumlah: jenis === "masuk" ? n : Math.round((n * k * (1 + ((i * j) % 4) / 10)) / 1000) * 1000,
  }))).filter((t) => t.tanggal <= kini);
}
