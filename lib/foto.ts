// Membersihkan foto struk sebelum OCR: memotong kertas, meratakan cahaya, dan meluruskan baris teks.
// Semua fungsi bekerja pada gambar abu-abu dan tidak bergantung pada browser.
export type Citra = { d: Uint8Array | Uint8ClampedArray; w: number; h: number };
export type Kertas = { x: number; y: number; w: number; h: number; mask: Citra };

/** Screenshot punya satu warna latar yang dominan, foto tidak. */
export function sepertiFoto({ d }: Citra) {
  const n = new Uint32Array(256);
  for (const v of d) n[v]++;
  let puncak = 0;
  for (let i = 2; i < 254; i++) puncak = Math.max(puncak, n[i - 2] + n[i - 1] + n[i] + n[i + 1] + n[i + 2]);
  return puncak < d.length * 0.4;
}

/** Nilai terbesar (atau terkecil) di jendela persegi, dipisah per sumbu. */
function ekstrem({ d, w, h }: Citra, r: number, besar: boolean): Citra {
  const satu = (a: Uint8Array | Uint8ClampedArray, langkah: number, lain: number, panjang: number, jumlah: number) => {
    const o = new Uint8Array(a.length);
    for (let j = 0; j < jumlah; j++) for (let i = 0; i < panjang; i++) {
      let m = a[j * lain + i * langkah];
      for (let k = Math.max(0, i - r); k <= Math.min(panjang - 1, i + r); k++) { const v = a[j * lain + k * langkah]; if (besar ? v > m : v < m) m = v; }
      o[j * lain + i * langkah] = m;
    }
    return o;
  };
  return { d: satu(satu(d, 1, w, w, h), w, 1, h, w), w, h };
}

/** Rata-rata di jendela persegi memakai tabel jumlah. */
function kabur({ d, w, h }: Citra, r: number) {
  const s = new Float64Array((w + 1) * (h + 1)), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, b = 0; x < w; x++) { b += d[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + b; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), e = Math.min(h, y + r + 1);
    o[y * w + x] = (s[e * (w + 1) + b] - s[c * (w + 1) + b] - s[e * (w + 1) + a] + s[c * (w + 1) + a]) / ((b - a) * (e - c));
  }
  return o;
}

/** Cari lembar terang yang bentuknya padat di gambar kecil (lebar sekitar 240 piksel). */
export function cariKertas(kecil: Citra): Kertas | null {
  const { w, h } = kecil, tutup = ekstrem(ekstrem(kecil, 4, true), 4, false); // menghapus teks dari kertas
  let terbaik: { nilai: number; isi: number[] } | null = null;
  for (let ambang = 90; ambang <= 225; ambang += 9) {
    const biner = { d: Uint8Array.from(tutup.d, (v) => (v >= ambang ? 1 : 0)), w, h }, inti = ekstrem(biner, 5, false).d, lihat = new Uint8Array(w * h);
    for (let awal = 0; awal < w * h; awal++) {
      if (!inti[awal] || lihat[awal]) continue;
      const isi = [awal], kiri = new Int32Array(h).fill(w), kanan = new Int32Array(h).fill(-1); lihat[awal] = 1;
      let tepi = 0, sx = 0, sy = 0;
      for (let i = 0; i < isi.length; i++) {
        const p = isi[i], x = p % w, y = (p / w) | 0;
        sx += x; sy += y; if (x < kiri[y]) kiri[y] = x; if (x > kanan[y]) kanan[y] = x;
        if (x < 4 || y < 4 || x > w - 5 || y > h - 5) tepi++;
        for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && inti[q] && !lihat[q]) { lihat[q] = 1; isi.push(q); }
      }
      const luas = isi.length / (w * h);
      if (luas < 0.08 || luas > 0.95) continue;
      let y0 = h, y1 = 0; for (let y = 0; y < h; y++) if (kanan[y] >= 0) { y0 = Math.min(y0, y); y1 = y; }
      // kepadatan: seberapa rapat isi terhadap bentuk cembung kasarnya
      let cembung = 0; const cek = [0.02, 0.98].map((f) => Math.round(y0 + (y1 - y0) * f));
      for (let y = cek[0]; y <= cek[1]; y++) cembung += Math.max(0, kanan[y] - kiri[y] + 1);
      const padat = Math.min(1, isi.length / Math.max(1, cembung)), lebar = Array.from(kanan, (k, y) => k - kiri[y] + 1).filter((v, y) => kanan[y] >= 0).sort((a, b) => a - b);
      const rata = lebar[(lebar.length * 0.25) | 0] / lebar[(lebar.length * 0.9) | 0];
      const pusat = 1 - Math.hypot(sx / isi.length / w - 0.5, sy / isi.length / h - 0.5);
      const nilai = padat * padat * (0.4 + 0.6 * rata) * pusat * Math.sqrt(luas) * (1 - Math.min(0.7, (tepi / isi.length) * 12));
      if (!terbaik || nilai > terbaik.nilai) terbaik = { nilai, isi };
    }
  }
  if (!terbaik) return null;
  // Kembalikan pinggiran yang tadi dikikis, supaya tulisan di tepi kertas tidak ikut terpotong
  const kikis = new Uint8Array(w * h); for (const p of terbaik.isi) kikis[p] = 1;
  const m = ekstrem({ d: kikis, w, h }, 4, true).d; let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let p = 0; p < m.length; p++) if (m[p]) { const x = p % w, y = (p / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h, mask: { d: m, w, h } };
}

/** Bagi dengan terang di sekitarnya, supaya bayangan hilang dan kertas menjadi putih. Tinta pudar ikut digelapkan. */
export function ratakanCahaya(c: Citra, kertas: Kertas | null): Citra {
  const latar = kabur(c, Math.round(c.w / 28)), o = new Uint8Array(c.d.length), nisbah = new Uint8Array(c.d.length), sebaran = new Uint32Array(256);
  for (let y = 0, p = 0; y < c.h; y++) for (let x = 0; x < c.w; x++, p++) {
    if (kertas) {
      const { mask: m } = kertas, mx = ((kertas.x + (x / c.w) * kertas.w) * m.w) | 0, my = ((kertas.y + (y / c.h) * kertas.h) * m.h) | 0;
      if (!m.d[my * m.w + mx]) { nisbah[p] = 255; continue; }
    }
    nisbah[p] = Math.min(254, (c.d[p] / Math.max(1, latar[p])) * 200); // 200 = sama terang dengan sekitarnya
    if (nisbah[p] < 176) sebaran[nisbah[p]]++;
  }
  // Seberapa gelap tinta yang umum di foto ini: ambil sepertiga tergelap
  let tinta = 0; for (const n of sebaran) tinta += n;
  let gelap = 0; for (let s = 0; gelap < 176 && (s += sebaran[gelap]) < tinta * GELAP; gelap++);
  const bawah = Math.max(70, Math.min(140, gelap)), atas = 184;
  for (let p = 0; p < o.length; p++) o[p] = nisbah[p] === 255 ? 255 : Math.max(0, Math.min(255, ((nisbah[p] - bawah) / (atas - bawah)) * 255));
  return { d: o, w: c.w, h: c.h };
}
const GELAP = 0.33;

/** Buang pinggiran kosong, supaya teks memenuhi gambar. */
export function pangkas(c: Citra): Citra {
  const kolom = new Float64Array(c.w), baris = new Float64Array(c.h);
  for (let y = 0, p = 0; y < c.h; y++) for (let x = 0; x < c.w; x++, p++) if (c.d[p] < 110) { kolom[x]++; baris[y]++; }
  const batas = (a: Float64Array) => {
    let total = 0; for (const v of a) total += v;
    let i = 0, j = a.length - 1, s = 0; while (i < j && (s += a[i]) < total * 0.004) i++; s = 0; while (j > i && (s += a[j]) < total * 0.004) j--;
    const tepi = Math.round(c.w * 0.03); return [Math.max(0, i - tepi), Math.min(a.length, j + tepi + 1)];
  };
  const [x0, x1] = batas(kolom), [y0, y1] = batas(baris), w = x1 - x0, h = y1 - y0;
  if (w < c.w * 0.2 || h < 40) return c;
  const d = new Uint8Array(w * h); for (let y = 0; y < h; y++) d.set(c.d.subarray((y + y0) * c.w + x0, (y + y0) * c.w + x1), y * w);
  return { d, w, h };
}

const PITA = 48, SUDUT = 61, miring = (i: number) => (i - 30) / 100;
/** Kemiringan teks di setiap ketinggian, dari titik tinta [x dari tengah, y, bobot]. */
function cariLereng(titik: number[][], h: number, tahan: number) {
  const tinggi = h / PITA, jendela = Math.max(2, Math.round(h * 0.022));
  const skor = Array.from({ length: SUDUT }, (_, i) => {
    const baris = new Float64Array(h + 1);
    for (const [x, y, t] of titik) { const yy = Math.round(y - x * miring(i)); if (yy >= 0 && yy < h) baris[yy] += t; }
    const beda = new Float64Array(h + 1); for (let y = 1; y <= h; y++) beda[y] = beda[y - 1] + (baris[y] - baris[y - 1]) ** 2;
    return Array.from({ length: PITA }, (_, p) => { const t = (p + 0.5) * tinggi; return beda[Math.min(h, Math.round(t + jendela))] - beda[Math.max(0, Math.round(t - jendela))]; });
  });
  // Pemrograman dinamis: kemiringan boleh berubah, tetapi pelan-pelan dari pita ke pita
  const puncak = Array.from({ length: PITA }, (_, p) => Math.max(...skor.map((s) => s[p])) || 1), besar = Math.max(...puncak);
  const nilai = (i: number, p: number) => (skor[i][p] / puncak[p]) * Math.min(1, (puncak[p] / besar) * 6) - Math.abs(i - 30) * tahan;
  let jalan = Array.from({ length: SUDUT }, (_, i) => nilai(i, 0)); const asal: number[][] = [];
  for (let p = 1; p < PITA; p++) {
    const dari: number[] = [];
    jalan = jalan.map((_, i) => { let b = -1e9, d = i; for (let j = Math.max(0, i - 3); j <= Math.min(SUDUT - 1, i + 3); j++) { const v = jalan[j] - Math.abs(i - j) * 0.03; if (v > b) { b = v; d = j; } } dari.push(d); return b + nilai(i, p); });
    asal.push(dari);
  }
  const pita = [jalan.indexOf(Math.max(...jalan))]; for (let p = PITA - 2; p >= 0; p--) pita.unshift(asal[p][pita[0]]);
  return (y: number) => { const t = Math.max(0, Math.min(PITA - 1.001, y / tinggi - 0.5)), i = Math.floor(t); return miring(pita[i]) * (1 - t + i) + miring(pita[i + 1]) * (t - i); };
}

/** Geser kolom supaya baris teks mendatar: sekali untuk seluruh lebar, lalu sisi kiri dan kanan sendiri-sendiri karena kertas bisa melengkung. */
export function luruskan(c: Citra): Citra {
  for (const terpisah of [false, true]) {
    const k = Math.max(1, Math.round(c.w / 400)), w = Math.floor(c.w / k), h = Math.floor(c.h / k), titik: number[][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += c.d[(y * k + j) * c.w + x * k + i];
      const tinta = 255 - s / (k * k); if (tinta > 70) titik.push([x - w / 2, y, tinta / 255]);
    }
    const semua = terpisah ? null : cariLereng(titik, h, 0.001);
    const kiri = semua ?? cariLereng(titik.filter((t) => t[0] < 0), h, 0.012), kanan = semua ?? cariLereng(titik.filter((t) => t[0] >= 0), h, 0.012);
    const o = new Uint8Array(c.d.length).fill(255);
    for (let y = 0; y < c.h; y++) {
      const a = kiri(y / k), b = kanan(y / k);
      for (let x = 0; x < c.w; x++) { const dx = x - c.w / 2, sy = y + dx * (dx < 0 ? a : b), t = Math.floor(sy), f = sy - t; if (t >= 0 && t + 1 < c.h) o[y * c.w + x] = c.d[t * c.w + x] * (1 - f) + c.d[(t + 1) * c.w + x] * f; }
    }
    c = { d: o, w: c.w, h: c.h };
  }
  return c;
}

/** Putar 90 derajat, untuk struk yang difoto menyamping. */
export function putar({ d, w, h }: Citra, searahJam: boolean): Citra {
  const o = new Uint8Array(d.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [nx, ny] = searahJam ? [h - 1 - y, x] : [y, w - 1 - x]; o[ny * h + nx] = d[y * w + x]; }
  return { d: o, w: h, h: w };
}
