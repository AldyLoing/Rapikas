// Menyalin mesin OCR, pembaca PDF, dan data bahasa ke public/ocr, supaya dilayani dari domain sendiri.
import { copyFileSync, mkdirSync } from "node:fs";

const modul = new URL("../node_modules/", import.meta.url), tujuan = new URL("../public/ocr/", import.meta.url);
mkdirSync(tujuan, { recursive: true });
const salin = (dari, ke) => copyFileSync(new URL(dari, modul), new URL(ke, tujuan));
salin("tesseract.js/dist/worker.min.js", "worker.min.js");
salin("pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs");
for (const v of ["", "-simd", "-relaxedsimd"]) salin(`tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `tesseract-core${v}-lstm.wasm.js`);
salin("@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz", "ind.traineddata.gz");
salin("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz");
