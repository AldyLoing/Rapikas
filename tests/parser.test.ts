import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaBuktiTransfer } from "../lib/parser.ts";

const inti = (teks: string) => { const { jumlah, tanggal, referensi, pihak, jenis } = bacaBuktiTransfer(teks); return [jumlah, tanggal, referensi, pihak, jenis]; };

test("dua kolom dengan biaya admin memakai total", () => {
  assert.deepEqual(inti("Transfer Berhasil\nTanggal 25 Des 2026 14:32\nPenerima Toko Contoh\nNominal Rp 1.250.000\nBiaya Admin Rp 2.500\nTotal Rp 1.252.500\nNo. Referensi TRX20261225001"),
    [1252500, "2026-12-25", "TRX20261225001", "Toko Contoh", "keluar"]);
});
test("label di atas nilai dan format 1,875,000.00", () => {
  assert.deepEqual(inti("Tanggal Transaksi\n7 Agustus 2026, 20:41 WITA\nNama Penerima\nSiti Contoh\nJumlah Transfer\nIDR 1,875,000.00\nNomor Referensi\nFT26219ABC88"),
    [1875000, "2026-08-07", "FT26219ABC88", "Siti Contoh", "keluar"]);
});
test("nomor rekening tidak dianggap jumlah", () => {
  assert.deepEqual(inti("Tanggal 03/11/2026\nRekening Tujuan 1234567890\nPenerima PT Contoh Jaya\nJumlah Rp 12.345.678,00"),
    [12345678, "2026-11-03", null, "PT Contoh Jaya", "keluar"]);
});
test("saldo tidak ikut jadi pilihan, uang masuk dikenali", () => {
  const d = bacaBuktiTransfer("Uang Masuk\nDari Budi Contoh\nNominal Rp50.000\nSaldo Rp900.000");
  assert.deepEqual([d.jenis, d.pihak, d.nominal], ["masuk", "Budi Contoh", [{ label: "Nominal", nilai: 50000 }]]);
});
test("tanggal yang tidak ada ditolak, transaksi gagal ditandai", () => {
  const d = bacaBuktiTransfer("Transaksi Gagal\nTanggal 31/02/2026\nTotal Rp10.000");
  assert.deepEqual([d.tanggal, d.gagal], [null, true]);
});
test("struk belanja memakai total, bukan subtotal, tunai, atau kembalian", () => {
  const d = bacaBuktiTransfer("TOKO CONTOH\n25/12/2026 14:32\nSUBTOTAL 80.000\nPPN 8.800\nTOTAL 88.800\nTUNAI 100.000\nKEMBALI 11.200");
  assert.deepEqual([d.jumlah, d.tanggal], [88800, "2026-12-25"]);
});
