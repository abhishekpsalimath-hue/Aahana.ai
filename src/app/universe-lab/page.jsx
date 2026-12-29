import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import UniverseLabExperience from "./universe-lab-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UniverseLabPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <UniverseLabExperience />;
}
