import { redirect } from "next/navigation";
import FormLogin from "@/components/FormLogin";
import { MODE_COBA } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ searchParams }: { searchParams: Promise<{ galat?: string }> }) {
  if (MODE_COBA) redirect("/");
  const { data } = await (await createClient()).auth.getClaims();
  if (data?.claims) redirect("/");
  return <FormLogin tautanGagal={(await searchParams).galat === "tautan"} />;
}
