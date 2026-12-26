"use client";
import { useEffect, useRef, useState } from "react";
import { bacaGambar } from "@/lib/ocr";
import type { Nominal } from "@/lib/parser";
import { bacaDokumen, tebakKategori } from "@/lib/struk";
import EditorRincian from "./EditorRincian";
import { buatId, formatTanggal, hariIni, KATEGORI, kategoriLama, type Jenis, type Transaksi } from "@/lib/transaksi";

type Props = { data: Transaksi[]; awal: Transaksi | null; simpan: (t: Transaksi) => Promise<boolean>; kosongkan: () => void; buka: () => void };
const kosong = (): Transaksi => ({ id: "", jumlah: 0, jenis: "keluar", kategori: "Lainnya", tanggal: hariIni(), pihak: "", referensi: "", catatan: "", dibuat: "" });

/** Formulir transaksi. Induknya mengganti `key` untuk mengosongkan atau membuka transaksi lain. */
export default function Catat({ data, awal, simpan, kosongkan, buka }: Props) {
  const [t, setT] = useState<Transaksi>(awal ?? kosong());
  const [calon, setCalon] = useState<Nominal[]>([]), [pesan, setPesan] = useState(""), [mentah, setMentah] = useState("");
  const [gambar, setGambar] = useState(""), [status, setStatus] = useState({ teks: "", maju: 0 }), [tarik, setTarik] = useState(false), [sibuk, setSibuk] = useState(false);
  const giliran = useRef(0), yakinGanda = useRef(""), dataKini = useRef(data);
  const isi = (p: Partial<Transaksi>) => setT((l) => ({ ...l, ...p }));
  const cocokKategori = (jenis: Jenis, k?: string) => (k && KATEGORI[jenis].includes(k) ? k : KATEGORI[jenis].at(-1) ?? "Antar dompet");
  useEffect(() => { dataKini.current = data; }, [data]);

  async function baca(berkas: File) {
    const no = ++giliran.current, masih = () => no === giliran.current;
    setT(kosong()); setCalon([]); setPesan(""); setMentah("");
    setGambar(URL.createObjectURL(berkas));
    try {
      const teks = await bacaGambar(berkas, (s, maju) => { if (masih()) setStatus({ teks: s, maju }); });
      if (!masih()) return;
      const d = bacaDokumen(teks);
      setT({ ...kosong(), jumlah: d.jumlah ?? 0, jenis: d.jenis, tanggal: d.tanggal ?? "", pihak: d.pihak?.slice(0, 120) ?? "", referensi: d.referensi?.slice(0, 80) ?? "", kategori: cocokKategori(d.jenis, kategoriLama(dataKini.current, d.pihak ?? "", d.jenis) ?? d.kategori ?? tebakKategori(d.pihak ?? "")), ...(d.rincian && { rincian: d.rincian }) });
      setCalon(d.nominal); setMentah(teks.join("\n\n"));
      const hilang = [!d.jumlah && "jumlah", !d.tanggal && "tanggal", !d.pihak && "nama", !d.rincian && !d.referensi && "nomor referensi"].filter(Boolean);
      setPesan([d.gagal && "Transaksi ini mungkin belum berhasil. Cek statusnya.", hilang.length > 0 && `Belum terbaca: ${hilang.join(", ")}. Isi manual.`, d.tanggal && Date.now() - Date.parse(d.tanggal) > 180 * 864e5 && `Tanggalnya terbaca ${formatTanggal(d.tanggal, { day: "numeric", month: "long", year: "numeric" })}. Cek tahunnya.`, ...d.peringatan].filter(Boolean).join(" "));
      setStatus({ teks: "Selesai. Cocokin sama gambarnya, terus simpan.", maju: 1 });
    } catch {
      if (masih()) setStatus({ teks: "Gambarnya gagal dibaca. Coba PNG atau JPG lain, atau isi manual.", maju: 0 });
    }
  }

  // Gambar bisa ditempel atau dijatuhkan dari bagian mana pun
  const terima = (daftar?: FileList | null) => { const f = [...(daftar ?? [])].find((x) => x.type.startsWith("image/")); if (f) { buka(); baca(f); } };
  const terimaKini = useRef(terima);
  useEffect(() => { terimaKini.current = terima; });
  useEffect(() => {
    const kendali = new AbortController(), o = { signal: kendali.signal };
    addEventListener("paste", (e) => terimaKini.current(e.clipboardData?.files), o);
    addEventListener("dragover", (e) => { e.preventDefault(); setTarik(true); }, o);
    addEventListener("dragleave", () => setTarik(false), o);
    addEventListener("drop", (e) => { e.preventDefault(); setTarik(false); terimaKini.current(e.dataTransfer?.files); }, o);
    return () => { kendali.abort(); giliran.current++; };
  }, []);
  useEffect(() => () => { if (gambar) URL.revokeObjectURL(gambar); }, [gambar]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    const ref = t.referensi.trim();
    if (!t.jumlah) return setPesan("Isi jumlahnya dulu.");
    if (!t.tanggal) return setPesan("Isi tanggalnya dulu.");
    if (t.tanggal > hariIni()) return setPesan("Tanggalnya masih di masa depan. Cek lagi, ya.");
    const kembar = ref && data.find((x) => x.id !== t.id && x.referensi.toLowerCase() === ref.toLowerCase());
    if (kembar && yakinGanda.current !== ref) {
      yakinGanda.current = ref;
      return setPesan(`Nomor referensi ini sudah tercatat pada ${formatTanggal(kembar.tanggal, { day: "numeric", month: "long", year: "numeric" })}. Klik Simpan sekali lagi kalau memang berbeda.`);
    }
    setPesan(""); setSibuk(true);
    // id dibuat sekali, supaya simpan ulang setelah gangguan jaringan tidak menggandakan catatan
    const jadi = { ...t, id: t.id || buatId(), referensi: ref, ...(t.rincian && { rincian: { ...t.rincian, barang: t.rincian.barang?.filter((b) => b.nama.trim() || b.total) } }), pihak: t.pihak.trim(), catatan: t.catatan.trim(), dibuat: t.dibuat || new Date().toISOString() };
    if (!(await simpan(jadi))) { if (!t.id) setT(jadi); setSibuk(false); }
  }

  return (
    <section className={awal ? "catat mengubah" : "catat"}>
      <form className="panel" onSubmit={kirim} noValidate>
        <h2>{awal ? "Ubah transaksi" : "Transaksi baru"}</h2>
        {pesan && <p role="alert" className="tebal">{pesan}</p>}
        <label>Jumlah (Rp)<input id="jumlah" inputMode="numeric" autoComplete="off" placeholder="0" value={t.jumlah ? t.jumlah.toLocaleString("id-ID") : ""} onChange={(e) => isi({ jumlah: Number(e.target.value.replace(/\D/g, "").slice(0, 15)) })} /></label>
        {calon.length > 0 && <div id="calon" role="group" aria-label="Angka yang ditemukan">{calon.map((c) => <button key={c.label + c.nilai} type="button" aria-pressed={c.nilai === t.jumlah} onClick={() => isi({ jumlah: c.nilai })}>{c.label}: {c.nilai.toLocaleString("id-ID")}</button>)}</div>}
        <div className="isi2">
          <label>Jenis<select id="jenis" value={t.jenis} onChange={(e) => { const j = e.target.value as Jenis; isi({ jenis: j, kategori: cocokKategori(j, kategoriLama(data, t.pihak.trim(), j)) }); }}><option value="keluar">Uang keluar</option><option value="masuk">Uang masuk</option><option value="pindah">Antar dompet sendiri</option></select></label>
          {t.jenis !== "pindah" && <label>Kategori<select id="kategori" value={t.kategori} onChange={(e) => isi({ kategori: e.target.value })}>{KATEGORI[t.jenis].map((k) => <option key={k}>{k}</option>)}</select></label>}
          <label>Tanggal<input id="tanggal" type="date" value={t.tanggal} onChange={(e) => isi({ tanggal: e.target.value })} /></label>
        </div>
        <label>{t.rincian ? "Tempat" : "Tempat, penerima, atau pengirim"}<input id="pihak" autoComplete="off" maxLength={120} value={t.pihak} onChange={(e) => isi({ pihak: e.target.value })} onBlur={() => { const k = !awal && kategoriLama(data, t.pihak.trim(), t.jenis); if (k && t.kategori === "Lainnya") isi({ kategori: cocokKategori(t.jenis, k) }); }} /></label>
        <div className="isi2">
          <label>Nomor referensi<input id="referensi" autoComplete="off" maxLength={80} value={t.referensi} onChange={(e) => isi({ referensi: e.target.value })} /></label>
          <label>Catatan<input id="catatan" autoComplete="off" maxLength={200} value={t.catatan} onChange={(e) => isi({ catatan: e.target.value })} /></label>
        </div>
        {t.rincian ? <EditorRincian nilai={t.rincian} ubah={(rincian) => isi({ rincian })} /> : <button type="button" className="akun tambah" onClick={() => isi({ rincian: {} })}>Tambah rincian struk</button>}
        <div className="aksi"><button id="simpan" className="utama" disabled={sibuk}>{awal ? "Simpan perubahan" : "Simpan"}</button><button type="button" onClick={kosongkan}>{awal ? "Batal" : "Kosongkan"}</button></div>
      </form>
      <div className="panel unggah">
        <h2>Mager ngetik? Upload aja</h2>
        <p className="kecil">Foto struk atau pilih screenshot bukti transfer, nanti formnya keisi sendiri. Gambarnya dibaca di perangkat kamu dan nggak ikut disimpan. Cek dulu sebelum simpan, ya.</p>
        <div className="aksi"><label className="pilih kamera">Foto struk<input id="kamera" type="file" accept="image/*" capture="environment" onChange={(e) => { terima(e.target.files); e.target.value = ""; }} /></label><label className="pilih">Pilih gambar<input id="file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { terima(e.target.files); e.target.value = ""; }} /></label></div>
        <div><div id="status" role="status">{status.teks}</div>{status.teks && <progress max={1} value={status.maju} aria-label="Kemajuan" />}</div>
        <div id="foto" className={tarik ? "tarik" : ""}>{gambar ? <img src={gambar} alt="Bukti transfer pilihan kamu" /> : "Taruh atau tempel screenshot di sini"}</div>
        {mentah && <details><summary>Teks mentah dari OCR</summary><pre>{mentah}</pre></details>}
      </div>
    </section>
  );
}
