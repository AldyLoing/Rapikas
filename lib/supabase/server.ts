import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

export async function createClient() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (daftar) => {
        try {
          for (const { name, value, options } of daftar) jar.set(name, value, options);
        } catch {
          // Server Component tidak bisa menulis cookie; proxy.ts yang memperbarui sesi.
        }
      },
    },
  });
}
