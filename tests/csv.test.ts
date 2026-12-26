import assert from "node:assert/strict";
import { test } from "node:test";
import { bacaCsv } from "../lib/csv.ts";

const p = (s: string) => s.padEnd(18);
const CSV = ["No. Rekening,=,'0000000000", "Nama,=,CONTOH", "Mata Uang,=,IDR", "", "Tanggal,Keterangan,Cabang,Jumlah,,Saldo",
  "'01/11/2026,BIAYA ADM ,'0000,17000.00,DB,983000.00",
  `'03/11/2026,TRSF E-BANKING CR 0311/FTSCY/WS95031${p("200000.00")}${p("bayar stan")}BUDI CONTOH,'0001,200000.00,CR,1183000.00`,
  `'04/11/2026,TRSF E-BANKING DB 0411/FTSCY/WS95011${p("50000.00")}${p("Catering bulan Nov")}SITI CONTOH,'0001,50000.00,DB,1133000.00`,
  "'05/11/2026,BI-FAST CR TRANSFER   DR 002 YAYASAN CONTOH,'0000,45000.00,CR,1178000.00",
  "'06/11/2026,TRSF E-BANKING DB 0611/FTFVA/WS9501000000/ALLIANZ LIFE100000000000000,'0000,100000.00,DB,1078000.00",
  "'10/11/2026,TRSF E-BANKING CR 11/10 Z0000       RINA CONTOH,'0998,1000.00,CR,1079000.00",
  "'30/11/2026,BUNGA ,'0000,666.20,CR,1079666.20", "'30/11/2026,PAJAK BUNGA ,'0000,133.24,DB,1079532.96",
  "Saldo Awal,=,1000000.00", "Kredit,=,246666.20", "Debet,=,167133.24", "Saldo Akhir,=,1079532.96"].join("\n");

test("CSV KlikBCA: nama, berita, kategori, dan saldo", () => {
  const h = bacaCsv(CSV)!;
  assert.deepEqual(h.baris.map((b) => [b.tanggal.slice(8), b.jenis, b.jumlah, b.nama, b.berita, b.kategori]), [
    ["01", "keluar", 17000, "Biaya admin", "", "Tagihan"], ["03", "masuk", 200000, "Budi Contoh", "bayar stan", "Usaha"], ["04", "keluar", 50000, "Siti Contoh", "Catering bulan Nov", "Makanan"],
    ["05", "masuk", 45000, "Yayasan Contoh", "", "Lainnya"], ["06", "keluar", 100000, "Allianz Life", "", "Tagihan"], ["10", "masuk", 1000, "Rina Contoh", "", "Lainnya"],
    ["30", "masuk", 666, "Bunga tabungan", "", "Lainnya"], ["30", "keluar", 133, "Pajak bunga tabungan", "", "Lainnya"]]);
  assert.deepEqual([h.cocok, h.bank], [true, "BCA"]);
  assert.equal(bacaCsv(CSV.replace("50000.00,DB", "60000.00,DB"))!.cocok, false);
  assert.equal(bacaCsv("a,b,c\n1,2,3"), null);
});
