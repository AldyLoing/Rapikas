// Bank atau dompet asal uang. Logo di slip hanya menunjukkan pemilik mesinnya, jadi yang diingat adalah nomor akhir kartunya.
import type { Transaksi } from "./transaksi.ts";

export const SUMBER = ["BCA", "BNI", "BRI", "Mandiri", "Danamon", "CIMB Niaga", "Permata", "BSI", "Jago", "SeaBank", "ShopeePay", "GoPay", "OVO", "DANA", "LinkAja", "Tunai", "Kartu kredit"];
const POLA: [string, RegExp][] = [["Danamon", /danamon/i], ["BNI", /bank negara indonesia|\bbni\b/i], ["BCA", /bank central asia|\bbca\b/i], ["BRI", /bank rakyat indonesia|\bbri\b/i], ["Mandiri", /\bmandiri\b/i], ["CIMB Niaga", /cimb/i], ["Permata", /permata/i], ["BSI", /syariah indonesia|\bbsi\b/i], ["Jago", /bank jago/i], ["SeaBank", /seabank/i]];

/** Bank penerbit mutasi: dari kepala dokumen, lalu dari kalimat "PT Bank ...". */
export function bankMutasi(teks: string) {
  const baris = teks.split("\n"), kaki = baris.filter((b) => /pt\.? bank/i.test(b)).join(" ");
  return POLA.find(([, p]) => p.test(kaki))?.[0] ?? POLA.find(([, p]) => p.test(baris.slice(0, 12).join(" ")))?.[0] ?? POLA.map(([n, p]) => [n, teks.match(new RegExp(p.source, "gi"))?.length ?? 0] as const).sort((a, b) => b[1] - a[1]).find(([, n]) => n > 0)?.[0] ?? "";
}
export const kartuAkhir = (teks: string) => teks.match(/[*•]{2,}[\s*•]*(\d{4})\b/)?.[1] ?? teks.match(/(?:debit|kredit|credit)\s*[/#]?\s*(\d{4})\b(?![.,]\d)/i)?.[1];
/** Dompet digital dan tunai tertulis jelas di struk, bank tidak. */
export function dompetStruk(teks: string, metode?: string) {
  const d = teks.match(/shopee\s?pay|go\s?pay|\bovo\b|link\s?aja|issuer\s*:?\s*dana\b/i)?.[0].toLowerCase() ?? "";
  return d.startsWith("shopee") ? "ShopeePay" : d.startsWith("go") ? "GoPay" : d === "ovo" ? "OVO" : d.startsWith("link") ? "LinkAja" : d ? "DANA" : metode === "Tunai" ? "Tunai" : "";
}
/** Kartu yang sama pernah dicatat dari bank mana? */
export const sumberKartu = (data: Transaksi[], kartu?: string) => (kartu ? data.find((t) => t.sumber && t.rincian?.kartu === kartu)?.sumber ?? "" : "");
export const daftarSumber = (data: Transaksi[]) => [...new Set([...data.map((t) => t.sumber ?? "").filter(Boolean), ...SUMBER])];
