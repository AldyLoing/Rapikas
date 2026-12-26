// Membuka PDF seluruhnya di browser. File dan kata sandinya tidak dikirim ke mana pun.
import type { BarisPdf } from "./mutasi";

export class PerluSandi extends Error { constructor(public salah: boolean) { super("PDF dikunci"); } }
export type IsiPdf = { halaman: BarisPdf[][]; gambar: () => Promise<Blob[]>; tutup: () => void };

export async function bukaPdf(berkas: Blob, sandi?: string): Promise<IsiPdf> {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";
  const tugas = pdf.getDocument({ data: new Uint8Array(await berkas.arrayBuffer()), password: sandi });
  const dok = await tugas.promise.catch((e) => { throw e?.name === "PasswordException" ? new PerluSandi(!!sandi) : e; });
  const halaman: BarisPdf[][] = [];
  for (let n = 1; n <= Math.min(dok.numPages, 100); n++) {
    const { items } = await (await dok.getPage(n)).getTextContent();
    const kata = items.flatMap((i) => ("str" in i && i.str.trim() ? [{ x: i.transform[4] as number, x2: (i.transform[4] as number) + i.width, y: i.transform[5] as number, s: i.str.trim() }] : []));
    kata.sort((a, b) => b.y - a.y || a.x - b.x);
    const baris: (typeof kata)[] = [];
    for (const k of kata) { const b = baris.at(-1); if (b && Math.abs(b[0].y - k.y) < 2.5) b.push(k); else baris.push([k]); }
    halaman.push(baris.map((b) => { b.sort((p, q) => p.x - q.x); return { teks: b.map((k) => k.s).join(" "), kata: b, y: b[0].y }; }));
  }
  return {
    halaman,
    // Untuk PDF hasil scan: gambar tiga halaman pertama supaya bisa dibaca OCR
    gambar: async () => {
      const hasil: Blob[] = [];
      for (let n = 1; n <= Math.min(dok.numPages, 3); n++) {
        const h = await dok.getPage(n), v = h.getViewport({ scale: 1600 / h.getViewport({ scale: 1 }).width }), c = document.createElement("canvas");
        c.width = v.width; c.height = v.height; await h.render({ canvas: c, viewport: v }).promise;
        hasil.push(await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(Error("gagal"))))));
      }
      return hasil;
    },
    tutup: () => { void tugas.destroy(); },
  };
}
