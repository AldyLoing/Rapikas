import assert from "node:assert/strict";
import { test } from "node:test";
import { dariAi, type HasilAi } from "../lib/ai.ts";

const nota: HasilAi = { jenis_dokumen: "struk_atau_nota", arah: "keluar", tempat_atau_penerima: "Klinik Contoh", tanggal: "2026-12-21", total: 144600, kategori: "Kesehatan", nomor_referensi: "", alamat: "Jalan Contoh 1", telepon: "", npwp: "", nomor_nota: "G 000001", jenis_pesanan: "", kasir: "", pelanggan: "Rina", metode_bayar: "", subtotal: 0, diskon: 0, pajak: 0, biaya_layanan: 0, dibayar: 0, kembalian: 0, barang: [{ nama: "Obat A", banyak: 5, total: 59000 }, { nama: "Obat B", banyak: 10, total: 85600 }], perlu_dicek: [] };

test("nota lengkap menjadi isi formulir, kolom kosong dibuang", () => {
  const d = dariAi(nota, "2026-12-26");
  assert.deepEqual([d.jumlah, d.tanggal, d.pihak, d.kategori, d.peringatan], [144600, "2026-12-21", "Klinik Contoh", "Kesehatan", []]);
  assert.deepEqual(d.rincian, { alamat: "Jalan Contoh 1", nomor: "G 000001", pelanggan: "Rina", barang: [{ nama: "Obat A", jumlah: 5, harga: 11800, total: 59000 }, { nama: "Obat B", jumlah: 10, harga: 8560, total: 85600 }] });
});
test("kesalahan AI tertangkap: jumlah tidak cocok, tanggal mustahil, tanggal masa depan", () => {
  assert.equal(dariAi({ ...nota, total: 141600 }, "2026-12-26").peringatan.length, 1);
  assert.equal(dariAi({ ...nota, tanggal: "2026-02-31" }, "2026-12-26").tanggal, null);
  assert.equal(dariAi({ ...nota, tanggal: "2027-12-21" }, "2026-12-26").peringatan.length, 1);
});
test("pajak dan diskon ikut dihitung saat mencocokkan", () => {
  assert.deepEqual(dariAi({ ...nota, total: 154600, pajak: 15000, diskon: 5000 }, "2026-12-26").peringatan, []);
});
