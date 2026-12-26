"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import * as gudang from "@/lib/simpan";
import { MODE_COBA } from "@/lib/supabase/env";
import { dataContoh, hariIni, type Transaksi } from "@/lib/transaksi";
import Catat from "./Catat";
import Ringkasan from "./Ringkasan";
import Riwayat from "./Riwayat";

const TAB = { ringkasan: "Ringkasan", catat: "Catat", riwayat: "Riwayat" };
type Tab = keyof typeof TAB;
/** Bulan terakhir yang punya transaksi, supaya ringkasan tidak dibuka dalam keadaan kosong. */
const bulanAwal = (d: Transaksi[]) => d.reduce((a, t) => (t.tanggal > a ? t.tanggal : a), "").slice(0, 7) || hariIni().slice(0, 7);
type Toast = { teks: string; tombol?: string; aksi?: () => void };

export default function Aplikasi() {
  const [data, setData] = useState<Transaksi[] | null>(null), [gagal, setGagal] = useState(false);
  const [tab, setTab] = useState<Tab>("ringkasan"), [bulan, setBulan] = useState("");
  const [form, setForm] = useState<{ no: number; awal: Transaksi | null }>({ no: 0, awal: null });
  const [toast, setToast] = useState<Toast | null>(null), jam = useRef<ReturnType<typeof setTimeout>>(undefined);

  const tampilkan = (t: Toast) => { clearTimeout(jam.current); setToast(t); jam.current = setTimeout(() => setToast(null), 7000); };
  const muat = useCallback(async () => {
    setGagal(false);
    try { const d = await gudang.muat(); setBulan((b) => b || bulanAwal(d)); setData(d); } catch { setGagal(true); }
  }, []);
  useEffect(() => { muat(); }, [muat]);
  useEffect(() => {
    const rute = () => { const h = location.hash.slice(1); setTab(h in TAB ? (h as Tab) : "ringkasan"); scrollTo(0, 0); };
    rute(); addEventListener("hashchange", rute);
    return () => removeEventListener("hashchange", rute);
  }, []);
  const formBaru = (awal: Transaksi | null = null) => setForm((f) => ({ no: f.no + 1, awal }));
  const mulaiUbah = (t: Transaksi) => { formBaru(t); location.hash = "catat"; };
  const belumTersimpan = () => tampilkan({ teks: "Belum tersimpan. Cek internet kamu, lalu coba lagi." });

  // PGRST204: kolom belum ada di database
  const gagalSimpan = (e: unknown) => ((e as { code?: string })?.code === "PGRST204" ? tampilkan({ teks: "Database belum diperbarui. Jalankan dulu semua file di folder supabase/migrations." }) : belumTersimpan());

  async function tulis(t: Transaksi) {
    try { await gudang.simpan(t); } catch (e) { gagalSimpan(e); return false; }
    setData((d) => [...(d ?? []).filter((x) => x.id !== t.id), t]);
    return true;
  }
  async function simpan(t: Transaksi) {
    if (!(await tulis(t))) return false;
    setBulan(t.tanggal.slice(0, 7)); formBaru();
    tampilkan({ teks: "Sip, udah kecatat!", tombol: "Lihat ringkasan", aksi: () => { location.hash = "ringkasan"; } });
    return true;
  }
  async function simpanBanyak(daftar: Transaksi[]) {
    try { await gudang.simpanBanyak(daftar); } catch (e) { gagalSimpan(e); return false; }
    const baru = [...(data ?? []), ...daftar];
    setData(baru); setBulan(bulanAwal(daftar)); formBaru();
    tampilkan({ teks: `Sip, ${daftar.length} transaksi kecatat!`, tombol: "Lihat ringkasan", aksi: () => { location.hash = "ringkasan"; } });
    return true;
  }
  async function hapus(t: Transaksi) {
    try { await gudang.hapus(t.id); } catch { return belumTersimpan(); }
    setData((d) => (d ?? []).filter((x) => x.id !== t.id));
    if (form.awal?.id === t.id) formBaru();
    tampilkan({ teks: "Transaksi dihapus.", tombol: "Urungkan", aksi: () => { tulis(t); } });
  }

  const contoh = data?.length === 0;
  const info = [MODE_COBA && "Mode coba: catatan hanya tersimpan di browser ini. Sambungkan Supabase untuk memakainya sungguhan.", contoh && "Ini masih angka contoh. Catat transaksi pertama kamu biar jadi data asli."].filter(Boolean).join(" ");

  return (
    <>
      <header>
        <h1>Rapikas</h1>
        <nav aria-label="Bagian">{Object.entries(TAB).map(([k, n]) => <a key={k} href={"#" + k} aria-current={tab === k ? "page" : undefined}>{n}</a>)}</nav>
        {!MODE_COBA && <button className="akun" onClick={gudang.keluarAkun}>Keluar akun</button>}
      </header>
      <main>
        {gagal ? <div className="panel aksi"><p>Catatan kamu belum bisa dimuat. Cek internet, lalu coba lagi.</p><button onClick={muat}>Coba lagi</button></div>
          : !data ? <p id="info" role="status">Memuat catatan…</p>
          : <>
            <p id="info" role="status">{info}</p>
            {tab === "ringkasan" && <Ringkasan data={contoh ? dataContoh() : data} bulan={bulan} setBulan={setBulan} contoh={contoh ?? false} ubah={mulaiUbah} hapus={hapus} />}
            <div hidden={tab !== "catat"}><Catat key={form.no} data={data} awal={form.awal} simpan={simpan} simpanBanyak={simpanBanyak} kosongkan={() => formBaru()} buka={() => { location.hash = "catat"; }} /></div>
            {tab === "riwayat" && <Riwayat data={data} ubah={mulaiUbah} hapus={hapus} />}
          </>}
      </main>
      {toast && <div id="toast" role="status"><span>{toast.teks}</span>{toast.tombol && <button onClick={() => { setToast(null); toast.aksi?.(); }}>{toast.tombol}</button>}</div>}
    </>
  );
}
