// Mengubah teks hasil OCR bukti transfer menjadi data transaksi. Tanpa dependensi.
export type Nominal = { label: string; nilai: number };

const BULAN: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, ags: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

// "1.250.000,00", "1,250,000.00", dan "50000" menjadi bilangan bulat rupiah
function keAngka(s: string) {
  const n = Number(s.replace(/[.,]\d{2}$/, "").replace(/\D/g, ""));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function labelNominal(s: string) {
  if (/biaya|admin|\bfee\b/i.test(s)) return "Biaya admin";
  if (/saldo/i.test(s)) return "Saldo";
  if (/sub\s*-?total/i.test(s)) return "Subtotal";
  if (/total/i.test(s)) return "Total";
  if (/nominal|jumlah|amount|nilai/i.test(s)) return "Nominal";
  return null;
}

function cariNominal(baris: string[]) {
  const hasil: Nominal[] = [];
  const POLA_RP = /(?:\b[RK][pPo]|\bIDR)[.:\s]*(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)(?![\d.,]*\d)/g;
  const POLA_GRUP = /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?)(?![.,]?\d)/g;
  baris.forEach((b, i) => {
    const sendiri = labelNominal(b);
    let cocok = [...b.matchAll(POLA_RP)];
    if (!cocok.length && sendiri) cocok = [...b.matchAll(POLA_GRUP)];
    for (const m of cocok) {
      const nilai = keAngka(m[1]);
      // label bisa berada di baris yang sama atau tepat di atasnya
      const atas = baris[i - 1] && !/\d{3}/.test(baris[i - 1]) ? labelNominal(baris[i - 1]) : null;
      const label = sendiri || atas || "Jumlah";
      if (nilai && label !== "Saldo" && !hasil.some((h) => h.nilai === nilai && h.label === label)) hasil.push({ label, nilai });
    }
  });
  return hasil;
}

export function cariTanggal(teks: string): string | null {
  const sah = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    return y >= 2000 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };
  for (const m of teks.matchAll(/\b(\d{1,2})[\s\-\/]*([a-z]{3})[a-z]*[\s\-\/.,]*(\d{4}|\d{2})\b/gi)) {
    const k = m[2].toLowerCase(), b = BULAN[k] ?? (/^[db][a-z][cslz]$/.test(k) ? 12 : undefined), t = b && sah(+m[3], b, +m[1]);
    if (t) return t;
  }
  let m = teks.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m && sah(+m[1], +m[2], +m[3])) return sah(+m[1], +m[2], +m[3]);
  m = teks.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/); // urutan Indonesia: hari/bulan/tahun
  return m ? sah(+m[3], +m[2], +m[1]) : null;
}

// Nilai di samping label, atau di baris berikutnya kalau samping label kosong
function nilaiLabel(baris: string[], pola: RegExp, sah: (s: string) => string | null | undefined) {
  for (let i = 0; i < baris.length; i++) {
    const m = baris[i].match(pola);
    if (!m) continue;
    const samping = baris[i].slice(m.index! + m[0].length).replace(/^[\s:.\-]+/, "").trim();
    for (const calon of [samping, samping ? "" : baris[i + 1] || ""]) {
      const v = calon && sah(calon);
      if (v) return v;
    }
  }
  return null;
}

export function bacaBuktiTransfer(teks: string) {
  const baris = teks.split("\n").map((b) => b.trim()).filter(Boolean);
  const nominal = cariNominal(baris);
  const pilih = (l: string) => nominal.find((n) => n.label === l)?.nilai;
  return {
    nominal,
    jumlah: pilih("Total") ?? pilih("Nominal") ?? pilih("Jumlah") ?? pilih("Subtotal") ?? null,
    tanggal: cariTanggal(teks),
    referensi: nilaiLabel(baris,
      /\b(?:(?:no(?:mor)?\.?|id|kode)\s*(?:ref(?:erensi|erence)?|transaksi|resi)\b|ref(?:erensi|erence)?\s*(?:no|id|number)?\b|RRN\b)(?:\s*(?:no|id)\b)?/i,
      (s) => s.split(/\s+/).find((k) => /^[A-Z0-9\-\/]{6,}$/i.test(k) && /\d/.test(k))),
    pihak: nilaiLabel(baris, /^(?:nama\s+)?(?:penerima|tujuan|kepada|ke|pengirim|dari)\b(?:\s+(?:nama|rekening)\b)?/i,
      (s) => (/[a-z]{3}/i.test(s) ? s.replace(/[^\p{L}\d .'&*\-]/gu, "").trim() : null)),
    jenis: /uang masuk|dana masuk|transfer masuk|diterima dari|menerima/i.test(teks) ? ("masuk" as const) : ("keluar" as const),
    gagal: /\b(gagal|ditolak|pending|diproses|dibatalkan)\b/i.test(teks),
  };
}
