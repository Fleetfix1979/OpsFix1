export interface AccessOrg {
  accessStatus: string;
  trialEndsAt: string | null;
}

/**
 * Whether an organization is currently blocked from the main app. Mirrors the
 * server-side gate in the API (`lib/billing.ts`). Free-domain orgs are never
 * gated; trialing orgs are gated only once their trial end date has passed.
 */
export function isOrgGated(org: AccessOrg): boolean {
  switch (org.accessStatus) {
    case "free_domain":
    case "active":
    case "past_due":
      return false;
    case "trialing": {
      if (!org.trialEndsAt) return false;
      const end = new Date(org.trialEndsAt).getTime();
      if (Number.isNaN(end)) return false;
      return end <= Date.now();
    }
    default:
      return true;
  }
}

export function trialDaysLeft(trialEndsAt: string | null): number | null {
  if (!trialEndsAt) return null;
  const end = new Date(trialEndsAt).getTime();
  if (Number.isNaN(end)) return null;
  const ms = end - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}
