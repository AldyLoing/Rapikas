import { LABEL_TEKS, LABEL_UANG } from "@/lib/struk";
import { formatTanggal, hariIni, rp, type Transaksi } from "@/lib/transaksi";

export default function Baris({ t, children }: { t: Transaksi; children?: React.ReactNode }) {
  const r = t.rincian;
  const tahunIni = t.tanggal.startsWith(hariIni().slice(0, 4));
  return (
    <li>
      <span className="kecil">{formatTanggal(t.tanggal, { day: "numeric", month: "short", year: tahunIni ? undefined : "numeric" })}</span>
      <span className="nama">
        <div>{t.pihak || t.catatan || t.kategori}</div>
        <div className="kecil">{[t.kategori, t.sumber, t.rincian?.layanan, t.pihak && t.catatan].filter(Boolean).join(", ")}</div>
      </span>
      <b>{t.jenis === "masuk" ? "+" : t.jenis === "keluar" ? "−" : ""}{rp(t.jumlah)}</b>
      {children}
      {children && r && (
        <details className="nota">
          <summary>Lihat rincian{r.barang?.length ? ` (${r.barang.length} barang)` : ""}</summary>
          {!!r.barang?.length && <ul>{r.barang.map((b, i) => <li key={i}><span>{b.nama}<span className="kecil"> {b.jumlah} × {rp(b.harga)}</span></span><b>{rp(b.total)}</b></li>)}</ul>}
          <dl>
            {(Object.keys(LABEL_UANG) as (keyof typeof LABEL_UANG)[]).filter((k) => r[k] !== undefined).map((k) => <div key={k}><dt>{LABEL_UANG[k]}</dt><dd>{rp(r[k]!)}</dd></div>)}
            {(Object.keys(LABEL_TEKS) as (keyof typeof LABEL_TEKS)[]).filter((k) => r[k]).map((k) => <div key={k}><dt>{LABEL_TEKS[k]}</dt><dd>{r[k]}</dd></div>)}
          </dl>
        </details>
      )}
    </li>
  );
}
