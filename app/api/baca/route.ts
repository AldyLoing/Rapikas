import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { dariAi, HasilAi, perintah } from "@/lib/ai";
import { MODE_COBA } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const aktif = () => !MODE_COBA && !!process.env.ANTHROPIC_API_KEY;
const galat = (pesan: string, status: number) => Response.json({ galat: pesan }, { status });

/** Hanya akun yang sudah masuk yang boleh memakai kunci AI. */
async function sudahMasuk() {
  const { data } = await (await createClient()).auth.getClaims();
  return !!data?.claims;
}

export async function GET() {
  return Response.json({ aktif: aktif() && (await sudahMasuk()) });
}

export async function POST(request: Request) {
  if (!aktif()) return galat("Pembaca AI belum diaktifkan.", 503);
  if (!(await sudahMasuk())) return galat("Kamu perlu masuk lagi.", 401);
  if (request.headers.get("content-type") !== "image/jpeg" || Number(request.headers.get("content-length")) > 3_000_000) return galat("Gambarnya tidak didukung.", 400);
  const isi = Buffer.from(await request.arrayBuffer());
  if (isi.length > 3_000_000 || isi[0] !== 0xff || isi[1] !== 0xd8) return galat("Gambarnya tidak didukung.", 400);

  const tanggal = new URL(request.url).searchParams.get("hari") ?? "", hariIni = /^\d{4}-\d\d-\d\d$/.test(tanggal) ? tanggal : new Date().toISOString().slice(0, 10);
  try {
    const res = await new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, authToken: null, timeout: 50_000, maxRetries: 0 }).messages.parse({
      model: process.env.AI_MODEL || "claude-haiku-5-5",
      max_tokens: 8000,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: isi.toString("base64") } }, { type: "text", text: perintah(hariIni) }] }],
      output_config: { format: zodOutputFormat(HasilAi) },
    });
    if (res.stop_reason !== "end_turn" || !res.parsed_output) return galat("AI belum bisa membaca gambar ini. Coba foto ulang.", 422);
    if (res.parsed_output.jenis_dokumen === "bukan_dokumen_keuangan") return galat("Ini sepertinya bukan struk, nota, atau bukti transfer.", 422);
    return Response.json(dariAi(res.parsed_output, hariIni));
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("Pembaca AI gagal:", status, e instanceof Error ? e.name : "");
    if (status === 401 || status === 403) return galat("Kunci AI di server tidak berlaku. Cek ANTHROPIC_API_KEY.", 502);
    if (status === 429 || status === 529) return galat("Layanan AI sedang penuh. Coba lagi sebentar lagi.", 503);
    return galat("Pembaca AI gagal. Cek saldo dan kunci API, lalu coba lagi.", 502);
  }
}
