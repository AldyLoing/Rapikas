import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaMutasi, cekGanda, type BarisPdf } from "../lib/mutasi.ts";

/** "x:teks | x:teks" menjadi satu baris PDF; x adalah tepi kanan kata. */
const baris = (...b: string[]): BarisPdf[] => b.map((s) => { const kata = s.split(" | ").map((k) => { const [x, ...t] = k.split(":"); return { x: 0, x2: +x, s: t.join(":") }; }); return { teks: kata.map((k) => k.s).join(" "), kata }; });

const DANAMON = baris(
  "265:DANAMON LEBIH PRO (IDR) - 900000000000", "173:1-30 November 2026/1-30 November 2026", "354:Debit/Debet (IDR) | 467:Kredit/Credit (IDR) | 571:Saldo (IDR)",
  "58:01 Nov 2026 | 230:QRIS011136000000TOKO BUKU CONTOH | 354:-110.000,00 | 569:890.000,00", "182:1101560000000001",
  "58:22 Nov 2026 | 230:POS 630000000000 POS00005 SPBU | 354:-300.000,00 | 569:590.000,00", "182:POS00005630000000000",
  "58:30 Nov 2026 | 230:Credit Interest Capitalised | 467:8.420,33 | 569:598.420,33",
  "58:30 Nov 2026 | 230:TAX Deducted | 354:-1.684,07 | 569:596.736,26", "571:Total 596.736,26",
  "265:DANAMON LEBIH PRO (USD) - 900000000000", "354:Debit/Debet (USD) | 467:Kredit/Credit (USD) | 571:Saldo (USD)", "58:30 Nov 2026 | 230:Credit Interest Capitalised | 467:15,59 | 569:18.978,43");

test("mutasi Danamon: nama, arah, kategori, referensi, dan valas dilewati", () => {
  const h = bacaMutasi([DANAMON])!;
  assert.deepEqual(h.baris.map((b) => [b.tanggal, b.jenis, b.jumlah, b.nama, b.kategori, b.referensi]), [
    ["2026-11-01", "keluar", 110000, "Toko Buku Contoh", "Belanja", "1101560000000001"], ["2026-11-22", "keluar", 300000, "Spbu", "Transportasi", "POS00005630000000000"],
    ["2026-11-30", "masuk", 8420, "Bunga tabungan", "Lainnya", ""], ["2026-11-30", "keluar", 1684, "Pajak bunga tabungan", "Lainnya", ""]]);
  assert.deepEqual([h.cocok, h.lewatiValas], [true, 1]);
});
test("format lain: tanggal tanpa tahun, kode DB/CR, saldo tidak cocok diberi tanda", () => {
  const h = bacaMutasi([baris("100:MUTASI REKENING", "100:PERIODE : DESEMBER 2026", "50:TANGGAL | 200:KETERANGAN | 400:MUTASI | 500:SALDO", "50:01/12 | 200:SALDO AWAL | 500:1,000,000.00", "50:02/12 | 200:TRSF E-BANKING WARUNG CONTOH | 400:50,000.00 DB | 500:950,000.00", "50:03/12 | 200:SETORAN | 400:200,000.00 CR | 500:1,150,000.00", "50:04/12 | 200:BELANJA | 400:10,000.00 DB | 500:999.00"),])!;
  assert.deepEqual(h.baris.map((b) => [b.tanggal, b.jenis, b.jumlah]), [["2026-12-02", "keluar", 50000], ["2026-12-03", "masuk", 200000], ["2026-12-04", "keluar", 10000]]);
  assert.equal(h.cocok, false);
});
test("bukti transfer biasa bukan mutasi, transaksi lama dikenali", () => {
  assert.equal(bacaMutasi([baris("100:Transfer Berhasil", "100:Total Rp 50.000,00")]), null);
  const [a, , c] = bacaMutasi([DANAMON])!.baris, lama = (p: object) => ({ id: "1", kategori: "", catatan: "", dibuat: "", ...p }) as never;
  assert.equal(cekGanda(a, [lama({ ...a, pihak: "x" })]), "sudah");
  assert.equal(cekGanda(c, [lama({ ...c, pihak: "Bunga tabungan" })]), "sudah");
  assert.equal(cekGanda(a, [lama({ ...a, referensi: "", pihak: "Struk toko" })]), "mirip");
  assert.equal(cekGanda(a, []), null);
});

test("susunan BNI: tanggal, jumlah, dan jam di ketinggian berbeda; isi saldo dompet bukan pengeluaran", () => {
  const b = (y: number, ...k: string[]): BarisPdf => ({ y, teks: k.join(" "), kata: k.map((s, i) => ({ x: i * 100, x2: i * 100 + 50, s })) });
  const h = bacaMutasi([[b(800, "Laporan Mutasi Rekening"), b(790, "Periode: 1 - 30 November 2026"), b(700, "Tanggal & Waktu", "Rincian Transaksi", "Nominal (IDR)", "Saldo (IDR)"), b(680, "Saldo Awal", "1,000,000"),
    b(640, "02 Nov 2026", "Transfer"), b(633, "-250,000", "750,000"), b(627, "10:55:31 WIB", "BNI - BUDI CONTOH"),
    b(600, "04 Nov 2026", "Ewallet"), b(593, "-100,000", "650,000"), b(587, "21:59:26 WIB", "TOP UP SHOPEEPAY - 080000000000"),
    b(560, "30 Nov 2026", "Lainnya"), b(553, "+3,409", "653,409"), b(547, "23:59:59 WIB", "Bunga"),
    b(520, "30 Nov 2026", "Lainnya"), b(513, "-682", "652,727"), b(507, "23:59:59 WIB", "Pajak"), b(480, "PT Bank Negara Indonesia (Persero) Tbk.")]])!;
  assert.deepEqual(h.baris.map((m) => [m.tanggal, m.jenis, m.jumlah, m.nama]), [["2026-11-02", "keluar", 250000, "Budi Contoh"], ["2026-11-04", "pindah", 100000, "Top Up Shopeepay"], ["2026-11-30", "masuk", 3409, "Bunga tabungan"], ["2026-11-30", "keluar", 682, "Pajak bunga tabungan"]]);
  assert.deepEqual([h.cocok, h.bank], [true, "BNI"]);
});
