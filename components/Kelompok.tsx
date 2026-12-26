import { rp, type Transaksi } from "@/lib/transaksi";
import Baris from "./Baris";

/** Daftar batang yang bisa dibuka: dipakai untuk kategori dan untuk bank atau dompet. */
export default function Kelompok({ kelompok, total, isi, kosong, kunci }: { kelompok: [string, number][]; total: number; isi: (k: string) => Transaksi[]; kosong: string; kunci: string }) {
  return (
    <ul className="kat">
      {kelompok.map(([k, n]) => {
        const daftar = isi(k);
        return (
          <li key={`${kunci}-${k}`}>
            <details>
              <summary>
                <div><span>{k} <span className="kecil">{Math.round((n / total) * 100)}%, {daftar.length} transaksi</span></span><b>{rp(n)}</b></div>
                <i style={{ width: `${(n / kelompok[0][1]) * 100}%` }} />
              </summary>
              <ul className="daftar">{daftar.map((t) => <Baris key={t.id} t={t} />)}</ul>
            </details>
          </li>
        );
      })}
      {!kelompok.length && <li>{kosong}</li>}
    </ul>
  );
}
