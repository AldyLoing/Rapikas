"use client";
import { useEffect, useRef, useState } from "react";
import { bacaDenganAi, bacaGambar, cekAi, GalatAi } from "@/lib/ocr";
import { bacaCsv } from "@/lib/csv";
import { bacaMutasi, type HasilMutasi } from "@/lib/mutasi";
import type { Nominal } from "@/lib/parser";
import { bukaPdf, PerluSandi, type IsiPdf } from "@/lib/pdf";
import { bacaDokumen, type Dokumen } from "@/lib/struk";
import { cariKembar, gabungkan } from "@/lib/ganda";
import { daftarSumber, sumberKartu } from "@/lib/sumber";
import EditorRincian from "./EditorRincian";
import TinjauMutasi from "./TinjauMutasi";
import { buatId, formatTanggal, hariIni, KATEGORI, pilihKategori, rp, type Jenis, type Transaksi } from "@/lib/transaksi";

type Props = { data: Transaksi[]; awal: Transaksi | null; simpan: (t: Transaksi) => Promise<boolean>; simpanBanyak: (t: Transaksi[]) => Promise<boolean>; kosongkan: () => void; buka: () => void };
/** Berkas mutasi dari KlikBCA, bisa berakhiran .csv atau .xls. */
const berkasCsv = (f: File) => /\.(csv|xlsx?)$/i.test(f.name) || f.type === "text/csv";
const kosong = (): Transaksi => ({ id: "", jumlah: 0, jenis: "keluar", kategori: "Lainnya", tanggal: hariIni(), pihak: "", referensi: "", catatan: "", dibuat: "" });

/** Formulir transaksi. Induknya mengganti `key` untuk mengosongkan atau membuka transaksi lain. */
export default function Catat({ data, awal, simpan, simpanBanyak, kosongkan, buka }: Props) {
  const [t, setT] = useState<Transaksi>(awal ?? kosong());
  const [calon, setCalon] = useState<Nominal[]>([]), [pesan, setPesan] = useState(""), [mentah, setMentah] = useState("");
  const [gambar, setGambar] = useState(""), [status, setStatus] = useState({ teks: "", maju: 0 }), [tarik, setTarik] = useState(false), [sibuk, setSibuk] = useState(false);
  const [mutasi, setMutasi] = useState<{ hasil: HasilMutasi; nama: string } | null>(null), [kunci, setKunci] = useState<{ berkas: File; salah: boolean } | null>(null);
  const [adaAi, setAdaAi] = useState(false), [pakaiAi, setPakaiAi] = useState(false), [foto, setFoto] = useState<File | null>(null), [olehAi, setOlehAi] = useState(false);
  const [tebak, setTebak] = useState(!awal); // berhenti menebak setelah kategori dipilih sendiri
  const [beda, setBeda] = useState("");
  const giliran = useRef(0), yakinGanda = useRef(""), dataKini = useRef(data);
  const isi = (p: Partial<Transaksi>) => setT((l) => ({ ...l, ...p }));
  const isiDanTebak = (p: Partial<Transaksi>) => setT((l) => { const n = { ...l, ...p }; return tebak ? { ...n, kategori: pilihKategori(data, n.jenis, n.pihak, n.rincian?.barang) } : n; });
  useEffect(() => { dataKini.current = data; }, [data]);
  useEffect(() => { cekAi().then(setAdaAi); try { setPakaiAi(localStorage.getItem("rapikas-ai") === "ya"); } catch { /* penyimpanan browser dimatikan */ } }, []);
  const pilihAi = (v: boolean) => { setPakaiAi(v); try { localStorage.setItem("rapikas-ai", v ? "ya" : "tidak"); } catch { /* pilihan hanya berlaku sampai halaman ditutup */ } };

  async function baca(berkas: File, sandi?: string, ai = adaAi && pakaiAi) {
    const no = ++giliran.current, masih = () => no === giliran.current, pdf = berkas.type === "application/pdf" || /\.pdf$/i.test(berkas.name), csv = berkasCsv(berkas);
    const lapor = (s: string, maju: number) => { if (masih()) setStatus({ teks: s, maju }); };
    let isi: IsiPdf | null = null;
    setT(kosong()); setTebak(true); setCalon([]); setPesan(""); setBeda(""); setMentah(""); setMutasi(null); setKunci(null);
    setGambar(pdf || csv ? "" : URL.createObjectURL(berkas)); setFoto(pdf || csv ? null : berkas); setOlehAi(false);
    const isiDari = (d: Dokumen, teks: string[]) => {
      setT({ ...kosong(), jumlah: d.jumlah ?? 0, jenis: d.jenis, tanggal: d.tanggal ?? "", pihak: d.pihak?.slice(0, 120) ?? "", referensi: d.referensi?.slice(0, 80) ?? "", kategori: pilihKategori(dataKini.current, d.jenis, d.pihak ?? "", d.rincian?.barang, d.kategori), ...(d.rincian && { rincian: d.rincian }), sumber: d.sumber || sumberKartu(dataKini.current, d.rincian?.kartu) });
      if (!d.jumlah) {
        // Biasanya tulisan tangan: buka formulir manual dengan satu baris barang kosong
        setT((l) => ({ ...l, tanggal: d.tanggal ?? hariIni(), rincian: { ...l.rincian, barang: l.rincian?.barang ?? [{ nama: "", jumlah: 1, harga: 0, total: 0 }] } }));
        setPesan(`Rapikas belum bisa membaca tulisan tangan atau foto yang kurang jelas. ${adaAi && !ai ? "Coba tombol AI, atau isi" : "Isi"} manual sambil lihat fotonya, ya.`);
        setStatus({ teks: "Jumlahnya tidak terbaca.", maju: 1 }); setMentah(teks.join("\n\n"));
        return;
      }
      setCalon(d.nominal); setMentah(teks.join("\n\n"));
      const hilang = [!d.tanggal && "tanggal", !d.pihak && "nama", !d.rincian && !d.referensi && "nomor referensi"].filter(Boolean);
      setPesan([d.gagal && "Transaksi ini mungkin belum berhasil. Cek statusnya.", hilang.length > 0 && `Belum terbaca: ${hilang.join(", ")}. Isi manual.`, d.tanggal && Date.now() - Date.parse(d.tanggal) > 180 * 864e5 && `Tanggalnya terbaca ${formatTanggal(d.tanggal, { day: "numeric", month: "long", year: "numeric" })}. Cek tahunnya.`, ...d.peringatan].filter(Boolean).join(" "));
      setStatus({ teks: "Selesai. Cocokin sama gambarnya, terus simpan.", maju: 1 });
    };
    try {
      if (csv) {
        const hasil = bacaCsv(await berkas.text());
        if (!masih()) return;
        if (!hasil) throw new GalatAi("Isi file ini belum dikenali. Yang bisa dibaca: CSV mutasi dari KlikBCA, atau PDF mutasi dari bank lain.");
        setMutasi({ hasil, nama: `${hasil.bank} ${formatTanggal(hasil.baris[0].tanggal, { month: "short", year: "numeric" })}` }); setStatus({ teks: "", maju: 0 });
        return;
      }
      if (ai && !pdf) {
        lapor("AI sedang membaca fotonya…", 0.5);
        const d = await bacaDenganAi(berkas);
        if (masih()) { isiDari(d, []); setOlehAi(true); }
        return;
      }
      let teks: string[];
      if (pdf) {
        lapor("Membuka PDF…", 0.2);
        isi = await bukaPdf(berkas, sandi);
        if (!masih()) return;
        const hasil = bacaMutasi(isi.halaman);
        if (hasil) { setMutasi({ hasil, nama: berkas.name.replace(/\.pdf$/i, "").replace(/\d{6,}/g, "").replace(/[_\s]+/g, " ").trim() }); setStatus({ teks: "", maju: 0 }); return; }
        const tulisan = isi.halaman.flat().map((b) => b.teks).join("\n");
        if (tulisan.replace(/\s/g, "").length > 40) teks = [tulisan];
        else { teks = []; for (const g of await isi.gambar()) { if (!masih()) return; teks.push((await bacaGambar(g, lapor)).join("\n")); } teks = [teks.join("\n")];
          if (/mutasi\s+rekening|rekening\s+koran|e-?statement|account\s+statement/i.test(teks[0])) throw new GalatAi("PDF mutasi ini berisi gambar, bukan teks, jadi angkanya tidak bisa dibaca dengan aman. Unduh e-statement asli dari aplikasi bank, jangan lewat Print atau screenshot."); }
      } else teks = await bacaGambar(berkas, lapor);
      if (!masih()) return;
      isiDari(bacaDokumen(teks), teks);
    } catch (e) {
      if (!masih()) return;
      if (e instanceof GalatAi) setStatus({ teks: e.message, maju: 0 });
      else if (e instanceof PerluSandi) { setKunci({ berkas, salah: e.salah }); setStatus({ teks: "", maju: 0 }); }
      else setStatus({ teks: `${pdf ? "PDF" : csv ? "File" : "Gambar"}-nya gagal dibaca. Coba file lain, atau isi manual.`, maju: 0 });
    } finally { isi?.tutup(); }
  }

  // Gambar bisa ditempel atau dijatuhkan dari bagian mana pun
  const terima = (daftar?: FileList | null) => { const f = [...(daftar ?? [])].find((x) => x.type.startsWith("image/") || x.type === "application/pdf" || /\.pdf$/i.test(x.name) || berkasCsv(x)); if (f) { buka(); baca(f); } };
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

  // Nota toko dan slip mesin kartu untuk pembelian yang sama
  const kembar = awal ? null : cariKembar(data, t), mirip = kembar && beda !== kembar.lama.id ? kembar : null;
  async function gabung() {
    if (!mirip) return;
    setSibuk(true); if (!(await simpan(gabungkan(mirip, t)))) setSibuk(false);
  }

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
    if (mirip) return setPesan("Pilih dulu: gabungkan dengan catatan lama, atau tandai sebagai transaksi yang berbeda.");
    setPesan(""); setSibuk(true);
    // id dibuat sekali, supaya simpan ulang setelah gangguan jaringan tidak menggandakan catatan
    const jadi = { ...t, id: t.id || buatId(), referensi: ref, ...(t.rincian && { rincian: { ...t.rincian, barang: t.rincian.barang?.filter((b) => b.nama.trim() || b.total) } }), pihak: t.pihak.trim(), ...(t.sumber !== undefined && { sumber: t.sumber.trim() }), catatan: t.catatan.trim(), dibuat: t.dibuat || new Date().toISOString() };
    if (!(await simpan(jadi))) { if (!t.id) setT(jadi); setSibuk(false); }
  }

  if (mutasi) return <section><TinjauMutasi hasil={mutasi.hasil} namaFile={mutasi.nama} data={data} simpan={simpanBanyak} batal={() => setMutasi(null)} /></section>;

  return (
    <section className={awal ? "catat mengubah" : "catat"}>
      <form className="panel" onSubmit={kirim} noValidate>
        <h2>{awal ? "Ubah transaksi" : "Transaksi baru"}</h2>
        {pesan && <p role="alert" className="tebal">{pesan}</p>}
        {mirip && (
          <div className="kembar" role="alert">
            <p><b>{mirip.sebagian ? "Sepertinya slip ini membayar sebagian dari" : "Sepertinya sudah tercatat:"} {mirip.lama.pihak || mirip.lama.kategori}</b>, {rp(mirip.lama.jumlah)}, {formatTanggal(mirip.lama.tanggal, { day: "numeric", month: "short" })}. Nota toko dan slip mesin bank biasanya satu transaksi yang sama.</p>
            <div className="aksi"><button type="button" className="utama" disabled={sibuk} onClick={gabung}>Gabungkan</button><button type="button" onClick={() => { setBeda(mirip.lama.id); setPesan(""); }}>Beda transaksi</button></div>
          </div>
        )}
        <label>Jumlah (Rp)<input id="jumlah" inputMode="numeric" autoComplete="off" placeholder="0" value={t.jumlah ? t.jumlah.toLocaleString("id-ID") : ""} onChange={(e) => isi({ jumlah: Number(e.target.value.replace(/\D/g, "").slice(0, 15)) })} /></label>
        {calon.length > 0 && <div id="calon" role="group" aria-label="Angka yang ditemukan">{calon.map((c) => <button key={c.label + c.nilai} type="button" aria-pressed={c.nilai === t.jumlah} onClick={() => isi({ jumlah: c.nilai })}>{c.label}: {c.nilai.toLocaleString("id-ID")}</button>)}</div>}
        <div className="isi2">
          <label>Jenis<select id="jenis" value={t.jenis} onChange={(e) => { const j = e.target.value as Jenis; setTebak(true); isi({ jenis: j, kategori: pilihKategori(data, j, t.pihak, t.rincian?.barang) }); }}><option value="keluar">Uang keluar</option><option value="masuk">Uang masuk</option><option value="pindah">Antar dompet sendiri</option></select></label>
          {t.jenis !== "pindah" && <label>Kategori<select id="kategori" value={t.kategori} onChange={(e) => { setTebak(false); isi({ kategori: e.target.value }); }}>{KATEGORI[t.jenis].map((k) => <option key={k}>{k}</option>)}</select>{tebak && t.kategori !== "Lainnya" && <span className="kecil">Ditebak otomatis, bisa diganti</span>}</label>}
          <label>Tanggal<input id="tanggal" type="date" value={t.tanggal} onChange={(e) => isi({ tanggal: e.target.value })} /></label>
        </div>
        <label>{t.rincian ? "Tempat" : "Tempat, penerima, atau pengirim"}<input id="pihak" autoComplete="off" maxLength={120} value={t.pihak} onChange={(e) => isiDanTebak({ pihak: e.target.value })} /></label>
        <label>Bank atau dompet<input id="sumber" list="daftar-sumber" autoComplete="off" maxLength={40} placeholder="Danamon, BNI, ShopeePay…" value={t.sumber ?? ""} onChange={(e) => isi({ sumber: e.target.value })} />{t.rincian?.slip && !t.sumber && <span className="kecil">Logo di slip adalah bank pemilik mesinnya. Isi bank kartumu{t.rincian.kartu ? ` (akhiran ${t.rincian.kartu}), nanti diingat` : ""}.</span>}</label>
        <datalist id="daftar-sumber">{daftarSumber(data).map((s) => <option key={s} value={s} />)}</datalist>
        <div className="isi2">
          <label>Nomor referensi<input id="referensi" autoComplete="off" maxLength={80} value={t.referensi} onChange={(e) => isi({ referensi: e.target.value })} /></label>
          <label>Catatan<input id="catatan" autoComplete="off" maxLength={200} value={t.catatan} onChange={(e) => isi({ catatan: e.target.value })} /></label>
        </div>
        {t.rincian ? <EditorRincian nilai={t.rincian} ubah={(rincian) => isiDanTebak({ rincian })} /> : <button type="button" className="akun tambah" onClick={() => isi({ rincian: {} })}>Tambah rincian struk</button>}
        <div className="aksi"><button id="simpan" className="utama" disabled={sibuk}>{awal ? "Simpan perubahan" : "Simpan"}</button><button type="button" onClick={kosongkan}>{awal ? "Batal" : "Kosongkan"}</button></div>
      </form>
      <div className="panel unggah">
        <h2>Mager ngetik? Upload aja</h2>
        <p className="kecil">Foto struk, pilih screenshot bukti transfer, atau upload mutasi rekening (PDF, atau CSV dari BCA). {adaAi && pakaiAi ? "Mutasi tetap dibaca di perangkat kamu." : "Filenya dibaca di perangkat kamu dan nggak ikut disimpan."} Cek dulu sebelum simpan, ya.</p>
        {adaAi && <label className="pakai-ai"><input id="pakai-ai" type="checkbox" checked={pakaiAi} onChange={(e) => pilihAi(e.target.checked)} /><span>Baca foto pakai AI<span className="kecil">Bisa tulisan tangan dan lebih teliti. Fotonya dikirim ke layanan AI (Claude) lewat server Rapikas.</span></span></label>}
        <div className="aksi"><label className="pilih kamera">Foto struk<input id="kamera" type="file" accept="image/*" capture="environment" onChange={(e) => { terima(e.target.files); e.target.value = ""; }} /></label><label className="pilih">Pilih gambar atau file<input id="file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf,text/csv,application/vnd.ms-excel,.csv,.xls" onChange={(e) => { terima(e.target.files); e.target.value = ""; }} /></label></div>
        {kunci && (
          <form className="kunci-pdf" onSubmit={(e) => { e.preventDefault(); baca(kunci.berkas, String(new FormData(e.currentTarget).get("sandi-pdf"))); }}>
            <p role="alert" className="tebal">{kunci.salah ? "Kata sandinya salah. Coba lagi." : "PDF ini dikunci. Masukkan kata sandinya; hanya dipakai di perangkat ini."}</p>
            <label>Kata sandi PDF<input name="sandi-pdf" type="password" autoComplete="off" required autoFocus /></label>
            <button>Buka PDF</button>
          </form>
        )}
        <div><div id="status" role="status">{status.teks}</div>{status.teks && <progress max={1} value={status.maju} aria-label="Kemajuan" />}</div>
        {adaAi && foto && !olehAi && status.maju === 1 && <div><button type="button" onClick={() => baca(foto, undefined, true)}>Kurang pas? Baca pakai AI</button><p className="kecil">Fotonya akan dikirim ke layanan AI (Claude).</p></div>}
        <div id="foto" className={tarik ? "tarik" : ""}>{gambar ? <img src={gambar} alt="Bukti transfer pilihan kamu" /> : "Taruh gambar atau file mutasi di sini"}</div>
        {mentah && <details><summary>Teks mentah dari OCR</summary><pre>{mentah}</pre></details>}
      </div>
    </section>
  );
}
