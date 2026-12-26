import { rp, type kelompokkan } from "@/lib/transaksi";
import Baris from "./Baris";

type Props = { kelompok: ReturnType<typeof kelompokkan>; total: number; kosong: string; kunci: string; jenis: "masuk" | "keluar" };

/** Daftar batang yang bisa dibuka: dipakai untuk kategori, bank atau dompet, dan asal pemasukan. */
export default function Kelompok({ kelompok, total, kosong, kunci, jenis }: Props) {
  const terbesar = Math.max(...kelompok.map((k) => k.total));
  return (
    <ul className={jenis === "masuk" ? "kat in" : "kat"}>
      {kelompok.map((k) => (
        <li key={`${kunci}-${k.nama}`}>
          <details>
            <summary>
              <div><span>{k.nama} <span className="kecil">{Math.round((k.total / total) * 100)}%, {k.daftar.length} transaksi</span></span><b>{rp(k.total)}</b></div>
              <i style={{ width: `${(k.total / terbesar) * 100}%` }} />
            </summary>
            <ul className="daftar">{k.daftar.map((t) => <Baris key={t.id} t={t} />)}</ul>
          </details>
        </li>
      ))}
      {!kelompok.length && <li>{kosong}</li>}
    </ul>
  );
}
