import assert from "node:assert/strict";
import { test } from "node:test";
import { tebakKategori as t, tebakMasuk } from "../lib/kategori.ts";
import { pilihKategori, type Transaksi } from "../lib/transaksi.ts";

const b = (...n: (string | [string, number])[]) => n.map((x) => (typeof x === "string" ? { nama: x, total: 10000 } : { nama: x[0], total: x[1] }));
const cek = (daftar: [string, string | undefined][]) => { for (const [nama, harap] of daftar) assert.equal(t(nama), harap, nama); };

test("dari nama tempat", () => cek([
  ["Cafe Goede", "Makanan"], ["Bakmi Ernie", "Makanan"], ["Coffee and bit", "Makanan"], ["Ijooz Bali", "Makanan"], ["Toko Roti Contoh", "Makanan"], ["GrabFood", "Makanan"], ["Pizzapizzapizz", "Makanan"], ["The Champion", undefined],
  ["Klinik Medika Utama 2", "Kesehatan"], ["Apotek K-24", "Kesehatan"], ["RS Contoh", "Kesehatan"], ["Toko Obat Jaya", "Kesehatan"],
  ["SPBU 34.123", "Transportasi"], ["Grab", "Transportasi"], ["PLN Prabayar", "Tagihan"], ["CGV Contoh", "Hiburan"],
  ["Indomaret 17", "Belanja"], ["Trufarm Grand", "Belanja"], ["PR Book Store", "Belanja"], ["Toko Jaya", "Belanja"], ["Budi Santoso", undefined], ["", undefined]]));
test("salah satu huruf karena OCR tetap dikenali", () => cek([["Klinlk Sehat", "Kesehatan"], ["lndomaret", "Belanja"], ["Restoram Enak", "Makanan"]]));
test("dari barang kalau tempatnya tidak jelas", () => {
  assert.equal(t("Toko Jaya", b("Nasi Goreng", "Es Teh Manis")), "Makanan");
  assert.equal(t("", b("Zinc 20mg tab", "Vometa tab")), "Kesehatan");
  assert.equal(t("", b("Pertalite")), "Transportasi");
  assert.equal(t("Toko Jaya", b("Sabun mandi", "Beras 5kg")), "Belanja");
  assert.equal(t("", b(["Kopi susu", 20000], ["Sepatu lari", 500000])), "Belanja");
});
test("tempat yang jelas mengalahkan barang", () => {
  assert.equal(t("Indomaret", b("Roti bakar", "Kopi")), "Belanja");
  assert.equal(t("Apotek Sehat", b("Sabun")), "Kesehatan");
});
test("uang masuk", () => { assert.equal(tebakMasuk("Gaji Desember"), "Gaji"); assert.equal(tebakMasuk("Bunga tabungan"), undefined); });
test("pilihan pengguna untuk tempat yang sama didahulukan", () => {
  const lama = [{ id: "1", jumlah: 1, jenis: "keluar", kategori: "Hiburan", tanggal: "2026-12-01", pihak: "Cafe Goede 1", referensi: "", catatan: "", dibuat: "" }] as Transaksi[];
  assert.equal(pilihKategori(lama, "keluar", "Cafe Goede"), "Hiburan");
  assert.equal(pilihKategori([{ ...lama[0], kategori: "Lainnya" }], "keluar", "Cafe Goede"), "Makanan");
  assert.equal(pilihKategori(lama, "pindah", "Cafe Goede"), "Antar dompet");
});
