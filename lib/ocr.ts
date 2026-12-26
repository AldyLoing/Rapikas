import type { Worker } from "tesseract.js";
import type { Dokumen } from "./struk";
import { hariIni } from "./transaksi";
import { cariKertas, luruskan, pangkas, putar, ratakanCahaya, sepertiFoto, type Citra } from "./foto";

// Gambar dibaca seluruhnya di browser. Mesin dimuat saat pertama dipakai, lalu dipakai ulang.
type Lapor = (teks: string, kemajuan: number) => void;
const mesin: Partial<Record<"ind" | "eng", Promise<Worker>>> = {}; let lapor: Lapor = () => {};

function siapkan(bahasa: "ind" | "eng") {
  return (mesin[bahasa] ??= import("tesseract.js").then(({ createWorker }) => createWorker(bahasa, 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr" })).catch((e) => { delete mesin[bahasa]; throw e; }));
}

/** Ambil sebagian gambar (dalam pecahan 0-1) sebagai abu-abu dengan lebar tertentu. */
function ambil(g: ImageBitmap, lebar: number, x = 0, y = 0, w = 1, h = 1): Citra {
  const c = document.createElement("canvas"); c.width = lebar; c.height = Math.max(1, Math.min(6000, Math.round((lebar * g.height * h) / (g.width * w))));
  const k = c.getContext("2d", { willReadFrequently: true })!; k.imageSmoothingQuality = "high";
  k.drawImage(g, x * g.width, y * g.height, w * g.width, h * g.height, 0, 0, c.width, c.height);
  const p = k.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(c.width * c.height);
  for (let i = 0; i < d.length; i++) d[i] = 0.3 * p[i * 4] + 0.59 * p[i * 4 + 1] + 0.11 * p[i * 4 + 2];
  return { d, w: c.width, h: c.height };
}
function keKanvas({ d, w, h }: Citra) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d")!, g = x.createImageData(w, h);
  for (let i = 0; i < d.length; i++) { g.data[i * 4] = g.data[i * 4 + 1] = g.data[i * 4 + 2] = d[i]; g.data[i * 4 + 3] = 255; }
  x.putImageData(g, 0, 0);
  return c;
}

/** Foto struk: potong kertasnya dan ratakan cahayanya. Barisnya diluruskan belakangan, setelah arah kertasnya pasti. */
function potongFoto(g: ImageBitmap, kecil: Citra, lebar: number) {
  const kertas = cariKertas(kecil), c = kertas ? ambil(g, lebar, kertas.x, kertas.y, kertas.w, kertas.h) : ambil(g, lebar);
  return ratakanCahaya(c, kertas);
}
const siapBaca = (c: Citra) => keKanvas(luruskan(pangkas(c)));

/** Screenshot: perbesar yang kecil, jadikan abu-abu, dan balik warna tampilan gelap. */
function rapikanLayar(g: ImageBitmap) {
  const k = Math.min(3, Math.max(1400 / g.width, 0.2), 6000 / g.height);
  const c = document.createElement("canvas"); c.width = Math.round(g.width * k); c.height = Math.round(g.height * k);
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data; let jumlah = 0;
  for (let i = 0; i < p.length; i += 4) jumlah += p[i] = p[i + 1] = p[i + 2] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
  if (jumlah / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  x.putImageData(d, 0, 0);
  return c;
}

/** Foto dibaca tiga kali: dua ukuran dengan bahasa Indonesia dan sekali dengan bahasa Inggris. Bacaan yang gagal di satu cara sering benar di cara lain. */
export async function bacaGambar(blob: Blob, l: Lapor): Promise<string[]> {
  lapor = l;
  l("Memuat mesin OCR (sekali saja)…", 0.1);
  const g = await createImageBitmap(blob), kecil = ambil(g, 240);
  const ind = await siapkan("ind");
  if (!sepertiFoto(kecil)) { lapor("Membaca teks…", 0.5); const { data } = await ind.recognize(rapikanLayar(g)); g.close(); return [data.text]; }

  const eng = await siapkan("eng");
  lapor("Membaca foto (1 dari 3)…", 0.35);
  let arah: boolean | null = null, dasar = potongFoto(g, kecil, 1400), pertama = (await ind.recognize(siapBaca(dasar))).data;
  if (pertama.confidence < 45) {
    lapor("Mencoba memutar foto…", 0.45); // mungkin kertasnya difoto menyamping
    const c = potongFoto(g, kecil, 1000);
    for (const a of [true, false]) { const { data } = await eng.recognize(siapBaca(putar(c, a))); if (data.confidence >= Math.max(50, pertama.confidence + 12)) { arah = a; pertama = data; } }
    if (arah !== null) { dasar = putar(dasar, arah); pertama = (await ind.recognize(siapBaca(dasar))).data; }
  }
  lapor("Membaca foto (2 dari 3)…", 0.6);
  const kedua = (await eng.recognize(siapBaca(dasar))).data.text;
  lapor("Membaca foto (3 dari 3)…", 0.8);
  const besar = potongFoto(g, kecil, 1800), ketiga = (await ind.recognize(siapBaca(arah === null ? besar : putar(besar, arah)))).data.text;
  g.close();
  return [pertama.text, ketiga, kedua];
}

/** Apakah server menyediakan pembaca AI untuk akun ini. */
export const cekAi = () => fetch("/api/baca").then((r) => r.json()).then((j) => j.aktif === true).catch(() => false);

/** Kirim foto yang sudah dikecilkan ke pembaca AI di server Rapikas. */
export async function bacaDenganAi(blob: Blob): Promise<Dokumen> {
  const g = await createImageBitmap(blob), k = Math.min(1, 1800 / Math.max(g.width, g.height)), c = document.createElement("canvas");
  c.width = Math.round(g.width * k); c.height = Math.round(g.height * k);
  const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, c.width, c.height); g.close();
  const jpg = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  const r = await fetch(`/api/baca?hari=${hariIni()}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: jpg }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new GalatAi(j.galat ?? "Pembaca AI gagal. Coba lagi.");
  return j;
}
export class GalatAi extends Error {}
