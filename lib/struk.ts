// Mengubah teks hasil OCR struk belanja atau slip mesin kartu menjadi rincian.
// Label dicocokkan longgar karena OCR sering salah satu-dua huruf, dan angka dari beberapa bacaan saling dicocokkan.
import { tebakKategori } from "./kategori.ts";
import { dompetStruk, kartuAkhir } from "./sumber.ts";
import { bacaBuktiTransfer, cariTanggal } from "./parser.ts";

export type Barang = { nama: string; jumlah: number; harga: number; total: number };
export type Rincian = {
  alamat?: string; telepon?: string; npwp?: string; nomor?: string; layanan?: string; kasir?: string; pelanggan?: string;
  metode?: string; subtotal?: number; diskon?: number; pajak?: number; servis?: number; dibayar?: number; kembalian?: number;
  barang?: Barang[]; kartu?: string; slip?: boolean; // slip = dari mesin kartu/QRIS, bukan nota toko
};
export const LABEL_TEKS = { alamat: "Alamat", telepon: "Telepon", npwp: "NPWP", nomor: "Nomor struk", layanan: "Jenis pesanan", kasir: "Kasir", pelanggan: "Pelanggan", metode: "Metode bayar", kartu: "Kartu (4 angka akhir)" } as const;
export const LABEL_UANG = { subtotal: "Subtotal", diskon: "Diskon", pajak: "Pajak", servis: "Biaya layanan", dibayar: "Dibayar", kembalian: "Kembalian" } as const;

/* ---------- label ---------- */
type Kunci = "abaikan" | "kasir" | "tanggal" | "pelanggan" | "layanan" | "nomor" | "npwp" | "telepon" | "toko" | "alamat" | "hitung" | "subtotal" | "total" | "akhir" | "diskon" | "pajak" | "servis" | "bulat" | "bayar" | "kembalian";
const LABEL: [Kunci, string][] = [
  ["hitung", "total qty, total item, total items, number of items, jumlah item, jml item, items, psc"],
  ["subtotal", "sub total, subtotal, item total, harga jual"],
  ["akhir", "grand total, total bayar, total belanja, total tagihan, total pembayaran, total akhir, total bill, check total, net total, total amount, total rp"],
  ["total", "total, jumlah, amount, gross total"],
  ["diskon", "diskon, discount, disc, potongan, promo, voucher, hemat, anda hemat, total saving"],
  ["pajak", "ppn, pajak, tax, pb1, pajak resto, pajak restoran, sales tax, government tax, vat amount"],
  ["servis", "service charge, service chrg, service, servis, biaya layanan, sc"],
  ["bulat", "pembulatan, rounding"],
  ["bayar", "tunai, cash, debit, debet, kredit, credit, kartu debit, kartu kredit, card payment, qris, gopay, ovo, dana, shopeepay, linkaja, bayar, dibayar, pembayaran, payment, transfer, non tunai, bca, bri, bni, mandiri, master, visa, edc bca, edc bri, edc mandiri, bca qris, bri qris, bca daring, bca tap, debit bca, debit bri, debit bni, mandiri debit, bca debit, jenis pembayaran"],
  ["kembalian", "change, kembali, kembalian, kembalian tunai"],
  ["kasir", "nama kasir, kasir, cashier, operator, served by, staff, csh"],
  ["tanggal", "date, tanggal, tgl, waktu, jam, time, time in, jam cetak"],
  ["pelanggan", "customer, pelanggan, nama pelanggan, nama customer, member"],
  ["layanan", "take out, take away, takeaway, dine in, delivery, bungkus, makan di tempat, order type, tipe order, jenis order, purpose"],
  ["nomor", "no struk, no nota, no transaksi, no invoice, invoice, invoice no, receipt, receipt no, bill no, no bill, order no, no order, order number, nota, struk, no"],
  ["npwp", "npwp"], ["telepon", "telp, telepon, phone, tel, hp, wa, whatsapp"], ["toko", "nama toko"], ["alamat", "address, alamat"],
  ["abaikan", "fax, info, add info, table, table no, no meja, meja, pax, jml tamu, guest, guest no, pelayan, waiter, wtr, counter, nama, name, customer ref, no pos, no member, saldo poin awal, saldo poin, poin yang didapat, ref, no ref, no kartu, card no, approval code, purchase, dpp, balance, bill"],
];
const METODE: [RegExp, string][] = [[/qris/i, "QRIS"], [/gopay/i, "GoPay"], [/\bovo\b/i, "OVO"], [/\bdana\b/i, "DANA"], [/shopee/i, "ShopeePay"], [/linkaja/i, "LinkAja"], [/tunai|cash/i, "Tunai"], [/debi?e?t|\bbri\b|\bbni\b|mandiri/i, "Debit"], [/credit|kredit|master|visa/i, "Kartu kredit"], [/\bbca\b|card|edc|kartu/i, "Kartu"], [/transfer/i, "Transfer"]];

/** Jarak suntingan: berapa huruf yang harus diubah agar a menjadi b. */
function jarak(a: string, b: string) {
  let lama = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const baru = [i]; for (let j = 1; j <= b.length; j++) baru[j] = Math.min(lama[j] + 1, baru[j - 1] + 1, lama[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); lama = baru; }
  return lama[b.length];
}
const polos = (s: string) => s.toLowerCase().replace(/\([^)]*\)?|\d+([.,]\d+)?\s*%/g, " ").replace(/[01582]/g, (c) => ({ "0": "o", "1": "l", "5": "s", "8": "b", "2": "z" })[c]!).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const DAFTAR = LABEL.flatMap(([kunci, s]) => s.split(", ").map((teks) => ({ kunci, l: polos(teks) })));
function kenali(teks: string): { kunci: Kunci; label: string } | null {
  const t = polos(teks); if (t.length < 2 || t.length > 26) return null;
  let terbaik: { kunci: Kunci; label: string; nilai: number } | null = null;
  for (const { kunci, l } of DAFTAR) {
    if (Math.abs(t.length - l.length) > 4) continue;
    const sisa = t.startsWith(l + " ") ? t.slice(l.length + 1) : t.endsWith(" " + l) ? t.slice(0, -l.length - 1) : null; // "x Total", "Total Da"
    const beda = Math.min(jarak(t, l), l.length >= 4 && sisa !== null && sisa.length <= 3 ? 0.6 : 99), boleh = l.length <= 3 ? 0 : l.length <= 4 ? 0.6 : l.length <= 6 ? 1 : l.length <= 9 ? 2 : 3;
    if (beda <= boleh && (!terbaik || beda / l.length < terbaik.nilai)) terbaik = { kunci, label: l, nilai: beda / l.length };
  }
  return terbaik;
}

/* ---------- angka ---------- */
const GRUP = /^-?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$/, POLOS = /^-?\d{4,8}(?:[.,]\d{2})?$/;
/** Betulkan huruf yang menyusup ke angka ("15.65z,00") dan satukan angka yang terpisah ("18, 000"). */
function rapikanAngka(b: string) {
  return b.replace(/[—–−]/g, "-").replace(/(\d)\s?([.,])\s?(\d{3})(?!\d)/g, "$1$2$3").replace(/([.,]\d{3}[.,])\s(\d{2})(?![\d.,])/g, "$1$2").replace(/\b(?:rp|idr)\s*[.:]?\s*(?=-?\d)/gi, "")
    .split(/\s+/).map((k) => {
      const inti = k.replace(/^["'“”‘’`|:;.]+|["'“”‘’`|:;.,]+$/g, "");
      if (/^-?[\dOoIlSBzZ]{1,3}(?:[.,][\dOoIlSBzZ]{2,3})+$/.test(inti) && (inti.match(/\d/g)?.length ?? 0) >= 3) return inti.replace(/[Oo]/g, "0").replace(/[Il]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/[zZ]/g, "2");
      return /\d/.test(inti) ? k.replace(/^["'“”‘’`|]+|["'“”‘’`|,;]+$/g, "") : k;
    }).join(" ").trim();
}
function nilai(s: string): number | null {
  const k = s.replace(/^[@xX×]+/, "").replace(/[.,]$/, "");
  if (!GRUP.test(k) && !POLOS.test(k)) return null;
  const desimal = GRUP.test(k) ? k.match(/^(-?[\d.,]+[.,]\d{3})[.,](\d{1,2})$/) : k.match(/^(-?\d+)[.,](\d{2})$/);
  const utuh = Number((desimal ? desimal[1] : k).replace(/[^\d-]/g, "").replace(/(?!^)-/g, "")), sen = desimal ? Number(desimal[2].padEnd(2, "0")) : 0;
  return utuh + (sen >= 50 ? (k.startsWith("-") ? -1 : 1) : 0);
}
const wajar = (s: string) => { const n = nilai(s); return n !== null && (GRUP.test(s.replace(/^[@xX×]+/, "")) || (Math.abs(n) < 5e6 && n % 50 === 0)); }; // "179000" harga, "51438403" kode
const adaHuruf = (s: string, n = 3) => (s.match(/\p{L}/gu)?.length ?? 0) >= n;
const bersih = (s: string) => s.replace(/^[^\p{L}\d(]+|[^\p{L}\d)]+$/gu, "").replace(/\s+/g, " ").trim();
const judul = (s: string) => ((s.match(/\p{Lu}/gu)?.length ?? 0) > (s.match(/\p{Ll}/gu)?.length ?? 0) ? s.toLowerCase().replace(/(^|[\s&/("-])\p{L}/gu, (c) => c.toUpperCase()) : s);
/** Buang serpihan di ujung baris yang berasal dari lipatan atau tepi kertas. */
const buangSampah = (s: string) => s.replace(/^(?:[^\p{L}\d(#]+|\p{L}\s+(?=\p{Lu}{3}))+/u, "").replace(/(?:\s+(?:[^\p{L}\d]+|\p{L}{1,2}|\d))+$/u, "").trim();

/** Pecah "Label : nilai" atau "Label   18.000". */
function pecah(b: string) {
  const titik = b.match(/^(.{2,26}?)\s*[:;"“”]\s*(.*)$/);
  if (titik) { const k = kenali(titik[1]); if (k) return { ...k, nilai: titik[2].trim(), dekat: titik[1] }; }
  const kata = b.split(" "); let i = kata.length;
  while (i > 1 && !(wajar(kata[i - 1]) || nilai(kata[i - 1]) !== null || kata[i - 1] === "0")) i--; // lewati serpihan setelah angka
  if (i > 1 && kata.length - i <= 3) { let j = i; while (j > 1 && /^[-\d.,:]+$/.test(kata[j - 1])) j--; const k = kenali(kata.slice(0, j).join(" ")); if (k) return { ...k, nilai: kata.slice(j, i).join(" "), dekat: b }; }
  const satu = b.match(/^([a-z]{4,9})\s+\S?\s*(\S.*)$/i), k1 = satu && kenali(satu[1]);
  if (k1 && ["kasir", "tanggal"].includes(k1.kunci)) return { ...k1, nilai: satu![2], dekat: satu![1] };
  const k = kenali(b); return k ? { ...k, nilai: "", dekat: b } : null;
}

/* ---------- barang ---------- */
const TAJUK = /\b(qty|q[t1]y|oty|0ty|product|produ\w+|produk|price|harga|item|barang|unit|amount|menu|jm[l1])\b/gi, SATUAN = /^(pcs?|pes|fcs|fps|unit|gelas|gls|btl|bks|box|pack|ea|porsi|x|×|@)$/i;
const adaTajuk = (b: string) => new Set(b.toLowerCase().match(TAJUK) ?? []).size;
type Baca = Barang & { kode?: boolean; pilihan: number[] };
function cariBarang(baris: string[]): Baca[] {
  const hasil: Baca[] = []; let nama = "", qtyNama = 0;
  for (const asal of baris) {
    let kata = asal.replace(/@\s*/g, " @").replace(/(\d)\s*[x×]\s*(?=[\s@]|$)/gi, "$1 x ").replace(/\b[x×]\s*(\d{1,3})(?=\s|$)/gi, " x$1").replace(/^\(?\d{1,2}\)\s*/, "").trim().split(/\s+/);
    let akhir = kata.length - 1; while (akhir >= 0 && !(wajar(kata[akhir]) || /^@?[0O]$/.test(kata[akhir]))) akhir--;
    if (akhir >= 0 && kata.length - 1 - akhir <= 2 && kata.slice(akhir + 1).every((k) => k.length <= 2 || !adaHuruf(k, 2))) kata = kata.slice(0, akhir + 1); else akhir = -1;
    const uang = akhir < 0 ? [] : kata.filter(wajar).map((k) => nilai(k)!), nol = akhir >= 0 && /^@?[0O]$/.test(kata.at(-1)!);
    const promo = /\b(mailer|swd|superweekend|discount|diskon|disc|promo|potongan|hemat)\b/i.test(asal);
    if (uang.length > 0 && (uang.at(-1)! < 0 || promo)) { const b = hasil.at(-1), d = Math.abs(uang.at(-1)!); if (b) { b.pilihan = b.pilihan.map((p) => p - d).filter((p) => p >= 0); if (b.total >= d) b.total -= d; } nama = ""; continue; }
    if (promo) { nama = ""; continue; }

    // Jumlah barang: "2 PCS", "x3", "3 x", angka kecil di depan, atau di antara harga
    let qty = 0; const sisa: string[] = [];
    kata.forEach((k, i) => {
      if (wajar(k) || (nol && i === kata.length - 1)) return;
      const x = k.match(/^[x×](\d{1,3})$/i), kecil = /^\d{1,3}$/.test(k) || /^[1Il|!]$/.test(k), dekatSatuan = SATUAN.test(kata[i + 1] ?? "") || SATUAN.test(kata[i - 1] ?? "");
      if (x) qty ||= +x[1];
      else if (kecil && (i === 0 || dekatSatuan || (uang.length > 0 && kata.slice(i + 1).every((q) => wajar(q) || SATUAN.test(q))))) { if (i > 0 || kata.length > 1) qty ||= /^\d+$/.test(k) ? +k : 1; else sisa.push(k); }
      else if (!SATUAN.test(k)) sisa.push(k);
    });
    const teks = bersih(sisa.join(" ").replace(/^\W*\d{5,}\s*/, "").replace(/^(?:[^\d\s]\s+)+/, "")), punyaNama = adaHuruf(teks, 4) || (adaHuruf(teks, 3) && !uang.length);
    const kode = /^(?=\S*\d{2})[A-Z\d-]{6,}$/.test(teks);

    if (!uang.length) {
      if (nol) { nama = ""; qtyNama = 0; continue; } // barang gratis atau tambahan Rp0
      if (!punyaNama) continue;
      const lalu = hasil.at(-1);
      if (lalu?.kode) { if (!kode) { lalu.nama = judul(teks); lalu.kode = false; } continue; }
      if (/^\s*\(/.test(asal) || /^\d+\s*x\s/i.test(asal)) continue; // keterangan pilihan, bukan barang baru
      nama = /^\d{5,}\s/.test(asal) ? "#" + teks : teks; qtyNama = qty; continue;
    }
    const total = uang.at(-1)!;
    if (!punyaNama && !nama) { const b = hasil.at(-1); if (b && qty && b.jumlah === 1 && uang[0] * qty === b.total) { b.jumlah = qty; b.harga = uang[0]; } else if (b && qty === 1) b.pilihan.push(uang[0]); continue; }
    const gabung = nama.startsWith("#") ? nama.slice(1) + (teks ? " " + teks : "") : punyaNama ? teks : nama;
    const masukAkal = (q: number) => (q > 0 && total % q === 0 ? q : 0);
    const banyak = masukAkal(qty) || masukAkal(qtyNama) || (uang.length > 1 && uang[0] > 0 && total % uang[0] === 0 ? total / uang[0] : 1);
    if (total > 0 && banyak < 1000) hasil.push({ nama: judul(gabung), jumlah: banyak, harga: Math.round(total / banyak), total, kode, pilihan: [...new Set([total, ...(uang.length > 1 ? [uang.at(-2)! * banyak] : [])])] });
    nama = ""; qtyNama = 0;
  }
  return hasil;
}

/** Kalau hampir semua harga bulat, "40.009" pasti 40.000 yang salah baca satu angka. */
function bulatkanHarga(semua: Baca[][]) {
  const harga = semua.flat().flatMap((b) => b.pilihan), bulat = harga.filter((p) => p % 500 === 0).length > harga.length * 0.6;
  const rapi = (p: number) => { const r = Math.round(p / 1000) * 1000; return bulat && p % 100 && Math.abs(p - r) <= 100 ? r : p; };
  for (const b of semua.flat()) { b.pilihan = [...new Set(b.pilihan.map(rapi))]; b.total = rapi(b.total); b.harga = Math.round(b.total / b.jumlah); }
}
/** Tukar angka yang berbeda antar bacaan sampai jumlahnya tepat, dengan penggantian sesedikit mungkin (paling banyak tiga). */
function cocokkanTotal(barang: Baca[], target: number[]): { barang: Baca[]; ganti: number } | null {
  for (let maks = 0; maks <= 3; maks++) for (const t of target) {
    let langkah = 0; const pilih: number[] = [];
    const cari = (i: number, sisa: number, boleh: number): boolean => {
      if (i === barang.length) return sisa === 0;
      if (++langkah > 100000) return false;
      for (const p of [barang[i].total, ...barang[i].pilihan]) { const biaya = p === barang[i].total ? 0 : 1; if (biaya > boleh || p > sisa) continue; pilih[i] = p; if (cari(i + 1, sisa - p, boleh - biaya)) return true; }
      return false;
    };
    if (cari(0, t, maks)) return { barang: barang.map((b, i) => ({ ...b, total: pilih[i], harga: Math.round(pilih[i] / b.jumlah) })), ganti: maks };
  }
  return null;
}

/* ---------- tanggal ---------- */
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
/** Struk hampir selalu baru. Tahun yang terlalu tua berarti salah baca, jadi dipakai tahun terdekat yang sudah lewat. */
function tanggalWajar(teks: string, kini: Date): string | null {
  const hari = iso(kini), tahun = +hari.slice(0, 4), lampau = (n: number) => iso(new Date(kini.getTime() - n * 864e5)), baris = teks.split("\n");
  const ada = [...baris.filter((b) => /date|dat[fe]|tanggal|tgl|waktu|jam/i.test(b)), ...baris].map(cariTanggal).filter((t): t is string => !!t);
  const pas = ada.find((t) => t <= hari && t >= lampau(400)); if (pas) return pas;
  // Tidak ada tanggal yang wajar: nomor struk sering memuat tahun-bulan-hari, misalnya 261219172706803
  const periksa = (y: string, m: string, d: string) => { const t = `20${y}-${m}-${d}`, w = Date.parse(t); return !Number.isNaN(w) && new Date(w).toISOString().startsWith(t) && t <= hari && t >= lampau(120) ? t : null; };
  for (const [n] of teks.matchAll(/\d{9,}/g)) {
    for (const m of n.matchAll(/(?=(\d{2})(\d{2})(\d{2}))/g)) { const t = periksa(m[1], m[2], m[3]); if (t) return t; }
    const t = periksa(n.slice(4, 6), n.slice(2, 4), n.slice(0, 2)); if (t) return t;
  }
  if (!ada.length) return null;
  const t = `${tahun}${ada[0].slice(4)}`; return t <= hari ? t : `${tahun - 1}${ada[0].slice(4)}`;
}

/* ---------- slip mesin kartu dan QRIS ---------- */
const TANDA_SLIP = [/\*{4}|\b(?:tap|chip|dip)\b/i, /jcb|nsiccs|\bnpg\b|debit bank/i, /\bterm(?:inal|#|a|8|\b)|\btid\b/i, /merc(?:hant|#|h|\b)|\bmid\b/i, /batch|baich/i, /trace|irace/i, /\bapp[rn]?\b|app\S* code/i, /card\s?type/i, /cardholder|customer\s?copy|merchant\s?copy/i, /signature|pin (?:ver|ent)/i, /\baid\b|ap\/al/i, /contactless|\bsale\b|switching/i, /\bc?pan\s?#|mpan/i];
const BANK = /\b[@&]?(bca|bri|bni|mandiri|cimb|danamon|permata|ocbc|maybank)\b|cimb\s?niaga|mandiri/i;
export const sepertiSlip = (teks: string) => TANDA_SLIP.filter((r) => r.test(teks)).length >= (/sub\s?total|kasir|cashier/i.test(teks) ? 5 : 3) && /r[pf][.\s]*\d/i.test(teks);
const namaTempat = (b: string) => { const s = bersih(buangSampah(b)), kata = s.split(/[\s,.]+/); return adaHuruf(s, 5) && kata.every((k) => k.length < 19 && !/(.)\1{3}/.test(k)) && !/[!?<>{}\[\]\\=%$£€~]|^[^(]*\)/.test(s) && kata.some((k) => /^\p{L}{4,}/u.test(k)) && (s.match(/[\p{L} ]/gu)?.length ?? 0) / s.length > 0.75 && kata.filter((k) => k.length >= 3).length >= kata.length / 2 ? s : ""; };

/** Nilai yang paling sering muncul; kalau seri, yang pertama. */
function terbanyak<T>(a: (T | null | undefined)[]): T | null { const n = new Map<T, number>(); for (const v of a) if (v !== null && v !== undefined) n.set(v, (n.get(v) ?? 0) + 1); return [...n].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null; }

function bacaSlip(teks: string, kini: Date) {
  const baris = teks.split("\n").map((b) => rapikanAngka(b.trim())).filter(Boolean), tanda = baris.map((b, i) => (/\bterm|\btid\b|terminal|merc|\bmid\b|card\s?t|batch|trace|\d{8,}/i.test(b) ? i : -1)).filter((i) => i >= 0);
  // Kalau ada slip lain yang ikut terfoto di atas, pakai slip yang punya nama tempat tepat sebelum nomor mesinnya
  const mesin = tanda.find((i) => baris.slice(Math.max(0, i - 6), i).filter((b) => namaTempat(b) && !TANDA_SLIP.some((r) => r.test(b))).length >= 2) ?? Math.max(0, tanda[0] ?? 0);
  const uang = baris.map((b, i) => ({ i, b, n: b.split(" ").map((k) => nilai(k.replace(/^\D+(?=\d)/, ""))).filter((n): n is number => n !== null && n >= 500).at(-1) }));
  const asli = teks.split("\n").map((b) => b.trim()).filter(Boolean), cocok = uang.filter(({ i, n }) => i >= mesin && n && (/r[pf][.\s]*\d/i.test(asli[i]) || /total|amount|otal\b|mount/i.test(asli[i])) && /[.,]\s?\d{3}(?!\d)/.test(asli[i]));
  const kepala = baris.slice(Math.max(0, mesin - 10), mesin), bank = kepala.findLastIndex((b) => BANK.test(b)), calon = kepala.slice(bank + 1).map((b) => namaTempat(b.replace(/^(?:\S{1,2}\s+){0,2}\S\s+(?=\p{L}{2})/u, ""))).filter(Boolean);
  const ref = baris.slice(mesin).map((b) => b.match(/\bref[a-z]*[\s.#:]*(?:n[o0u]?)?[\s.#:]*(\d{5,})/i)?.[1]).find(Boolean) ?? null;
  const metode = /qris|payment\s?q/i.test(teks) ? "QRIS" : /debit|nsiccs|npg/i.test(teks) ? "Debit" : /credit|kredit|jcb|visa|master/i.test(teks) ? "Kartu kredit" : "Kartu";
  const tempat = calon[0] ? judul(calon[0]) : "", r: Rincian = { metode, slip: true }; if (calon.length > 1) r.alamat = calon.slice(1).join(", ").slice(0, 200);
  return { jumlah: cocok[0]?.n ?? null, tanggal: tanggalWajar(baris.slice(mesin).join("\n"), kini), tempat, referensi: ref, rincian: r, kategori: tebakKategori(`${tempat} ${calon[1] ?? ""}`) ?? tebakKategori(tempat) };
}

/* ---------- struk toko ---------- */
export function sepertiStruk(teks: string) {
  if (/transfer berhasil|bukti transfer|rekening tujuan|bank tujuan|transaksi berhasil/i.test(teks)) return false;
  const kunci = new Set(teks.split("\n").map((b) => pecah(rapikanAngka(b.trim()))?.kunci).filter(Boolean));
  return (["subtotal", "akhir", "kasir", "kembalian", "hitung", "pajak", "servis", "npwp", "bayar", "layanan", "total", "diskon"] as Kunci[]).filter((k) => kunci.has(k)).length >= 2;
}

function bacaSatu(teks: string, kini: Date) {
  const baris = teks.split("\n").map((b) => rapikanAngka(b.trim())).filter((b) => /[\p{L}\d]{2}|^\S+\s.*\d$/u.test(b)), kunci = baris.map((b) => pecah(b) ?? pecah(buangSampah(b)));
  const r: Rincian = {}, uang: Partial<Record<Kunci, number>> = {}, bayar: number[] = [];
  const adaUang = (i: number) => !!kunci[i]?.nilai.split(" ").some((x) => { const n = nilai(x); return n !== null && Math.abs(n) >= 500; });
  const awalTotal = kunci.findIndex((k, i) => k && (k.kunci === "hitung" ? /^\d{1,3}\b/.test(k.nilai) || /^\d+\s*(items?|psc)/i.test(baris[i]) : ["subtotal", "akhir", "total"].includes(k.kunci) && adaUang(i))), barisTotal = baris.findIndex((b) => /^\W{0,3}\w?\W{0,3}(?:sub|grand|total)\b/i.test(b) && b.split(" ").some((k) => (nilai(k) ?? 0) >= 500 || (nilai(k) ?? 0) < 0) || /^\W*total\s+(?:saving|rp|bayar|belanja)/i.test(b)), batas = Math.min(...[awalTotal, barisTotal, baris.length].filter((n) => n >= 0));

  kunci.forEach((k, i) => {
    if (!k) return;
    const v = bersih(k.nilai), n = k.nilai.split(" ").map(nilai).filter((x): x is number => x !== null && Math.abs(x) >= 100).at(-1);
    if (["subtotal", "akhir", "total", "diskon", "pajak", "servis", "bayar", "kembalian"].includes(k.kunci)) {
      if (i < batas) return;
      if (k.kunci === "bayar") { if (n) { bayar.push(Math.abs(n)); r.metode ??= METODE.find(([p]) => p.test(baris[i]))?.[1]; } return; }
      if (n !== undefined && uang[k.kunci] === undefined) uang[k.kunci] = Math.abs(n);
      else if (k.kunci === "kembalian" && /^[0O](?:[.,]0+)?$/.test(v)) uang.kembalian ??= 0;
    } else if (i < batas || ["kasir", "nomor", "npwp"].includes(k.kunci)) {
      if (k.kunci === "layanan") { const isi = v.match(/dine\s?.?in|take\s?.?(?:out|away)|delivery|bungkus/i)?.[0] ?? k.label; r.layanan ??= judul(isi.toUpperCase()).replace(/[^a-z]+/gi, " "); const no = v.match(/[(\[]([A-Z]{0,3}\d{3,})\b/); if (no) r.nomor ??= no[1]; }
      else if (k.kunci === "nomor" && /\d{3}/.test(v)) r.nomor ??= v.split(/\s+/)[0].slice(0, 60);
      else if ((k.kunci === "kasir" || k.kunci === "pelanggan") && adaHuruf(v, 2)) r[k.kunci] ??= v.replace(/\s*([.@])\s*/g, "$1").replace(/,(com|id|net)$/i, ".$1").replace(/\s*\S*wai?ter.*$/i, "").slice(0, 80);
      else if (k.kunci === "npwp" && /\d{2}/.test(v)) r.npwp ??= v.replace(/\s+/g, "").replace(/,/g, ".");
      else if (k.kunci === "alamat" && adaHuruf(v)) r.alamat ??= v.slice(0, 200);
    }
  });
  r.nomor ??= teks.match(/#([A-Z]{0,6}\d{6,})/)?.[1];
  r.kasir ??= baris.map((b) => b.match(/\bkasi\w{0,2}\s*[:.;"“”]+\s*([\p{L}\d .@]{2,40})/iu)?.[1]?.trim()).find(Boolean);
  const pesanan = teks.match(/\b(take\s?.?(?:out|away)|dine\s?.?in|delivery)\b/i);
  if (pesanan) r.layanan ??= judul(pesanan[1].toUpperCase()).replace(/[^a-z]+/gi, " ");

  // Kepala struk: nama tempat, alamat, telepon
  const telepon = /(?<![\d.,/-])(?:\+?62|\(?0[1-9])[\d\s()-]{6,14}\d/, tajuk = baris.findIndex((b, i) => i < batas && adaTajuk(b) >= 2 && !adaUang(i));
  const label = kunci.findIndex((k, i) => i < batas && !!k && !["npwp", "telepon", "alamat", "abaikan", "bayar", "total", "hitung", "toko"].includes(k.kunci) && (k.nilai !== "" || k.kunci === "layanan"));
  const harga = baris.findIndex((b) => b.split(" ").some(wajar)), akhirKepala = Math.min(...[label, tajuk, harga, batas].filter((n) => n >= 0));
  let tempat = "", ujung = -1; const alamat: string[] = [];
  for (let i = 0; i < baris.length && i < Math.max(akhirKepala, 1); i++) {
    const b = baris[i], t = b.match(telepon); if (t && !/npwp|fax/i.test(b.slice(0, t.index))) r.telepon ??= t[0].replace(/[^\d+()/-]/g, "").trim();
    if (cariTanggal(b)) { ujung = i; if (label < 0) break; }
    if (t || kunci[i] || /npwp|reprint|closed|bill\b|dine\s?.?in|take\s?.?(?:out|away)|\d{2}:\d{2}|^\W*(?:fax|t[e8]l)\b/i.test(b) || cariTanggal(b)) continue;
    const isi = namaTempat(b.replace(/\s*[.,]{2,}.*$/, "")) || (tempat && /^\W*(jl|jalan|ruko|lt|lantai|blok|unit)\b/i.test(b) ? bersih(b) : "");
    if (!isi) continue;
    if (!tempat && !/^(jl|jalan|ruko)\b/i.test(isi)) tempat = judul(isi).replace(/( [a-z]{1,2})+$/, ""); else alamat.push(bersih(/no\W*\d+$/i.test(b) ? b : buangSampah(b)));
    ujung = i;
  }
  const toko = kunci.find((k) => k?.kunci === "toko" && adaHuruf(k.nilai)); if (toko) tempat = judul(bersih(toko.nilai));
  if (alamat.length) r.alamat ??= alamat.join(", ").replace(/\s+([.,])/g, "$1").slice(0, 200);

  const kepalaAkhir = kunci.reduce((a, k, i) => (i < batas && k && !["total", "hitung", "bayar", "akhir", "subtotal", "diskon", "nomor"].includes(k.kunci) && !baris[i].split(" ").some(wajar) ? i : a), -1);
  let mulai = Math.max(kepalaAkhir, ujung) + 1;
  for (let i = mulai; i < batas; i++) if (adaTajuk(baris[i]) >= 1 && !baris[i].split(" ").some(wajar) && !adaHuruf(baris[i].replace(TAJUK, "").replace(/total/gi, ""), 5)) mulai = i + 1;
  const barang = cariBarang(baris.slice(mulai, batas));
  return { r, uang, bayar, barang, tempat, tanggal: tanggalWajar(teks, kini), kepala: baris.slice(0, 10).join(" ") };
}

type HasilStruk = { jumlah: number | null; tanggal: string | null; tempat: string; rincian: Rincian; kategori: string | undefined; peringatan: string[]; nominal: { label: string; nilai: number }[] };
export function bacaStruk(teks: string | string[], kini = new Date()): HasilStruk {
  const semua = [teks].flat().map((t) => bacaSatu(t, kini)); bulatkanHarga(semua.map((s) => s.barang));
  const suara = new Map<number, number>(), catat = (n: number | undefined, b: number) => { if (n && n >= 100) suara.set(n, (suara.get(n) ?? 0) + b); };
  // Totalnya dipilih dari semua petunjuk: grand total, pembayaran, subtotal + pajak, dan jumlah barang
  for (const { uang: u, bayar, barang } of semua) {
    catat(u.akhir, 3); catat(u.total, u.akhir ? 0.5 : 2.5);
    if (bayar.length) { const lunas = u.kembalian ? bayar[0] - u.kembalian : null; if (lunas) catat(lunas, 2); else { for (const n of new Set(bayar)) catat(n, 1.5); if (new Set(bayar).size > 1) catat([...new Set(bayar)].reduce((a, n) => a + n, 0), 1.6); } }
    const tambah = (u.pajak ?? 0) + (u.servis ?? 0) - (u.diskon ?? 0);
    if (u.subtotal) { catat(u.subtotal + tambah, tambah ? 2.5 : 1.5); if (!u.akhir && !u.total) catat(u.subtotal, 0.6); }
    const s = barang.reduce((a, b) => a + b.total, 0); if (barang.length) { catat(s, 1); if (tambah) catat(s + tambah, 2); if (tambah && s === u.subtotal) catat(s + tambah, 4); }
  }
  // Pajak restoran 10% dan PPN 11% bisa dihitung ulang: kalau hasilnya memang tertulis di struk, itulah totalnya
  let pajakPas: number | undefined;
  for (const { uang: u } of semua) if (u.subtotal) for (const dasar of new Set([u.subtotal, u.subtotal + (u.servis ?? 0)])) for (const p of [0.1, 0.11]) {
    const pajak = Math.round(dasar * p), x = u.subtotal + (u.servis ?? 0) + pajak - (u.diskon ?? 0);
    if (suara.has(x) && !pajakPas && (u.pajak === undefined || Math.abs(u.pajak - pajak) < pajak * 0.1)) { catat(x, 100); pajakPas = pajak; }
  }
  let jumlah = [...suara].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // Barang: pakai bacaan paling lengkap, lalu tukar angka yang meragukan sampai jumlahnya pas
  const ambil = <K extends Kunci>(k: K) => { const n = new Map<number, number>(); for (const s of semua) if (s.uang[k] !== undefined) n.set(s.uang[k]!, (n.get(s.uang[k]!) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const sub = semua.map((s) => s.uang.subtotal), pajak = pajakPas ?? ambil("pajak") ?? 0, servis = ambil("servis") ?? 0, diskon = ambil("diskon") ?? 0;
  const target = [...new Set([jumlah, jumlah && jumlah - pajak - servis + diskon, jumlah && jumlah + diskon, ambil("subtotal")].filter((n): n is number => !!n && n > 0))];
  const urut = [...semua].sort((a, b) => b.barang.length - a.barang.length); let barang: Baca[] = urut[0].barang, pas = false, ganti = 0;
  for (const s of urut) {
    if (!s.barang.length) continue;
    const gabung = s.barang.map((b, i) => { const lain = semua.filter((q) => q !== s).flatMap((q) => { const c = q.barang.length === s.barang.length ? q.barang[i] : q.barang.find((x) => jarak(x.nama.toLowerCase().slice(0, 14), b.nama.toLowerCase().slice(0, 14)) <= 4); return c ? c.pilihan : []; }); const mentah = [...new Set([...b.pilihan, ...lain])]; const total = terbanyak([b.total, ...lain]) ?? b.total; return { ...b, pilihan: mentah, total, harga: Math.round(total / b.jumlah) }; });
    if (s === urut[0]) barang = gabung;
    if (gabung.length === 1 && target[0] && gabung[0].total !== target[0]) { const h = gabung[0].pilihan.find((p) => target[0] % p === 0 && target[0] / p < 100); if (h) { barang = [{ ...gabung[0], jumlah: target[0] / h, harga: h, total: target[0] }]; pas = true; break; } }
    const c = cocokkanTotal(gabung, target); if (c) { barang = c.barang; ganti = c.ganti; pas = true; break; }
  }
  if (pas) { const s = barang.reduce((a, b) => a + b.total, 0); if (!suara.get(jumlah ?? 0) || (suara.get(jumlah!)! < 2 && jumlah !== s)) jumlah = suara.has(s + pajak + servis - diskon) ? s + pajak + servis - diskon : jumlah; }

  const utama = [...semua].sort((a, b) => Object.values(b.r).filter(Boolean).length + (b.tempat ? 2 : 0) - Object.values(a.r).filter(Boolean).length - (a.tempat ? 2 : 0));
  const r: Rincian = {}; for (const { r: q } of utama) for (const [k, v] of Object.entries(q)) if (v) (r as Record<string, unknown>)[k] ??= v;
  for (const k of ["subtotal", "diskon", "pajak", "servis", "kembalian"] as const) { const n = k === "pajak" ? pajakPas ?? ambil(k) : ambil(k); if (n || (n === 0 && k === "kembalian")) r[k] = n; }
  if (pas && r.subtotal) r.subtotal = barang.reduce((a, b) => a + b.total, 0) === jumlah ? (sub.includes(jumlah!) ? jumlah! : r.subtotal) : target.includes(barang.reduce((a, b) => a + b.total, 0)) ? barang.reduce((a, b) => a + b.total, 0) : r.subtotal;
  const lunas = semua.flatMap((s) => s.bayar); if (lunas.length) r.dibayar = r.kembalian ? lunas[0] : jumlah ?? lunas[0];
  if (barang.length) r.barang = barang.map(({ nama, jumlah: j, harga, total }) => ({ nama: nama.slice(0, 120), jumlah: j, harga, total }));
  const tempat = [semua.find((s) => s.tempat && tebakKategori(s.tempat)), utama.find((s) => s.tempat.includes(" ")), utama.find((s) => s.tempat)].find(Boolean)?.tempat ?? "", tanggal = semua.map((s) => s.tanggal), hitungTanggal = (t: string | null) => tanggal.filter((x) => x === t).length;
  const peringatan: string[] = [];
  if (barang.length && jumlah && !pas) peringatan.push("Jumlah harga barang tidak sama dengan totalnya. Cek rinciannya.");
  const hitung = (r.subtotal ?? 0) + pajak + servis - diskon;
  if (r.subtotal && jumlah && pajak + servis > 0 && jumlah !== r.subtotal && Math.abs(jumlah - hitung) > 1000) peringatan.push("Subtotal ditambah pajak tidak sama dengan totalnya. Cek jumlahnya.");
  if (ganti > 1) peringatan.push("Beberapa harga barang kurang jelas dan dicocokkan dengan totalnya. Cek rinciannya.");
  const sahTanggal = [...new Set(tanggal.filter(Boolean))] as string[]; if (sahTanggal.length > 1) peringatan.push("Tanggalnya kurang jelas. Cek lagi.");
  return {
    jumlah, tempat, rincian: r, peringatan, tanggal: sahTanggal.sort((a, b) => hitungTanggal(b) - hitungTanggal(a) || b.localeCompare(a))[0] ?? null,
    kategori: tebakKategori(tempat, r.barang) ?? tebakKategori(semua.map((s) => s.kepala).join(" ")),
    nominal: [...suara].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => ({ label: n === jumlah ? "Total" : n === r.subtotal ? "Subtotal" : "Angka lain", nilai: n })),
  };
}

/* ---------- pintu masuk ---------- */
export type Dokumen = { nominal: { label: string; nilai: number }[]; jumlah: number | null; tanggal: string | null; referensi: string | null; pihak: string | null; jenis: "masuk" | "keluar"; gagal: boolean; rincian: Rincian | null; kategori: string | undefined; peringatan: string[]; sumber?: string };

/** Mengenali struk toko, slip mesin kartu, atau bukti transfer. Beberapa bacaan dari gambar yang sama saling melengkapi. */
export function bacaDokumen(teks: string | string[], kini = new Date()): Dokumen {
  const d = kenaliDokumen(teks, kini), semua = [teks].flat();
  const kartu = terbanyak(semua.map(kartuAkhir)); if (kartu && d.rincian) d.rincian.kartu = kartu;
  return { ...d, sumber: terbanyak(semua.map((t) => dompetStruk(t, d.rincian?.metode) || null)) ?? "" };
}
function kenaliDokumen(teks: string | string[], kini: Date): Dokumen {
  const semua = [teks].flat(), dasar = { gagal: false, jenis: "keluar" as const, peringatan: [] as string[] };
  if (semua.some(sepertiSlip)) {
    const s = semua.map((t) => bacaSlip(t, kini)), ambil = <K extends "jumlah" | "tanggal" | "referensi">(k: K) => terbanyak(s.map((x) => x[k])), beda = new Set(s.map((x) => x.jumlah).filter(Boolean)).size > 1;
    const tempat = (s.find((x) => x.tempat && x.kategori) ?? s.find((x) => x.tempat))?.tempat ?? null, jumlah = ambil("jumlah");
    return { ...dasar, nominal: [...new Set(s.map((x) => x.jumlah).filter((n): n is number => !!n))].map((n) => ({ label: "Total", nilai: n })), jumlah, tanggal: ambil("tanggal"), referensi: ambil("referensi"), pihak: tempat, rincian: { ...s[1]?.rincian, ...s[0].rincian }, kategori: s.map((x) => x.kategori).find(Boolean), peringatan: beda ? ["Totalnya terbaca berbeda-beda. Cek jumlahnya."] : [] };
  }
  if (semua.some(sepertiStruk)) { const s = bacaStruk(semua, kini); return { ...dasar, ...s, referensi: null, pihak: s.tempat || null }; }
  const t = semua.map((x) => bacaBuktiTransfer(x)).sort((a, b) => Number(!!b.jumlah) - Number(!!a.jumlah))[0];
  return { ...t, rincian: null, kategori: undefined, peringatan: [] };
}
