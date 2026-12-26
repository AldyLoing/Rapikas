"use client";
import { BELUM, geser, hariIni, jumlahkan, namaBulan, rp, urut, type Transaksi } from "@/lib/transaksi";
import Baris from "./Baris";
import Dompet from "./Dompet";
import Grafik from "./Grafik";
import Kelompok from "./Kelompok";

type Props = { data: Transaksi[]; bulan: string; setBulan: (b: string) => void; contoh: boolean; ubah: (t: Transaksi) => void; hapus: (t: Transaksi) => void };

export default function Ringkasan({ data, bulan, setBulan, contoh, ubah, hapus }: Props) {
  const kini = jumlahkan(data, bulan), lalu = jumlahkan(data, geser(bulan, -1)), boncos = kini.masuk < kini.keluar;
  const kategori = Object.entries(kini.kategori).sort((a, b) => b[1] - a[1]);
  const sumber = Object.entries(kini.sumber).sort((a, b) => Number(a[0] === BELUM) - Number(b[0] === BELUM) || b[1] - a[1]), teratas = sumber.find(([k]) => k !== BELUM);
  const isiKelompok = (cocok: (t: Transaksi) => boolean) => data.filter((t) => t.jenis === "keluar" && t.tanggal.startsWith(bulan) && cocok(t)).sort((a, b) => b.jumlah - a.jumlah);
  const tombol = (t: Transaksi) => !contoh && <><button onClick={() => ubah(t)}>Ubah</button><button onClick={() => hapus(t)}>Hapus</button></>;
  const baru = urut(data.filter((t) => t.tanggal.startsWith(bulan))).slice(0, 5);
  const banding = (a: number, b: number) => {
    if (!b) return "";
    const p = Math.round(((a - b) / b) * 100);
    return p ? `${p > 0 ? "Naik" : "Turun"} ${Math.abs(p)}% dari ${namaBulan(geser(bulan, -1), { month: "long" })}` : "Sama dengan bulan lalu";
  };

  return (
    <section>
      <div className="bulan">
        <button aria-label="Bulan sebelumnya" onClick={() => setBulan(geser(bulan, -1))}>‹</button>
        <h2>{namaBulan(bulan)}</h2>
        <button aria-label="Bulan berikutnya" disabled={bulan >= hariIni().slice(0, 7)} onClick={() => setBulan(geser(bulan, 1))}>›</button>
      </div>
      <div className="angka">
        <div className="sisa">
          <div id="lsisa">{boncos ? "Boncos! Keluar lebih gede dari masuk" : `Sisa duit ${namaBulan(bulan, { month: "long" })}`}</div>
          <div className="besar" id="sisa">{rp(kini.masuk - kini.keluar)}</div>
          <Dompet boncos={boncos} />
        </div>
        <div className="uang"><div><span className="kunci" />Masuk</div><div className="sedang" id="masuk">{rp(kini.masuk)}</div><div className="kecil">{banding(kini.masuk, lalu.masuk)}</div></div>
        <div className="uang"><div><span className="kunci k" />Keluar</div><div className="sedang" id="keluar">{rp(kini.keluar)}</div><div className="kecil">{banding(kini.keluar, lalu.keluar)}</div></div>
      </div>
      <div className="dua">
        <div className="panel">
          <div className="judul"><h2>6 bulan ke belakang</h2><span className="kecil"><span className="kunci" />Masuk &nbsp;<span className="kunci k" />Keluar</span></div>
          <Grafik data={data} bulan={bulan} pilih={setBulan} />
        </div>
        <div className="panel">
          <div className="judul"><h2>{kategori.length ? `Paling boros: ${kategori[0][0]}, ${Math.round((kategori[0][1] / kini.keluar) * 100)}%` : "Pengeluaran per kategori"}</h2></div>
          {kategori.length > 0 && <p className="kecil petunjuk">Klik kategorinya buat lihat isinya.</p>}
          <Kelompok kunci={bulan} kelompok={kategori} total={kini.keluar} isi={(k) => isiKelompok((t) => t.kategori === k)} kosong="Belum ada duit keluar bulan ini. Aman!" />
        </div>
      </div>
      <div className="panel jarak">
        <div className="judul"><h2>{teratas ? `Paling banyak dari ${teratas[0]}, ${Math.round((teratas[1] / kini.keluar) * 100)}%` : "Pengeluaran per bank dan dompet"}</h2></div>
        {sumber.length > 0 && <p className="kecil petunjuk">{sumber.some(([k]) => k === BELUM) ? "Yang belum diisi bisa dilengkapi lewat Ubah, di kolom Bank atau dompet." : "Klik namanya buat lihat isinya."}</p>}
        <Kelompok kunci={bulan} kelompok={sumber} total={kini.keluar} isi={(k) => isiKelompok((t) => (t.sumber || BELUM) === k)} kosong="Belum ada duit keluar bulan ini." />
      </div>
      <div className="panel">
        <div className="judul"><h2>Baru aja</h2><a href="#riwayat" style={{ color: "inherit", fontWeight: 700 }}>Lihat semua</a></div>
        <ul className="daftar">{baru.map((t) => <Baris key={t.id} t={t}>{tombol(t)}</Baris>)}{!baru.length && <li>Masih kosong. Yuk, catat yang pertama.</li>}</ul>
      </div>
    </section>
  );
}
