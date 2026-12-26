"use client";
import { useState } from "react";
import { cekGanda, type HasilMutasi } from "@/lib/mutasi";
import { daftarSumber } from "@/lib/sumber";
import { buatId, formatTanggal, KATEGORI, pilihKategori, rp, type Transaksi } from "@/lib/transaksi";

type Props = { hasil: HasilMutasi; namaFile: string; data: Transaksi[]; simpan: (t: Transaksi[]) => Promise<boolean>; batal: () => void };

const PINDAH = "Antar dompet";
/** Daftar transaksi dari PDF atau CSV untuk diperiksa sebelum disimpan sekaligus. */
export default function TinjauMutasi({ hasil, namaFile, data, simpan, batal }: Props) {
  const [baris, setBaris] = useState(() => hasil.baris.map((m) => {
    const ganda = cekGanda(m, data);
    return { ...m, id: buatId(), ganda, pilih: !ganda, kategori: m.jenis === "pindah" ? PINDAH : pilihKategori(data, m.jenis, m.nama, [], m.kategori) };
  }));
  const [sumber, setSumber] = useState(hasil.bank);
  const [sibuk, setSibuk] = useState(false);
  const ubah = (id: string, p: Partial<(typeof baris)[number]>) => setBaris((l) => l.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const dipilih = baris.filter((b) => b.pilih), total = (j: string) => rp(dipilih.reduce((a, b) => a + (b.jenis === j ? b.jumlah : 0), 0)), sudah = baris.filter((b) => b.ganda).length;

  async function kirim() {
    setSibuk(true);
    const kini = new Date().toISOString();
    const ok = await simpan(dipilih.map((b) => ({ id: b.id, jumlah: b.jumlah, jenis: b.jenis, kategori: b.kategori, tanggal: b.tanggal, pihak: b.nama.trim().slice(0, 120), referensi: b.referensi, catatan: `Mutasi ${namaFile}${b.berita ? `: ${b.berita}` : ""}`.slice(0, 200), dibuat: kini, ...(sumber.trim() && { sumber: sumber.trim().slice(0, 40) }) })));
    if (!ok) setSibuk(false);
  }

  return (
    <div className="panel unggah tinjau">
      <h2>Cek dulu isi mutasinya</h2>
      <p>{baris.length} transaksi terbaca dari {namaFile}. {hasil.cocok === true && "Saldonya cocok dari baris ke baris."}{hasil.lewatiValas > 0 && ` ${hasil.lewatiValas} transaksi mata uang asing dilewati.`}</p>
      {hasil.cocok !== true && <p role="alert" className="tebal">{hasil.cocok === false ? "Sebagian saldonya tidak cocok, jadi mungkin ada baris yang salah atau terlewat. Bandingkan dengan file aslinya." : "Saldonya tidak bisa dicek otomatis. Bandingkan dengan file aslinya."}</p>}
      {sudah > 0 && <p className="tebal">{sudah} transaksi sepertinya sudah pernah dicatat, jadi tidak dicentang.</p>}
      <label className="bank">Bank atau dompet<input id="bank-mutasi" list="daftar-bank" value={sumber} maxLength={40} onChange={(e) => setSumber(e.target.value)} /></label>
      <datalist id="daftar-bank">{daftarSumber(data).map((s) => <option key={s} value={s} />)}</datalist>
      <p className="kecil">Pindah uang ke dompet sendiri atau bayar tagihan kartu kredit? Pilih "Antar dompet" supaya tidak terhitung dua kali.</p>
      <ul className="mutasi">
        {baris.map((b) => (
          <li key={b.id} className={b.pilih ? "" : "mati"}>
            <label className="centang"><input type="checkbox" checked={b.pilih} onChange={(e) => ubah(b.id, { pilih: e.target.checked })} aria-label={`Simpan ${b.nama}, ${rp(b.jumlah)}`} /></label>
            <div className="ket"><input value={b.nama} maxLength={120} aria-label="Nama" title={b.asli} onChange={(e) => ubah(b.id, { nama: e.target.value })} /><span className="kecil">{formatTanggal(b.tanggal, { day: "numeric", month: "short", year: "numeric" })}{b.berita && `, ${b.berita}`}{b.ganda === "sudah" ? ", sudah tercatat" : b.ganda === "mirip" ? ", mirip catatan lain" : ""}</span></div>
            <select value={b.kategori} aria-label={`Kategori ${b.nama}`} onChange={(e) => ubah(b.id, { kategori: e.target.value, jenis: e.target.value === PINDAH ? "pindah" : b.masuk ? "masuk" : "keluar" })}>{[...KATEGORI[b.masuk ? "masuk" : "keluar"], PINDAH].map((k) => <option key={k}>{k}</option>)}</select>
            <b>{b.masuk ? "+" : "−"}{rp(b.jumlah)}</b>
          </li>
        ))}
      </ul>
      <p className="tebal">Dipilih: masuk {total("masuk")}, keluar {total("keluar")}</p>
      <div className="aksi"><button className="utama" disabled={sibuk || !dipilih.length} onClick={kirim}>Simpan {dipilih.length} transaksi</button><button onClick={batal}>Batal</button></div>
    </div>
  );
}
