import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MODE_COBA, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

/** Memperbarui sesi dan mengarahkan pengunjung yang belum masuk ke /login. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (MODE_COBA) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (daftar, headers) => {
        for (const { name, value } of daftar) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of daftar) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });
  // Jangan menaruh kode di antara pembuatan client dan getClaims().
  const { data } = await supabase.auth.getClaims();

  const { pathname } = request.nextUrl;
  if (!data?.claims && pathname !== "/login" && !pathname.startsWith("/auth/")) {
    const alih = NextResponse.redirect(new URL("/login", request.url));
    for (const c of response.cookies.getAll()) alih.cookies.set(c);
    return alih;
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|ocr/|api/|icon.svg|favicon.ico).*)"] };
