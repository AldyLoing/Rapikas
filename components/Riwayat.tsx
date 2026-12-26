"use client";
import { useState } from "react";
import { namaBulan, rp, urut, type Jenis, type Transaksi } from "@/lib/transaksi";
import Baris from "./Baris";

const PER_HALAMAN = 100;

export default function Riwayat({ data, ubah, hapus }: { data: Transaksi[]; ubah: (t: Transaksi) => void; hapus: (t: Transaksi) => void }) {
  const [cari, setCari] = useState(""), [bulan, setBulan] = useState(""), [jenis, setJenis] = useState<Jenis | "">(""), [batas, setBatas] = useState(PER_HALAMAN);
  const daftarBulan = [...new Set(data.map((t) => t.tanggal.slice(0, 7)))].sort().reverse();
  const q = cari.trim().toLowerCase();
  const cocok = urut(data).filter((t) => t.tanggal.startsWith(bulan) && (!jenis || t.jenis === jenis) && [t.pihak, t.catatan, t.referensi, t.kategori, String(t.jumlah), t.rincian?.layanan ?? "", t.rincian?.metode ?? "", ...(t.rincian?.barang ?? []).map((b) => b.nama)].some((x) => x.toLowerCase().includes(q)));
  const total = (j: Jenis) => rp(cocok.reduce((a, t) => a + (t.jenis === j ? t.jumlah : 0), 0));

  return (
    <section>
      <div className="saring">
        <label>Cari<input type="search" placeholder="Tempat, barang, atau catatan" value={cari} onChange={(e) => setCari(e.target.value)} /></label>
        <label>Bulan<select value={bulan} onChange={(e) => setBulan(e.target.value)}><option value="">Semua</option>{daftarBulan.map((b) => <option key={b} value={b}>{namaBulan(b)}</option>)}</select></label>
        <label>Jenis<select value={jenis} onChange={(e) => setJenis(e.target.value as Jenis | "")}><option value="">Semua</option><option value="keluar">Uang keluar</option><option value="masuk">Uang masuk</option><option value="pindah">Antar dompet</option></select></label>
      </div>
      <div className="panel">
        <p className="kecil">{data.length ? `${cocok.length} transaksi. Masuk ${total("masuk")}, keluar ${total("keluar")}.` : "Belum ada transaksi. Tambah yang pertama di Catat, yuk."}</p>
        <ul className="daftar" id="semua">{cocok.slice(0, batas).map((t) => <Baris key={t.id} t={t}><button onClick={() => ubah(t)}>Ubah</button><button onClick={() => hapus(t)}>Hapus</button></Baris>)}</ul>
        {cocok.length > batas && <button onClick={() => setBatas(batas + PER_HALAMAN)}>Tampilkan lebih banyak</button>}
      </div>
    </section>
  );
}
