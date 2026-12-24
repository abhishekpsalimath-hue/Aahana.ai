import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import WorkforceWorkspace from "./workforce-workspace";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function WorkforcePage() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");
  return <WorkforceWorkspace />;
}
