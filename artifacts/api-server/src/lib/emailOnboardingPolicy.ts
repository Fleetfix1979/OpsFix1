export const OPSFIX_DOMAIN = "obryanautorepair.com";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function domainOf(email: string): string | null {
  const at = email.lastIndexOf("@");
  return at < 0 ? null : email.slice(at + 1).toLowerCase();
}

export function isEligibleEmailOnboarding(
  organization: { domain: string | null },
  email: string,
): boolean {
  return (
    organization.domain?.trim().toLowerCase() === OPSFIX_DOMAIN &&
    domainOf(normalizeEmail(email)) === OPSFIX_DOMAIN
  );
}