import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LinguaWorkspace from "./lingua-workspace";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LinguaPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  return <LinguaWorkspace userEmail={user.email ?? ""} />;
}
