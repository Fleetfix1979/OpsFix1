import { useAuth } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { getGetMeQueryOptions } from "@workspace/api-client-react";

export type AppAuthStatus = {
  isLoaded: boolean;
  isSignedIn: boolean;
  // Clerk user id when Clerk carries the session; a stable local stand-in
  // when only the pane session does. Suitable for query keys, not for
  // calling Clerk.
  userId: string | null;
};

/**
 * The app's real sign-in status. Clerk is authoritative on its own path,
 * but inside the Hub pane Clerk may never have a session while the
 * server-issued pane session authenticates every API call — so a
 * successful /me is also "signed in" (Hub Pane Checks #2/#3). While the
 * pane check is still in flight the status is not loaded, so gates render
 * neither surface instead of flashing the signed-out one.
 */
export function useAppAuthStatus(): AppAuthStatus {
  const clerk = useAuth();
  const paneCheck = useQuery({
    ...getGetMeQueryOptions(),
    enabled: clerk.isLoaded && !clerk.isSignedIn,
  });

  if (clerk.isSignedIn) {
    return { isLoaded: clerk.isLoaded, isSignedIn: true, userId: clerk.userId ?? null };
  }
  if (!clerk.isLoaded || paneCheck.isPending) {
    return { isLoaded: false, isSignedIn: false, userId: null };
  }
  // The API client resolves non-JSON 200s as text; only a real /me payload
  // counts as a pane session.
  if (typeof paneCheck.data?.user?.id === "number") {
    return {
      isLoaded: true,
      isSignedIn: true,
      userId: `local:${paneCheck.data.user.id}`,
    };
  }
  return { isLoaded: true, isSignedIn: false, userId: null };
}

/**
 * Ends the Hub pane session server-side (best effort — the caller still
 * signs out of Clerk and navigates regardless of the outcome).
 */
export async function revokePaneSession(): Promise<void> {
  try {
    await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/hub-handoff/revoke`, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    // The session also dies on its own expiry; sign-out must not block.
  }
}
