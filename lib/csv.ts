// Membaca berkas CSV mutasi dari KlikBCA. Namanya kadang berakhiran .xls walau isinya teks.
import { kategoriMutasi, rapikanNama, type HasilMutasi, type Mutasi } from "./mutasi.ts";

const kolom = (baris: string) => (baris.match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g) ?? []).map((k) => k.replace(/,$/, "").replace(/^"([\s\S]*)"$/, "$1").replace(/""/g, '"').replace(/^'/, ""));
const sen = (s: string) => /^[\d,]*\.\d{2}$/.test(s.trim()) ? Number(s.replace(/\D/g, "")) : NaN;
const potong = (s: string) => s.match(/.{1,18}/g) ?? [];
const rapat = (s: string) => s.replace(/\s+/g, " ").trim();

/** KlikBCA menulis keterangan dalam potongan 18 huruf: jumlah, berita transfer, lalu nama. Biller memakai 12 huruf pertama. */
function uraikan(ket: string, jumlah: string): { nama: string; berita: string } {
  const letak = ket.indexOf(jumlah), biller = ket.match(/\/FTFVA\/[A-Z0-9]+\/(.{1,12})(.*)$/), masukLain = ket.match(/\bDR \d{3} (.+)$/) ?? ket.match(/ CR \d\d\/\d\d [A-Z0-9]+\s+(.+)$/);
  if (biller) return { nama: biller[1].trim(), berita: rapat(potong(biller[2]).filter((x) => !/^\d+\s*$/.test(x)).join("")) };
  if (/\/FTSCY\//.test(ket) && letak > 0) { const bagian = potong(ket.slice(letak + 18).trimEnd()); return { nama: rapat(bagian.at(-1) ?? ""), berita: rapat(bagian.slice(0, -1).join("")) }; }
  return { nama: masukLain?.[1].trim() ?? "", berita: "" };
}

export function bacaCsv(teks: string): HasilMutasi | null {
  const baris = teks.replace(/^\uFEFF/, "").split(/\r?\n/).map(kolom), kepala = baris.findIndex((b) => /^tanggal/i.test(b[0]) && /^keterangan/i.test(b[1] ?? "") && /^cabang/i.test(b[2] ?? ""));
  if (kepala < 0) return null;
  const penutup = (nama: RegExp) => { const b = baris.find((x) => nama.test(x[0]) && x[1] === "="); return b ? sen(b[2]) : NaN; };
  const hasil: Mutasi[] = []; let saldo = penutup(/^saldo awal/i), cocok = !Number.isNaN(saldo);
  for (const [tgl, ket, , jumlah, arah, akhir] of baris.slice(kepala + 1)) {
    const t = tgl.match(/^(\d\d)\/(\d\d)\/(\d{4})$/), nilai = sen(jumlah ?? "");
    if (!t || Number.isNaN(nilai)) { if (ket && ket !== "=") cocok = false; continue; }
    const masuk = arah === "CR", asli = ket.replace(/\s+/g, " ").trim();
    saldo += masuk ? nilai : -nilai; if (saldo !== sen(akhir)) { cocok = false; saldo = sen(akhir); }
    if (nilai < 50) continue;
    const { nama, berita } = uraikan(ket, jumlah);
    hasil.push({ tanggal: `${t[3]}-${t[2]}-${t[1]}`, masuk, jumlah: Math.round(nilai / 100), referensi: "", asli, berita, ...kategoriMutasi(asli, masuk, nama && rapikanNama(nama), berita) });
  }
  if (saldo !== penutup(/^saldo akhir/i)) cocok = false;
  return hasil.length ? { baris: hasil, cocok, lewatiValas: 0, bank: "BCA" } : null;
}
