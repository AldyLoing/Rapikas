import assert from "node:assert/strict";
import { test } from "node:test";
import { BELUM, jumlahkan, kelompokkan, type Transaksi } from "../lib/transaksi.ts";

const t = (x: Partial<Transaksi>): Transaksi => ({ id: "a", jumlah: 100, jenis: "masuk", kategori: "Lainnya", tanggal: "2026-11-02", pihak: "Kantor Contoh", referensi: "", catatan: "", dibuat: "", ...x });
const data = [t({}), t({ jumlah: 300, sumber: "BNI" }), t({ jumlah: 50, pihak: "Budi Contoh", sumber: "BNI" }), t({ jumlah: 900, jenis: "keluar" }), t({ jumlah: 700, jenis: "pindah" }), t({ jumlah: 80, tanggal: "2026-10-02" })];

test("pemasukan dikelompokkan per pengirim dan per bank, tanpa antar dompet", () => {
  assert.deepEqual(kelompokkan(data, "2026-11", "masuk", "pihak").map((k) => [k.nama, k.total, k.daftar.length]), [["Kantor Contoh", 400, 2], ["Budi Contoh", 50, 1]]);
  assert.deepEqual(kelompokkan(data, "2026-11", "masuk", "sumber").map((k) => [k.nama, k.total]), [["BNI", 350], [BELUM, 100]]);
  assert.deepEqual(jumlahkan(data, "2026-11"), { masuk: 450, keluar: 900 });
});
