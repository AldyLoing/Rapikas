// Mengubah teks hasil OCR struk belanja menjadi rincian. Label dicocokkan longgar karena OCR sering salah satu-dua huruf.
import { bacaBuktiTransfer, cariTanggal } from "./parser.ts";

export type Barang = { nama: string; jumlah: number; harga: number; total: number };
export type Rincian = {
  alamat?: string; telepon?: string; npwp?: string; nomor?: string; layanan?: string; kasir?: string; pelanggan?: string;
  metode?: string; subtotal?: number; diskon?: number; pajak?: number; servis?: number; dibayar?: number; kembalian?: number;
  barang?: Barang[];
};
export const LABEL_TEKS = { alamat: "Alamat", telepon: "Telepon", npwp: "NPWP", nomor: "Nomor struk", layanan: "Jenis pesanan", kasir: "Kasir", pelanggan: "Pelanggan", metode: "Metode bayar" } as const;
export const LABEL_UANG = { subtotal: "Subtotal", diskon: "Diskon", pajak: "Pajak", servis: "Biaya layanan", dibayar: "Dibayar", kembalian: "Kembalian" } as const;

type Kunci = "kasir" | "tanggal" | "pelanggan" | "layanan" | "nomor" | "npwp" | "telepon" | "hitung" | "subtotal" | "total" | "akhir" | "diskon" | "pajak" | "servis" | "bayar" | "kembalian";
const LABEL: [Kunci, string[]][] = [
  ["hitung", ["total qty", "total item", "total items", "jumlah item", "jml item", "item"]],
  ["subtotal", ["sub total", "subtotal", "harga jual"]],
  ["akhir", ["grand total", "total bayar", "total belanja", "total tagihan", "total pembayaran", "total akhir"]],
  ["total", ["total", "jumlah", "amount"]],
  ["diskon", ["diskon", "discount", "potongan", "promo", "voucher", "hemat", "anda hemat"]],
  ["pajak", ["ppn", "pajak", "tax", "pb1", "pajak resto"]],
  ["servis", ["service charge", "service", "servis", "biaya layanan"]],
  ["bayar", ["tunai", "cash", "debit", "debet", "kredit", "credit", "kartu debit", "kartu kredit", "qris", "gopay", "ovo", "dana", "shopeepay", "linkaja", "bayar", "dibayar", "pembayaran", "transfer", "non tunai"]],
  ["kembalian", ["change", "kembali", "kembalian", "kembalian tunai"]],
  ["kasir", ["nama kasir", "kasir", "cashier", "operator", "served by"]],
  ["tanggal", ["date", "tanggal", "tgl", "waktu", "jam", "time"]],
  ["pelanggan", ["customer", "pelanggan", "nama pelanggan", "nama customer", "guest", "member"]],
  ["layanan", ["take out", "take away", "takeaway", "dine in", "delivery", "bungkus", "makan di tempat", "order type", "tipe order", "jenis order"]],
  ["nomor", ["no struk", "no nota", "no transaksi", "no invoice", "invoice", "receipt", "receipt no", "bill no", "no bill", "order no", "no order", "nota", "struk"]],
  ["npwp", ["npwp"]],
  ["telepon", ["telp", "telepon", "phone", "tel", "hp", "wa", "whatsapp"]],
];
const METODE: Record<string, string> = { tunai: "Tunai", cash: "Tunai", debit: "Debit", debet: "Debit", "kartu debit": "Debit", kredit: "Kartu kredit", credit: "Kartu kredit", "kartu kredit": "Kartu kredit", qris: "QRIS", gopay: "GoPay", ovo: "OVO", dana: "DANA", shopeepay: "ShopeePay", linkaja: "LinkAja", transfer: "Transfer", "non tunai": "Non tunai" };

/** Jarak suntingan: berapa huruf yang harus diubah agar a menjadi b. */
function jarak(a: string, b: string) {
  let lama = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const baru = [i]; for (let j = 1; j <= b.length; j++) baru[j] = Math.min(lama[j] + 1, baru[j - 1] + 1, lama[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); lama = baru; }
  return lama[b.length];
}
const polos = (s: string) => s.toLowerCase().replace(/[01858]/g, (c) => ({ "0": "o", "1": "l", "5": "s", "8": "e" })[c]!).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
function kenali(teks: string): { kunci: Kunci; label: string } | null {
  const t = polos(teks); if (t.length < 2 || t.length > 24) return null;
  let terbaik: { kunci: Kunci; label: string; nilai: number } | null = null;
  for (const [kunci, daftar] of LABEL) for (const label of daftar) {
    const l = polos(label), beda = Math.min(jarak(t, l), t.startsWith(l + " ") && t.length - l.length <= 4 ? 0.5 : 99), boleh = l.length <= 4 ? 0.5 : l.length <= 6 ? 1 : l.length <= 9 ? 2 : 3;
    const nilai = beda / l.length; if (beda <= boleh && (!terbaik || nilai < terbaik.nilai)) terbaik = { kunci, label, nilai };
  }
  return terbaik;
}

const UANG = /^(?:rp\.?)?-?\(?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\)?$/i;
const angka = (s: string) => Number(s.replace(/[.,]\d{2}(?=\)?$)/, (m, i) => (/[.,]\d{3}$/.test(s) ? m : "")).replace(/\D/g, "")) || 0;
/** "18, 000" dan "Rp 18.000" menjadi satu kata. */
const rapat = (s: string) => s.replace(/(\d)\s?([.,])\s?(\d{3})(?!\d)/g, "$1$2$3").replace(/\b(rp|idr)\.?\s*(?=\d)/gi, "");
const adaHuruf = (s: string, n = 3) => (s.match(/\p{L}/gu)?.length ?? 0) >= n;
const bersih = (s: string) => s.replace(/^[^\p{L}\d(]+|[^\p{L}\d)]+$/gu, "").replace(/\s+/g, " ").trim();
const judul = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s&/(-])\p{L}/gu, (c) => c.toUpperCase()) : s);

/** Pecah "Label : nilai" atau "Label   18.000". */
function pecah(b: string) {
  const titik = b.match(/^(.{2,24}?)\s*[:;"“”]\s*(.*)$/);
  if (titik) { const k = kenali(titik[1]); if (k) return { ...k, nilai: titik[2].trim() }; }
  const ekor = b.replace(/\d+([.,]\d+)?\s*%/g, "").match(/^(.*?\S)(?:\s+[^\s\d]{1,2})?\s+(-?\(?\d[\d.,]*\)?)$/);
  if (ekor) { const k = kenali(ekor[1]); if (k) return { ...k, nilai: ekor[2] }; }
  const k = kenali(b); return k ? { ...k, nilai: "" } : null;
}

const AWAL_BARANG = /\b(qty|q[t1]y|product|produ\w+|produk|price|harga|item|nama barang|menu)\b/gi;
function cariBarang(baris: string[]): Barang[] {
  const hasil: Barang[] = []; let nama = "", qtyNama = 0;
  for (const b of baris) {
    const kata = b.replace(/\s*[x×*]\s*(?=[\d@])/gi, " x ").replace(/@\s*/g, "@").split(/\s+/), ekor: string[] = [];
    while (kata.length && /^(?:[@x×]|@?[\d.,()-]+)$/i.test(kata.at(-1)!)) ekor.unshift(kata.pop()!);
    let depan = kata.join(" "), qty = 0;
    const m = depan.match(/^(\d{1,3})\s*[x×]?\s+(?=.*\p{L})/iu); if (m) { qty = Number(m[1]); depan = depan.slice(m[0].length); }
    const uang = ekor.filter((e) => UANG.test(e.replace("@", ""))).map((e) => angka(e)), bulat = ekor.filter((e) => /^\d{1,3}$/.test(e)).map(Number);
    if (!uang.length) { if (adaHuruf(depan)) { nama = nama ? `${nama} ${depan}` : depan; qtyNama ||= qty; } continue; }
    const total = uang.at(-1)!, label = bersih(adaHuruf(depan) ? (nama ? `${nama} ${depan}` : depan) : nama);
    if (!label || !total) { nama = ""; qtyNama = 0; continue; }
    let banyak = qty || qtyNama || bulat[0] || 0;
    if (!banyak) banyak = uang.length > 1 && total % uang[0] === 0 ? total / uang[0] : 1;
    // Harga satuan dihitung dari total, karena "@" sering terbaca sebagai angka
    hasil.push({ nama: judul(label), jumlah: banyak, harga: Math.round(total / banyak), total }); nama = ""; qtyNama = 0;
  }
  return hasil;
}

const TEBAK: [string, RegExp][] = [
  ["Transportasi", /pertamina|spbu|shell|pertalite|pertamax|parkir|\btol\b|grab|gojek|maxim|tiket|damri|garuda|lion air/i],
  ["Kesehatan", /apot[ei]k|farma|klinik|rumah sakit|\brs\b|dokter|guardian|watsons|k-?24/i],
  ["Tagihan", /\bpln\b|listrik|pdam|pulsa|telkom|indihome|token|bpjs/i],
  ["Hiburan", /\bxxi\b|cinema|cgv|bioskop|karaoke|timezone|playstation/i],
  ["Makanan", /\bca[ft]e\b|kafe|resto|rumah makan|\brm\b|warung|warkop|kopi|coffee|bakery|bakmi|kitchen|dapur|bakso|sate|ayam|nasi|\bmie\b|pizza|burger|kfc|mcd|solaria|es teh|catering|risol/i],
  ["Belanja", /mart\b|indomaret|alfamart|alfamidi|swalayan|super\s?market|hypermart|toko|store|\balfa\b|farm\b|mall|minimarket|grosir/i],
];
/** Nama tempat lebih menentukan daripada barangnya: roti di minimarket tetap Belanja. */
export function tebakKategori(tempat: string, barang: Barang[] = []) {
  for (const s of [tempat, barang.map((b) => b.nama).join(" ")]) for (const [k, r] of TEBAK) if (r.test(s)) return k;
  return undefined;
}

export function sepertiStruk(teks: string) {
  if (/transfer berhasil|bukti transfer|rekening tujuan|bank tujuan|transaksi berhasil/i.test(teks)) return false;
  const kunci = new Set(teks.split("\n").map((b) => pecah(rapat(b.trim()))?.kunci).filter(Boolean));
  return ["subtotal", "kasir", "kembalian", "hitung", "pajak", "npwp", "bayar", "layanan"].filter((k) => kunci.has(k as Kunci)).length >= 2;
}

export function bacaStruk(teks: string) {
  const baris = teks.split("\n").map((b) => rapat(b.trim())).filter((b) => /[\p{L}\d]{2}|^\S+\s.*\d$/u.test(b)), kunci = baris.map(pecah);
  const uang: Partial<Record<Kunci, number>> = {}, r: Rincian = {};
  const awalTotal = kunci.findIndex((k) => k && ["hitung", "subtotal", "akhir", "total"].includes(k.kunci) && /\d/.test(k.nilai)), batas = awalTotal < 0 ? baris.length : awalTotal;

  kunci.forEach((k, i) => {
    if (!k) return;
    const v = bersih(k.nilai);
    if (["subtotal", "akhir", "total", "diskon", "pajak", "servis", "bayar", "kembalian"].includes(k.kunci)) {
      if (i < batas || !/\d/.test(v)) return;
      const n = v.split(/\s+/).filter((x) => UANG.test(x) || /^\d+$/.test(x)).at(-1);
      if (n !== undefined && (angka(n) >= 100 || (k.kunci === "kembalian" && angka(n) === 0)) && uang[k.kunci] === undefined) uang[k.kunci] = angka(n);
      if (k.kunci === "bayar" && METODE[k.label]) r.metode ??= METODE[k.label];
    } else if (i < batas || k.kunci === "kasir" || k.kunci === "nomor") {
      if (k.kunci === "layanan") { r.layanan ??= judul(k.label.toUpperCase()); const n = v.match(/[(\[]?\b([A-Z]{0,3}\d{3,})\b/); if (n) r.nomor ??= n[1]; }
      else if (k.kunci === "nomor" && /\d/.test(v)) r.nomor ??= v.slice(0, 60);
      else if ((k.kunci === "kasir" || k.kunci === "pelanggan") && v) r[k.kunci] ??= v.replace(/\s*([.@])\s*/g, "$1").replace(/,(com|id|net)$/i, ".$1").slice(0, 80);
      else if (k.kunci === "npwp" && /\d{2}/.test(v)) r.npwp ??= v.replace(/\s+/g, "").replace(/,/g, ".");
    }
  });

  r.kasir ??= baris.map((b) => b.match(/\bkasi\w{0,2}\s*[:.;"“”]+\s*([\p{L}\d .@]{2,40})$/iu)?.[1]).find(Boolean);
  if (!r.kasir) delete r.kasir;

  const pesanan = teks.match(/\b(take\s?(?:out|away)|dine\s?in|delivery|bungkus)\b/i); // cadangan kalau labelnya rusak
  if (!r.layanan && pesanan) r.layanan = judul(pesanan[1].toUpperCase());

  // Kepala struk: baris sebelum label pertama. Baris pertama yang berhuruf adalah nama tempat.
  const telepon = /(?:\+?62|0)[\d\s-]{8,14}\d/, tajuk = baris.findIndex((b) => (b.match(AWAL_BARANG)?.length ?? 0) >= 2);
  const kepala = kunci.findIndex((k, i) => i < batas && !!k && !["npwp", "telepon", "total", "hitung"].includes(k.kunci)), akhirKepala = kepala >= 0 ? kepala : Math.min(batas, tajuk >= 0 ? tajuk : 5);
  let tempat = "", ujung = -1; const alamat: string[] = [];
  for (let i = 0; i < akhirKepala; i++) {
    const t = baris[i].match(telepon); if (t && kunci[i]?.kunci !== "npwp") r.telepon ??= t[0].replace(/[^\d+]/g, "");
    if (cariTanggal(baris[i])) { ujung = i; if (kepala < 0) break; }
    if (/npwp|\bkasi\w{0,2}\b|take\s?(out|away)|dine\s?in|\bout\b/i.test(baris[i]) || kunci[i] || !adaHuruf(baris[i]) || cariTanggal(baris[i]) || UANG.test(baris[i].split(/\s+/).at(-1)!)) continue;
    const isi = bersih(t ? baris[i].replace(t[0], "") : baris[i]); if (!adaHuruf(isi)) continue;
    if (!tempat) tempat = judul(isi.replace(/\s*[.,]{2,}.*$/, "")).replace(/( [a-z]{1,2})+$/, ""); else alamat.push(isi);
    ujung = i;
  }
  if (alamat.length) r.alamat = alamat.join(", ").replace(/\s+([.,])/g, "$1").slice(0, 200);

  const kepalaAkhir = kunci.reduce((a, k, i) => (i < batas && k && !["total", "hitung", "bayar"].includes(k.kunci) ? i : a), -1);
  let mulai = Math.max(kepalaAkhir, ujung) + 1;
  for (let i = mulai; i < batas; i++) if ((baris[i].match(AWAL_BARANG)?.length ?? 0) >= 1 && !UANG.test(baris[i].split(/\s+/).at(-1)!)) mulai = i + 1;
  const barang = cariBarang(baris.slice(mulai, batas)); if (barang.length) r.barang = barang;

  if (uang.subtotal !== undefined) r.subtotal = uang.subtotal;
  for (const k of ["diskon", "pajak", "servis"] as const) if (uang[k]) r[k] = uang[k];
  if (uang.bayar) r.dibayar = uang.bayar;
  if (uang.kembalian !== undefined) r.kembalian = uang.kembalian;
  const jumlahBarang = barang.reduce((a, b) => a + b.total, 0), jumlah = uang.akhir || uang.total || uang.subtotal || (uang.bayar ? uang.bayar - (uang.kembalian ?? 0) : 0) || jumlahBarang || null;
  const seharusnya = uang.subtotal ?? jumlah, peringatan: string[] = [];
  if (barang.length && seharusnya && jumlahBarang !== seharusnya) peringatan.push("Jumlah harga barang tidak sama dengan totalnya. Cek rinciannya.");
  return { jumlah, tanggal: cariTanggal(teks), tempat, rincian: r, kategori: tebakKategori(tempat, barang), peringatan };
}

function bacaSatu(teks: string) {
  const t = bacaBuktiTransfer(teks);
  if (!sepertiStruk(teks)) return { ...t, rincian: null as Rincian | null, kategori: undefined as string | undefined, peringatan: [] as string[] };
  const s = bacaStruk(teks), nominal = [["Total", s.jumlah], ["Subtotal", s.rincian.subtotal], ["Dibayar", s.rincian.dibayar]].filter((x): x is [string, number] => !!x[1]).map(([label, nilai]) => ({ label, nilai }));
  return { nominal, jumlah: s.jumlah, tanggal: s.tanggal, referensi: null, pihak: s.tempat || null, jenis: "keluar" as const, gagal: false, rincian: s.rincian as Rincian | null, kategori: s.kategori, peringatan: s.peringatan };
}

type Dokumen = ReturnType<typeof bacaSatu>;
/** Mengenali struk belanja atau bukti transfer. Beberapa bacaan dari gambar yang sama saling melengkapi. */
export function bacaDokumen(teks: string | string[]): Dokumen {
  const semua = [teks].flat().map(bacaSatu);
  const isi = (d: Dokumen) => (d.jumlah ? 4 : 0) + (d.tanggal ? 2 : 0) + (d.pihak ? 1 : 0) + Object.keys(d.rincian ?? {}).length + (d.rincian?.barang ? 2 : 0) - d.peringatan.length * 3;
  semua.sort((a, b) => isi(b) - isi(a));
  const [a, ...lain] = semua;
  for (const b of lain) {
    a.jumlah ??= b.jumlah; a.tanggal ??= b.tanggal; a.pihak ??= b.pihak; a.kategori ??= b.kategori;
    if (a.rincian && b.rincian) a.rincian = { ...b.rincian, ...a.rincian };
    if (a.jumlah && b.jumlah && a.jumlah !== b.jumlah) a.peringatan.push("Totalnya terbaca berbeda-beda. Cek jumlahnya.");
    if (a.tanggal && b.tanggal && a.tanggal !== b.tanggal) a.peringatan.push("Tanggalnya kurang jelas. Cek lagi.");
  }
  return a;
}
