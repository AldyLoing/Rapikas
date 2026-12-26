"use client";
import { useEffect, useRef, useState } from "react";
import { geser, hariIni, jumlahkan, namaBulan, ringkas, rp, type Transaksi } from "@/lib/transaksi";

const TINGGI = 270, KIRI = 54, BAWAH = 28, ATAS = 10;

export default function Grafik({ data, bulan, pilih }: { data: Transaksi[]; bulan: string; pilih: (b: string) => void }) {
  const wadah = useRef<HTMLDivElement>(null);
  const [lebar, setLebar] = useState(0);
  const [aktif, setAktif] = useState<number | null>(null);
  useEffect(() => {
    const p = new ResizeObserver(([e]) => setLebar(e.contentRect.width));
    p.observe(wadah.current!);
    return () => p.disconnect();
  }, []);

  const kini = hariIni().slice(0, 7), akhir = geser(bulan, 5) > kini ? kini : geser(bulan, 5); // bulan terpilih selalu ikut terlihat
  const seri = [5, 4, 3, 2, 1, 0].map((i) => { const b = geser(akhir, -i); return { b, ...jumlahkan(data, b) }; });
  const puncak = Math.max(1000, ...seri.flatMap((s) => [s.masuk, s.keluar])), kasar = puncak / 3, satuan = 10 ** Math.floor(Math.log10(kasar));
  const langkah = [1, 2, 2.5, 5, 10].map((x) => x * satuan).find((x) => x >= kasar)!, garis = Math.ceil(puncak / langkah);
  const y = (v: number) => ATAS + (TINGGI - ATAS - BAWAH) * (1 - v / (garis * langkah));
  const kolom = (lebar - KIRI) / 6, batang = Math.min(24, kolom / 2 - 6);
  const tengah = (i: number) => KIRI + (i + 0.5) * kolom;
  const bentuk = (x: number, v: number) => { const t = y(0) - y(v), r = Math.min(4, t); return `M${x} ${y(0)}v${-(t - r)}q0 ${-r} ${r} ${-r}h${batang - 2 * r}q${r} 0 ${r} ${r}v${t - r}z`; };
  const d = aktif === null ? null : seri[aktif];

  return (
    <>
      <div id="wadah" ref={wadah}>
        <svg id="grafik" role="group" aria-label="Pemasukan dan pengeluaran enam bulan">
          {lebar > 0 && <>
            {seri.map((s, i) => (
              <rect key={s.b} x={KIRI + i * kolom} width={kolom} height={TINGGI} rx={6} className={"kena" + (s.b === bulan ? " pilihan" : "")}
                role="button" tabIndex={0} aria-label={`${namaBulan(s.b)}: masuk ${rp(s.masuk)}, keluar ${rp(s.keluar)}`}
                onClick={() => pilih(s.b)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pilih(s.b); } }}
                onPointerEnter={() => setAktif(i)} onPointerLeave={() => setAktif(null)} onFocus={() => setAktif(i)} onBlur={() => setAktif(null)} />
            ))}
            <g pointerEvents="none">
              {Array.from({ length: garis + 1 }, (_, n) => n * langkah).map((v) => (
                <g key={v}><line x1={KIRI} x2={lebar} y1={y(v)} y2={y(v)} style={{ stroke: v ? "var(--grid)" : "var(--line)" }} /><text x={KIRI - 8} y={y(v) + 4} textAnchor="end">{ringkas(v)}</text></g>
              ))}
              {seri.map((s, i) => (
                <g key={s.b}>
                  {s.masuk > 0 && <path d={bentuk(tengah(i) - batang - 1, s.masuk)} style={{ fill: "var(--in)" }} />}
                  {s.keluar > 0 && <path d={bentuk(tengah(i) + 1, s.keluar)} style={{ fill: "var(--out)" }} />}
                  <text x={tengah(i)} y={TINGGI - 8} textAnchor="middle">{namaBulan(s.b, { month: "short" })}</text>
                </g>
              ))}
            </g>
          </>}
        </svg>
        {d && <div id="tip" style={{ left: `clamp(0px, ${tengah(aktif!) - 85}px, ${Math.max(0, lebar - 170)}px)`, width: 170 }}><b>{namaBulan(d.b)}</b><div>Masuk {rp(d.masuk)}</div><div>Keluar {rp(d.keluar)}</div></div>}
      </div>
      <details>
        <summary>Lihat sebagai tabel</summary>
        <table><thead><tr><th>Bulan</th><th>Masuk</th><th>Keluar</th></tr></thead>
          <tbody>{seri.map((s) => <tr key={s.b}><td>{namaBulan(s.b)}</td><td>{rp(s.masuk)}</td><td>{rp(s.keluar)}</td></tr>)}</tbody></table>
      </details>
    </>
  );
}
