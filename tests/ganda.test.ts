import assert from "node:assert/strict";
import { test } from "node:test";
import { cariKembar, gabungkan } from "../lib/ganda.ts";
import { bacaDokumen } from "../lib/struk.ts";
import { sumberKartu } from "../lib/sumber.ts";
import type { Transaksi } from "../lib/transaksi.ts";

const kini = new Date("2026-12-26T10:00:00"), t = (p: Partial<Transaksi>): Transaksi => ({ id: "a", jumlah: 0, jenis: "keluar", kategori: "Lainnya", tanggal: "2026-12-18", pihak: "", referensi: "", catatan: "", dibuat: "", ...p });
const NOTA = "Playground Cafe Contoh\nNo : PSCC001\nDate : 18-12-2026 17:15\nPurpose : DINE IN\nCashier : Tri\nChicken Karage 42.000\n1x @42.000\nMayo Pedas 0\n1x @0\nClassic Fries 25.000\n1x @25.000\n2 items\nSubtotal : 67.000\nPB1 : 6.700\nGrand Total : 73.700\nEDC BCA : 73.700";
const SLIP = "BCA\nPLAYGROUND CAFE CONTOH\nLEVEL 1\nTERM# C2IZ0000 MERC# 000000000000\nCARD TYPE JCB\n************4321\nCONTACTLESS SALE DATE/TIME 18 DEC,26 17:14\nBATCH : 000053 TRACE NO: 000424\nREF.NO. 000437 APPR.CODE 000000\nTOTAL Rp.73,700\nAP/AL : JCB Credit\n** Cardholder Copy **";

test("nota toko: harga di baris nama, tambahan Rp0 diabaikan", () => {
  const d = bacaDokumen(NOTA, kini);
  assert.deepEqual([d.jumlah, d.tanggal, d.kategori, d.peringatan], [73700, "2026-12-18", "Makanan", []]);
  assert.deepEqual(d.rincian?.barang?.map((b) => [b.nama, b.jumlah, b.total]), [["Chicken Karage", 1, 42000], ["Classic Fries", 1, 25000]]);
});
test("slip mesin kartu: tempat, bukan nama banknya", () => {
  const d = bacaDokumen(SLIP, kini);
  assert.deepEqual([d.jumlah, d.tanggal, d.pihak, d.referensi, d.rincian?.slip, d.rincian?.kartu, d.sumber], [73700, "2026-12-18", "Playground Cafe Contoh", "000437", true, "4321", ""]);
});
test("nota dan slip yang sama digabung, isi nota dipertahankan", () => {
  const n = bacaDokumen(NOTA, kini), s = bacaDokumen(SLIP, kini);
  const nota = t({ jumlah: n.jumlah!, pihak: n.pihak!, kategori: "Makanan", rincian: n.rincian }), slip = t({ id: "b", jumlah: s.jumlah!, pihak: s.pihak!, referensi: s.referensi!, rincian: s.rincian, sumber: "Danamon" });
  for (const [lama, baru] of [[nota, slip], [slip, nota]]) {
    const g = gabungkan(cariKembar([lama], baru)!, baru);
    assert.deepEqual([g.id, g.jumlah, g.kategori, g.sumber, g.referensi, g.rincian?.barang?.length, g.rincian?.kartu, g.rincian?.slip], [lama.id, 73700, "Makanan", "Danamon", "000437", 2, "4321", undefined]);
  }
});
test("slip yang membayar sebagian dikenali, transaksi lain tidak", () => {
  const nota = t({ jumlah: 400000, pihak: "Kopitiam Contoh" });
  assert.equal(cariKembar([nota], t({ id: "b", jumlah: 150000, pihak: "Kopitiam Contoh Pcm", rincian: { slip: true } }))?.sebagian, true);
  assert.equal(cariKembar([nota], t({ id: "b", jumlah: 150000, pihak: "Timezone", rincian: { slip: true } })), null);
  assert.equal(cariKembar([nota], t({ id: "b", jumlah: 400000, tanggal: "2026-12-25" })), null);
});
test("kartu yang sama mengingat banknya", () => {
  assert.equal(sumberKartu([t({ sumber: "Danamon", rincian: { kartu: "1234" } })], "1234"), "Danamon");
  assert.equal(sumberKartu([], "1234"), "");
});
