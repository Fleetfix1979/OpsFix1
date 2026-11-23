const HUB_ORIGIN = "https://thefixhq.co";
const SHARED_ORIGIN = "https://opsfix.thefixhq.co";
const LEGACY_ORIGINS = new Set(["https://opsfix.solutions", "https://opsfix.replit.app"]);

// Some Hub module records still launch a legacy OpsFix URL. That makes its
// session cookie third-party in the Hub, unlike the shared FixHQ app host.
// Switch origins before Clerk starts and before consuming the one-time token.
export function getHubPaneLaunchTarget({
  framed, href, referrer, handoffPath,
}: { framed: boolean; href: string; referrer: string; handoffPath: string }): string | null {
  if (!framed || !referrer) return null;
  const from = new URL(href);
  if (!LEGACY_ORIGINS.has(from.origin) ||
      (from.pathname !== handoffPath && from.pathname !== `${handoffPath}/`) ||
      new URL(referrer).origin !== HUB_ORIGIN ||
      !new URLSearchParams(from.hash.slice(1)).has("t")) return null;

  // The credential stays in the fragment, on a fixed, trusted destination.
  return `${SHARED_ORIGIN}/hub-handoff${from.hash}`;
}
