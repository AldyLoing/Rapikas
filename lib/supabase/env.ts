export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** Tanpa kredensial Supabase, aplikasi berjalan dalam mode coba: data hanya di browser ini. */
export const MODE_COBA = !SUPABASE_URL || !SUPABASE_KEY;
