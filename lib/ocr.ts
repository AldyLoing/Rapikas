import type { Worker } from "tesseract.js";

// Gambar dibaca seluruhnya di browser. Mesin dimuat saat pertama dipakai, lalu dipakai ulang.
type Lapor = (teks: string, kemajuan: number) => void;
let mesin: Promise<Worker> | undefined, lapor: Lapor = () => {};

function siapkan() {
  return (mesin ??= import("tesseract.js").then(({ createWorker }) => createWorker("ind", 1, {
    workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr",
    logger: (m) => { if (m.status === "recognizing text") lapor(`Membaca teks… ${Math.round(m.progress * 100)}%`, 0.3 + m.progress * 0.7); },
  })).catch((e) => { mesin = undefined; throw e; }));
}

/** Perbesar gambar kecil, jadikan abu-abu, dan balik warna tampilan gelap. */
async function rapikan(blob: Blob) {
  const g = await createImageBitmap(blob), k = Math.min(3, Math.max(1400 / g.width, 0.2), 6000 / g.height);
  const c = document.createElement("canvas"); c.width = Math.round(g.width * k); c.height = Math.round(g.height * k);
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(g, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data; let jumlah = 0;
  for (let i = 0; i < p.length; i += 4) jumlah += p[i] = p[i + 1] = p[i + 2] = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
  if (jumlah / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  x.putImageData(d, 0, 0);
  return c;
}

export async function bacaGambar(blob: Blob, l: Lapor) {
  lapor = l;
  l("Memuat mesin OCR (sekali saja)…", 0.1);
  const [w, kanvas] = await Promise.all([siapkan(), rapikan(blob)]);
  return (await w.recognize(kanvas)).data.text;
}
