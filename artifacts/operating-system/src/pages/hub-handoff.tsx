import { useEffect, useRef, useState } from "react";
import { useAuth, useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect } from "wouter";
import { getGetMeQueryKey, getMe, redeemHubHandoff } from "@workspace/api-client-react";
import { Spinner } from "@/components/ui/spinner";

const HUB_DASHBOARD = "https://thefixhq.co/dashboard";
const HANDOFF_TIMEOUT_MS = 40_000;

function readFragment() {
  const fragments = new URLSearchParams(window.location.hash.slice(1));
  const tokens = fragments.getAll("t");
  return {
    supplied: tokens.length > 0,
    token: tokens.length === 1 && tokens[0]!.trim() && tokens[0]!.length <= 4096
      ? tokens[0]! : null,
  };
}

export default function HubHandoff({ shared = false }: { shared?: boolean }) {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const clerk = useClerk();
  const queryClient = useQueryClient();
  const [fragment] = useState(readFragment);
  const [deadline] = useState(() => AbortSignal.timeout(HANDOFF_TIMEOUT_MS));
  const framed = window.self !== window.top;
  const started = useRef(false);
  const checkingSession = useRef(false);
  const [failure, setFailure] = useState<"expired" | "membership" | "session">();
  const [activated, setActivated] = useState<string | undefined>();
  const [verifiedSession, setVerifiedSession] = useState<string | undefined>();
  const [paneVerified, setPaneVerified] = useState(false);

  useEffect(() => {
    const onTimeout = () => setFailure(previous => previous ?? "session");
    if (deadline.aborted) onTimeout();
    deadline.addEventListener("abort", onTimeout);
    return () => deadline.removeEventListener("abort", onTimeout);
  }, [deadline]);

  useEffect(() => {
    if (fragment.supplied && window.location.hash) {
      // Do not leave a single-use credential in history or put it in a URL
      // sent to either server. This does not navigate the pane.
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, "", pathname + search);
    }
    if (!isLoaded || !fragment.token || started.current || deadline.aborted) return;
    started.current = true;
    void (async () => {
      let redeemed = false;
      try {
        const { ticket } = await redeemHubHandoff({ token: fragment.token! }, {
          credentials: "same-origin",
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.any([deadline, AbortSignal.timeout(25_000)]),
        });
        redeemed = true;
        deadline.throwIfAborted();
        if (framed) {
          // The redeem just set the server-side pane session cookie. If it
          // authenticates /me, that session — not Clerk's ticket — is the
          // way in: Clerk's own session cannot stick in a cross-site pane.
          try {
            const me = await getMe({
              cache: "no-store",
              credentials: "same-origin",
              redirect: "manual",
              signal: AbortSignal.any([deadline, AbortSignal.timeout(25_000)]),
            });
            deadline.throwIfAborted();
            // The API client resolves non-JSON 200s as text; only a real
            // /me payload proves the pane session authenticated.
            if (typeof me?.user?.id !== "number") throw new Error("Pane session did not verify");
            queryClient.setQueryData(getGetMeQueryKey(), me);
            setPaneVerified(true);
            return;
          } catch {
            deadline.throwIfAborted();
            // No pane session took — fall through to the Clerk ticket flow.
          }
        }
        if (ticket === null) {
          if (!clerk.session?.id) throw new Error("Session unavailable");
          setActivated(clerk.session.id);
          return;
        }
        const attempt = await clerk.client?.signIn.create({ strategy: "ticket", ticket });
        if (attempt?.status !== "complete" || !attempt.createdSessionId) throw new Error("Sign-in incomplete");
        deadline.throwIfAborted();
        // No redirect destination: Clerk can publish the active session without
        // entering its navigation transition. Only Wouter changes the pane URL.
        await clerk.setActive({ session: attempt.createdSessionId });
        deadline.throwIfAborted();
        if (clerk.session?.id !== attempt.createdSessionId) throw new Error("Session unavailable");
        setActivated(attempt.createdSessionId);
      } catch (error) {
        // Do not report credential-bearing Clerk or network errors.
        const message = (error as { data?: { error?: string } } | null)?.data?.error;
        if (!deadline.aborted) {
          setFailure(shared && message === "No current OpsFix membership matches your verified email."
            ? "membership" : redeemed ? "session" : "expired");
        }
      }
    })();
  }, [clerk, deadline, fragment, isLoaded, shared]);

  useEffect(() => {
    if (!framed || !isSignedIn || !activated || activated !== sessionId ||
        deadline.aborted || checkingSession.current) return;
    checkingSession.current = true;
    void (async () => {
      const readMe = () => getMe({
        cache: "no-store",
        credentials: "same-origin",
        redirect: "manual",
        signal: deadline,
      });
      try {
        let me;
        try {
          me = await readMe();
        } catch (error) {
          const { status, data } = (error ?? {}) as { status?: number; data?: { error?: string } };
          deadline.throwIfAborted();
          if (status === 403 && data?.error === "You are not a member of that organization") {
            // Same recovery as the standalone shell, without reloading the pane.
            window.localStorage.removeItem("activeOrganizationId");
            queryClient.clear();
          } else {
            if ((status !== 401 && status !== 0) || clerk.session?.id !== activated) throw error;
            // Clerk can publish a session before its cookie is visible to the
            // framed app's API. Let Clerk refresh its cookie once; never send
            // the JWT ourselves or repeat the single-use handoff exchange.
            await clerk.session.getToken({ skipCache: true });
          }
          deadline.throwIfAborted();
          me = await readMe();
        }
        deadline.throwIfAborted();
        if (clerk.session?.id !== activated) throw new Error("Session changed");
        queryClient.setQueryData(getGetMeQueryKey(), me);
        setVerifiedSession(activated);
      } catch {
        if (!deadline.aborted) setFailure("session");
      }
    })();
  }, [activated, clerk, deadline, framed, isSignedIn, queryClient, sessionId]);

  const clerkReady = isLoaded && isSignedIn &&
    (!fragment.supplied || (activated && activated === sessionId && (!framed || verifiedSession === activated)));
  if (!failure && (paneVerified || clerkReady)) {
    return <Redirect to="/" replace />;
  }

  const unavailable = failure || (fragment.supplied ? !fragment.token : isLoaded);
  return (
    <main className="flex min-h-[calc(100dvh-2.75rem)] items-center justify-center bg-background px-4 text-center">
      {unavailable ? (
        <div role="alert" data-testid="alert-hub-handoff">
          <p className="text-lg font-semibold">
            {failure === "membership" ? "No current OpsFix membership matches your verified email."
              : failure === "session" ? "OpsFix couldn’t finish signing in. Retry sign-in from FixHQ OS."
              : "That sign-in link expired. Go back to FixHQ OS and tap the app again."}
          </p>
          <a href={HUB_DASHBOARD} target="_top" data-testid="link-return-to-fixhq"
            className="mt-3 inline-block text-sm font-medium text-primary underline">
            Return to FixHQ OS
          </a>
        </div>
      ) : (
        <div role="status" className="flex items-center gap-2 text-sm">
          <Spinner className="size-5 text-primary" />
          Opening OpsFix…
        </div>
      )}
    </main>
  );
}
