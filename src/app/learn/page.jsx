import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LearningStudio from "./learning-studio";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function LearnPage() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  return <LearningStudio userEmail={typeof claims.email === "string" ? claims.email : ""} />;
}
