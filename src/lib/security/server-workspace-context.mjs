import { validateWorkspaceMembership } from "./workspace-membership-contract.mjs";
import { authorizeWorkspaceAction } from "./workspace-access-policy.mjs";

const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u;

/**
 * Resolve a workspace context only from a verified Supabase user and a
 * server-side membership resolver. The requested tenant is merely a selector:
 * it is never treated as proof of membership.
 *
 * resolveMembership must query membership data server-side using BOTH the
 * verified user ID and requested tenant ID. Do not implement it using
 * client-supplied role, tenant, or membership claims.
 */
export async function resolveServerWorkspaceContext({
  supabase,
  requestedTenantId,
  permission,
  mfaVerified = false,
  humanApproval = false,
  resolveMembership,
} = {}) {
  if (!supabase?.auth || typeof supabase.auth.getUser !== "function" ||
      typeof resolveMembership !== "function" ||
      typeof requestedTenantId !== "string" || !SAFE_ID.test(requestedTenantId) ||
      typeof permission !== "string") {
    return { ok: false, status: 400, error: "Workspace request is invalid.", context: null };
  }

  let auth;
  try {
    auth = await supabase.auth.getUser();
  } catch {
    return { ok: false, status: 401, error: "Authentication is required.", context: null };
  }
  const user = auth?.data?.user;
  if (auth?.error || typeof user?.id !== "string" || !SAFE_ID.test(user.id)) {
    return { ok: false, status: 401, error: "Authentication is required.", context: null };
  }

  let membership;
  try {
    membership = await resolveMembership({ userId: user.id, tenantId: requestedTenantId });
  } catch {
    return { ok: false, status: 403, error: "An active workspace membership could not be verified.", context: null };
  }
  const validated = validateWorkspaceMembership({
    authenticatedUserId: user.id,
    membership,
  });
  if (!validated.valid || validated.membership.tenantId !== requestedTenantId) {
    return { ok: false, status: 403, error: "An active workspace membership could not be verified.", context: null };
  }

  const decision = authorizeWorkspaceAction({
    actorTenantId: validated.membership.tenantId,
    resourceTenantId: requestedTenantId,
    role: validated.membership.role,
    permission,
    mfaVerified,
    humanApproval,
  });
  if (!decision.allowed) {
    return { ok: false, status: 403, error: decision.reason, context: null };
  }

  return {
    ok: true,
    status: 200,
    context: Object.freeze({
      userId: user.id,
      tenantId: validated.membership.tenantId,
      membershipId: validated.membership.membershipId,
      role: validated.membership.role,
      permission,
    }),
  };
}
