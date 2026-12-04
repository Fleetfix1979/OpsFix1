import { useSyncExternalStore } from "react";

const launch = window.location.pathname === "/hub-handoff" || window.location.pathname === "/pane-gate";
const mode = new URLSearchParams(window.location.search).get("mode");
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
let sessionId: string | undefined;
const currentSession = () => sessionId;
const session = {
  id: "fixture-session",
  async getToken() {
    document.documentElement.dataset.cookieRefresh = "true";
    return "unused-fixture-token";
  },
};
const hubClerk = {
  get session() { return sessionId ? session : null; },
  client: {
    signIn: {
      async create({ strategy, ticket }: { strategy: string; ticket: string }) {
        if (mode === "pane-session") throw new Error("The pane session must sign in without the Clerk ticket");
        if (strategy !== "ticket" || ticket !== "fixture-ticket") throw new Error("Unexpected sign-in request");
        return { status: "complete", createdSessionId: session.id };
      },
    },
  },
  async setActive({ session: target, navigate }: { session: string; navigate?: unknown }) {
    if (target !== session.id || navigate) throw new Error("Unexpected Clerk activation options");
    if (mode === "activation-stalls") await new Promise(() => {});
    sessionId = target;
    for (const listener of listeners) listener();
  },
};

export function useAuth() {
  const sessionId = useSyncExternalStore(subscribe, currentSession);
  return {
    userId: "mock-browser-user",
    isLoaded: !launch || mode !== "clerk-stalls",
    isSignedIn: !launch || !!sessionId,
    sessionId,
    getToken: async () => null,
  };
}
export function useClerk() {
  return launch ? hubClerk : { signOut: async () => {} };
}