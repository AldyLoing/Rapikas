import { createClient } from "./supabase/client";
import { MODE_COBA } from "./supabase/env";
import type { Transaksi } from "./transaksi";

const KUNCI = "rapikas-coba", HALAMAN = 1000; // Supabase mengirim paling banyak 1.000 baris per permintaan
const lokal = (): Transaksi[] => JSON.parse(localStorage.getItem(KUNCI) ?? "[]");
const tulisLokal = (d: Transaksi[]) => localStorage.setItem(KUNCI, JSON.stringify(d));

export async function muat(): Promise<Transaksi[]> {
  if (MODE_COBA) return lokal();
  const db = createClient(), semua: Transaksi[] = [];
  for (let dari = 0; ; dari += HALAMAN) {
    const { data, error } = await db.from("transaksi").select("*").order("tanggal", { ascending: false }).order("id").range(dari, dari + HALAMAN - 1);
    if (error) throw error;
    semua.push(...data.map(({ user_id: _, ...t }) => t as Transaksi));
    if (data.length < HALAMAN) return semua;
  }
}
export async function simpan(t: Transaksi) {
  if (MODE_COBA) return tulisLokal([...lokal().filter((x) => x.id !== t.id), t]);
  const { error } = await createClient().from("transaksi").upsert(t);
  if (error) throw error;
}
export async function simpanBanyak(daftar: Transaksi[]) {
  if (MODE_COBA) return tulisLokal([...lokal(), ...daftar]);
  const { error } = await createClient().from("transaksi").upsert(daftar); // satu permintaan: masuk semua atau tidak sama sekali
  if (error) throw error;
}
export async function hapus(id: string) {
  if (MODE_COBA) return tulisLokal(lokal().filter((x) => x.id !== id));
  const { error } = await createClient().from("transaksi").delete().eq("id", id);
  if (error) throw error;
}
export async function keluarAkun() {
  await createClient().auth.signOut({ scope: "local" });
  location.assign("/login");
}
