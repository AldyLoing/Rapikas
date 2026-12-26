"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Dompet from "./Dompet";

const PESAN: Record<string, string> = {
  invalid_credentials: "Email atau kata sandinya salah.",
  email_not_confirmed: "Email kamu belum dikonfirmasi. Cek kotak masuk dulu, ya.",
  user_already_exists: "Email ini sudah terdaftar. Langsung masuk aja.",
  weak_password: "Kata sandinya terlalu lemah. Coba yang lebih panjang.",
  signup_disabled: "Pendaftaran sedang ditutup.",
  over_email_send_rate_limit: "Terlalu banyak email terkirim. Coba lagi nanti.",
};

export default function FormLogin({ tautanGagal }: { tautanGagal: boolean }) {
  const [daftar, setDaftar] = useState(false);
  const [pesan, setPesan] = useState(tautanGagal ? "Tautannya tidak berlaku lagi. Coba masuk atau daftar ulang." : "");
  const [sibuk, setSibuk] = useState(false);

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const isi = new FormData(e.currentTarget), email = String(isi.get("email")).trim(), password = String(isi.get("sandi"));
    setSibuk(true); setPesan("");
    try {
      const { auth } = createClient();
      const { data, error } = daftar
        ? await auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } })
        : await auth.signInWithPassword({ email, password });
      if (error) setPesan(PESAN[error.code ?? ""] ?? "Belum berhasil. Coba lagi sebentar lagi.");
      else if (data.session) return location.assign("/");
      else setPesan("Cek email kamu, lalu klik tautan konfirmasinya di browser ini.");
    } catch { setPesan("Tidak bisa tersambung. Cek internet kamu."); }
    setSibuk(false);
  }

  return (
    <main className="masuk">
      <h1>Rapikas</h1>
      <div className="sisa"><div className="ajak">Catat duitnya, biar nggak boncos.</div><Dompet boncos={false} /></div>
      <form className="panel" onSubmit={kirim}>
        <h2>{daftar ? "Bikin akun" : "Masuk"}</h2>
        {pesan && <p role="alert" className="tebal">{pesan}</p>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Kata sandi<input name="sandi" type="password" autoComplete={daftar ? "new-password" : "current-password"} minLength={daftar ? 8 : undefined} required /></label>
        <button className="utama" disabled={sibuk}>{sibuk ? "Sebentar…" : daftar ? "Daftar" : "Masuk"}</button>
        <button type="button" onClick={() => { setDaftar(!daftar); setPesan(""); }}>{daftar ? "Sudah punya akun" : "Belum punya akun"}</button>
      </form>
    </main>
  );
}
