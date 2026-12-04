import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSelfBuildConfig, isSelfBuildOwner } from "@/lib/build/self-build-policy.mjs";
import AahanaSelfBuildPanel from "./self-build-panel";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ExperienceLabPage() {
  await connection();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || !claims?.sub) redirect("/login");

  const email = typeof claims.email === "string" ? claims.email : "";
  if (!isSelfBuildOwner(email, getSelfBuildConfig())) redirect("/");

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "clamp(24px, 5vw, 64px) 20px",
        background: "#0c0913",
        color: "#f4efff",
      }}
    >
      <div style={{ width: "100%", maxWidth: 1040, margin: "0 auto" }}>
        <a
          href="/"
          style={{
            color: "#c9b4ec",
            textDecoration: "none",
            fontSize: 13,
          }}
        >
          ← Back to Aahana
        </a>
        <header style={{ marginTop: 30, marginBottom: 24 }}>
          <p
            style={{
              margin: 0,
              color: "#bba5df",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: ".2em",
            }}
          >
            PRIVATE · OWNER ACCESS
          </p>
          <h1
            style={{
              margin: "10px 0 8px",
              fontSize: "clamp(30px, 5vw, 46px)",
              lineHeight: 1.08,
              letterSpacing: "-.045em",
              fontWeight: 650,
            }}
          >
            Aahana Experience Lab
          </h1>
          <p
            style={{
              maxWidth: 650,
              margin: 0,
              color: "#b9adc9",
              fontSize: 15,
              lineHeight: 1.65,
            }}
          >
            Give Aahana a focused engineering task. Review the plan, approve its scope,
            inspect every proposed change, and require isolated validation before a draft
            pull request can be created.
          </p>
        </header>
        <AahanaSelfBuildPanel />
      </div>
    </main>
  );
}
