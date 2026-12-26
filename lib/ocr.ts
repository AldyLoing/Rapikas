import type { Worker } from "tesseract.js";
import { cariKertas, luruskan, pangkas, ratakanCahaya, sepertiFoto, type Citra } from "./foto";

// Gambar dibaca seluruhnya di browser. Mesin dimuat saat pertama dipakai, lalu dipakai ulang.
type Lapor = (teks: string, kemajuan: number) => void;
let mesin: Promise<Worker> | undefined, lapor: Lapor = () => {};

function siapkan() {
  return (mesin ??= import("tesseract.js").then(({ createWorker }) => createWorker("ind", 1, {
    workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr",
    logger: (m) => { if (m.status === "recognizing text") lapor(`Membaca teks… ${Math.round(m.progress * 100)}%`, 0.3 + m.progress * 0.7); },
  })).catch((e) => { mesin = undefined; throw e; }));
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

/** Foto struk: potong kertasnya, ratakan cahaya, lalu luruskan baris teksnya. */
function rapikanFoto(g: ImageBitmap, kecil: Citra, lebar: number) {
  const kertas = cariKertas(kecil), c = kertas ? ambil(g, lebar, kertas.x, kertas.y, kertas.w, kertas.h) : ambil(g, lebar);
  return keKanvas(luruskan(pangkas(ratakanCahaya(c, kertas))));
}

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

/** Foto dibaca dua kali dengan ukuran berbeda; huruf yang gagal di satu ukuran sering terbaca di ukuran lain. */
export async function bacaGambar(blob: Blob, l: Lapor): Promise<string[]> {
  lapor = l;
  l("Memuat mesin OCR (sekali saja)…", 0.1);
  const g = await createImageBitmap(blob), kecil = ambil(g, 240), foto = sepertiFoto(kecil);
  const w = await siapkan(), hasil: string[] = [];
  for (const kanvas of foto ? [1400, 1800] : [0]) hasil.push((await w.recognize(kanvas ? rapikanFoto(g, kecil, kanvas) : rapikanLayar(g))).data.text);
  g.close();
  return hasil;
}
