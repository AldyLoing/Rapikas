import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaDokumen } from "../lib/struk.ts";

test("struk kafe lengkap", () => {
  const d = bacaDokumen("Cafe Contoh\nNPWP : 01.123.456.7-123.456\nRuko Contoh A1 , No : 2\n081100000000\nTake out : Take Out (T000001)\nNama Kasir : EC01@CONTOH.COM\nDate : 21/12/2026\nCustomer : Rina\nQTY Product\nPrice Total\n1 Smoked Beef Risolle\n@18,000 18,000\nTotal QTY : 1\nTotal Item : 1\nSub Total : 18,000\nTotal : 18,000\nDebit : 18,000\nChange : 0");
  assert.deepEqual([d.jumlah, d.tanggal, d.pihak, d.kategori, d.peringatan], [18000, "2026-12-21", "Cafe Contoh", "Makanan", []]);
  assert.deepEqual(d.rincian, { npwp: "01.123.456.7-123.456", layanan: "Take Out", nomor: "T000001", kasir: "EC01@CONTOH.COM", pelanggan: "Rina", metode: "Debit", telepon: "081100000000", alamat: "Ruko Contoh A1, No : 2", barang: [{ nama: "Smoked Beef Risolle", jumlah: 1, harga: 18000, total: 18000 }], subtotal: 18000, dibayar: 18000, kembalian: 0 });
});
test("huruf yang salah terbaca tetap dikenali", () => {
  const d = bacaDokumen("Cafe Contoh ee\nTake out : Take Out (1000001\nNana Kasian: SARI\n... Price Total\n1 Smoked Beef Risolle\n818,000 18,000\nTotal O1Y : 1\nSub Total : 18,000\nTotal : 18,000\nDebit 18,000\nChange : 0");
  assert.deepEqual([d.jumlah, d.pihak, d.rincian?.kasir, d.rincian?.barang?.[0].harga], [18000, "Cafe Contoh", "SARI", 18000]);
});
test("struk minimarket: jumlah, harga, dan total sebaris", () => {
  const d = bacaDokumen("CONTOH MART\nJL. CONTOH NO 10\n25.12.26 14:32 KASIR: SARI\nROTI TAWAR 2 9.000 18.000\nSUSU UHT 1L 1 22.500 22.500\nHARGA JUAL : 40.500\nTOTAL : 40.500\nTUNAI : 50.000\nKEMBALI : 9.500");
  assert.deepEqual([d.jumlah, d.kategori, d.rincian?.metode, d.rincian?.kembalian, d.rincian?.barang?.map((b) => [b.jumlah, b.harga])], [40500, "Belanja", "Tunai", 9500, [[2, 9000], [1, 22500]]]);
});
test("restoran dengan pajak dan layanan, barang tidak cocok diberi peringatan", () => {
  const d = bacaDokumen("RM Contoh\nKasir: Budi\nTanggal: 24/12/2026\n2x Nasi Goreng 50.000\nSubtotal 65.000\nPB1 10% 6.500\nService Charge 3.250\nGrand Total 74.750\nQRIS 74.750");
  assert.deepEqual([d.jumlah, d.rincian?.pajak, d.rincian?.servis, d.rincian?.metode, d.peringatan.length], [74750, 6500, 3250, "QRIS", 1]);
});
test("bukti transfer tidak dianggap struk", () => {
  assert.equal(bacaDokumen("Transfer Berhasil\nPenerima Toko Contoh\nNominal Rp 50.000\nBiaya Admin Rp 2.500\nTotal Rp 52.500").rincian, null);
});
