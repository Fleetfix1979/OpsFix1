import type { ReactNode } from "react";
import { useAppAuthStatus } from "@/lib/appAuth";

/**
 * Pane-aware replacement for Clerk's <Show>: renders the signed-in branch
 * when Clerk reports a session OR the pane session authenticates /me, and
 * renders neither branch while the status is still resolving (no
 * signed-out flash for pane users).
 */
export function AuthShow({
  when,
  children,
}: {
  when: "signed-in" | "signed-out";
  children: ReactNode;
}) {
  const { isLoaded, isSignedIn } = useAppAuthStatus();
  if (!isLoaded) return null;
  if (when === "signed-in") return isSignedIn ? <>{children}</> : null;
  return isSignedIn ? null : <>{children}</>;
}
