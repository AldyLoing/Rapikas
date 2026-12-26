import { formatTanggal, hariIni, rp, type Transaksi } from "@/lib/transaksi";

export default function Baris({ t, children }: { t: Transaksi; children?: React.ReactNode }) {
  const tahunIni = t.tanggal.startsWith(hariIni().slice(0, 4));
  return (
    <li>
      <span className="kecil">{formatTanggal(t.tanggal, { day: "numeric", month: "short", year: tahunIni ? undefined : "numeric" })}</span>
      <span className="nama">
        <div>{t.pihak || t.catatan || t.kategori}</div>
        <div className="kecil">{[t.kategori, t.pihak && t.catatan].filter(Boolean).join(", ")}</div>
      </span>
      <b>{t.jenis === "masuk" ? "+" : t.jenis === "keluar" ? "−" : ""}{rp(t.jumlah)}</b>
      {children}
    </li>
  );
}
