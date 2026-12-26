"use client";
import { LABEL_TEKS, LABEL_UANG, type Barang, type Rincian } from "@/lib/struk";

const tulisAngka = (n?: number) => (n === undefined ? "" : n.toLocaleString("id-ID"));
const bacaAngka = (s: string) => { const d = s.replace(/\D/g, "").slice(0, 12); return d ? Number(d) : undefined; };

export default function EditorRincian({ nilai, ubah }: { nilai: Rincian; ubah: (r: Rincian | null) => void }) {
  const barang = nilai.barang ?? [];
  const setBarang = (i: number, p: Partial<Barang>) => ubah({ ...nilai, barang: barang.map((b, j) => { if (i !== j) return b; const n = { ...b, ...p }; return { ...n, harga: Math.round(n.total / Math.max(1, n.jumlah)) }; }) });
  return (
    <fieldset className="rincian">
      <legend>Rincian struk</legend>
      <div className="barang">
        {barang.map((b, i) => (
          <div key={i}>
            <label>Barang<input value={b.nama} maxLength={120} onChange={(e) => setBarang(i, { nama: e.target.value })} /></label>
            <label>Qty<input inputMode="numeric" value={b.jumlah || ""} onChange={(e) => setBarang(i, { jumlah: Math.min(9999, bacaAngka(e.target.value) ?? 0) })} /></label>
            <label>Total (Rp)<input inputMode="numeric" value={tulisAngka(b.total || undefined)} onChange={(e) => setBarang(i, { total: bacaAngka(e.target.value) ?? 0 })} /></label>
            <button type="button" aria-label={`Hapus barang ${b.nama || i + 1}`} onClick={() => ubah({ ...nilai, barang: barang.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <button type="button" className="akun" onClick={() => ubah({ ...nilai, barang: [...barang, { nama: "", jumlah: 1, harga: 0, total: 0 }] })}>Tambah barang</button>
      </div>
      <div className="isi2">
        {(Object.keys(LABEL_UANG) as (keyof typeof LABEL_UANG)[]).map((k) => <label key={k}>{LABEL_UANG[k]}<input id={"r-" + k} inputMode="numeric" value={tulisAngka(nilai[k])} onChange={(e) => ubah({ ...nilai, [k]: bacaAngka(e.target.value) })} /></label>)}
        {(Object.keys(LABEL_TEKS) as (keyof typeof LABEL_TEKS)[]).map((k) => <label key={k}>{LABEL_TEKS[k]}<input id={"r-" + k} value={nilai[k] ?? ""} maxLength={200} onChange={(e) => ubah({ ...nilai, [k]: e.target.value || undefined })} /></label>)}
      </div>
      <button type="button" className="akun" onClick={() => ubah(null)}>Buang rincian</button>
    </fieldset>
  );
}
