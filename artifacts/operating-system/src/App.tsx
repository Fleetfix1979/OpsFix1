import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import {
  Switch,
  Route,
  Redirect,
  useLocation,
  Router as WouterRouter,
} from "wouter";
import {
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { watchSignInIdentifier } from "@/lib/signInIdentifier";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import Dashboard from "@/pages/dashboard";
import FlowHome from "@/flow/FlowHome";
import FlowPositionPage from "@/flow/FlowPositionPage";
import HubHandoff from "@/pages/hub-handoff";
import NotFound from "@/pages/not-found";
import Memos from "@/pages/memos";
import Playbooks from "@/pages/playbooks";
import Roles from "@/pages/roles";
import Compass from "@/pages/compass";
import Meetings from "@/pages/meetings";
import Projects from "@/pages/projects";
import ProjectDetail from "@/pages/project-detail";
import Team from "@/pages/team";
import Knowledge from "@/pages/knowledge";
import KnowledgeDetail from "@/pages/knowledge-detail";
import Accountability from "@/pages/accountability";
import Members from "@/pages/members";
import Apps from "@/pages/apps";
import Usage from "@/pages/usage";
import AskEmbed from "@/pages/ask-embed";
import Landing from "@/pages/landing";
import Onboarding from "@/pages/onboarding";
import Billing from "@/pages/billing";
import Feedback from "@/pages/feedback";
import NativeFeedback from "@/components/NativeFeedback";
import GettingStarted from "@/pages/getting-started";
import EmailPreferences from "@/pages/email-preferences";
import PublicEmailPreferences from "@/pages/public-email-preferences";
import PlatformEmails from "@/pages/platform-emails";
import { useGetMe, type Me } from "@workspace/api-client-react";
import { Spinner } from "@/components/ui/spinner";
import { isOrgGated } from "@/lib/access";
import { resolveBrowserClerkConfig } from "@/lib/browserClerkConfig";
import { AuthShow } from "@/components/auth-show";
import { revokePaneSession } from "@/lib/appAuth";

const browserClerk = resolveBrowserClerkConfig(window.location.hostname, {
  VITE_CLERK_SHARED_APP_HOST: import.meta.env.VITE_CLERK_SHARED_APP_HOST,
  VITE_CLERK_SHARED_PUBLISHABLE_KEY: import.meta.env.VITE_CLERK_SHARED_PUBLISHABLE_KEY,
  VITE_CLERK_SHARED_FRONTEND_API: import.meta.env.VITE_CLERK_SHARED_FRONTEND_API,
});
// Preserve Replit's host-derived key and managed proxy only on the legacy lane.
const clerkPubKey = browserClerk.lane === "shared" ? browserClerk.publishableKey :
  browserClerk.lane === "unavailable" ? undefined : publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — copy verbatim. Empty in dev (Clerk hits dev FAPI directly), auto-set
// in prod. Do NOT gate on import.meta.env.PROD / NODE_ENV — the empty dev value
// is intentional, and any branching breaks the prod proxy.
const clerkProxyUrl = browserClerk.lane === "legacy" ? import.meta.env.VITE_CLERK_PROXY_URL : undefined;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const FIXHQ_HOME = "https://thefixhq.co";

function FixHQReturnBar() {
  return (
    <nav aria-label="FixHQ" className="sticky top-0 z-40 flex h-11 items-center border-b bg-background px-4">
      {/* Only an explicit click leaves the pane. All app routing stays in it. */}
      <a href={FIXHQ_HOME} target="_top" className="inline-flex h-full items-center text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2">
        ← FixHQ OS
      </a>
    </nav>
  );
}

// Clerk passes full paths to routerPush/routerReplace, but wouter's
// setLocation prepends the base — strip it to avoid doubling.
function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey && browserClerk.lane === "legacy") {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(243 75% 59%)",
    colorForeground: "hsl(222 47% 11%)",
    colorMutedForeground: "hsl(215.4 16.3% 46.9%)",
    colorDanger: "hsl(0 84.2% 60.2%)",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "hsl(222 47% 11%)",
    colorNeutral: "hsl(214 32% 91%)",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "font-serif font-bold text-2xl",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "font-medium",
    formFieldLabel: "font-medium",
    footerActionLink: "text-primary font-medium",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    formButtonPrimary:
      "bg-primary text-primary-foreground hover:opacity-90 normal-case font-medium",
    logoImage: "h-9",
  },
};

// Only allow same-origin internal paths as a post-sign-in target (avoids open
// redirects). Returns undefined for anything that isn't a clean "/path".
function safeRedirectTarget(): string | undefined {
  const raw = new URLSearchParams(window.location.search).get("redirect_url");
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return undefined;
  return `${basePath}${raw}`;
}

function SignInPage() {
  const redirectTarget = safeRedirectTarget();
  const signInRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    return signInRoot.current ? watchSignInIdentifier(signInRoot.current) : undefined;
  }, []);
  return (
    <div ref={signInRoot} className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
        forceRedirectUrl={redirectTarget}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </div>
  );
}

function AppShell() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={FlowHome} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/flow/:position">
          {(params) => <FlowPositionPage positionId={params.position} />}
        </Route>
        <Route path="/apps" component={Apps} />
        <Route path="/members" component={Members} />
        <Route path="/usage" component={Usage} />
        <Route path="/team/:group" component={Team} />
        <Route path="/knowledge" component={Knowledge} />
        <Route path="/knowledge/:id" component={KnowledgeDetail} />
        <Route path="/accountability" component={Accountability} />
        <Route path="/memos" component={Memos} />
        <Route path="/playbooks" component={Playbooks} />
        <Route path="/roles" component={Roles} />
        <Route path="/compass" component={Compass} />
        <Route path="/meetings" component={Meetings} />
        <Route path="/projects" component={Projects} />
        <Route path="/projects/:id" component={ProjectDetail} />
        <Route path="/feedback" component={Feedback} />
        <Route path="/platform/emails" component={PlatformEmails} />
        <Route path="/billing">
          <Billing />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function AccessRemoved() {
  const { signOut } = useClerk();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <h1 className="font-serif text-2xl font-bold">Access removed</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          An organization owner removed your access. Your identity and
          historical records are preserved, but this workspace is no longer
          available to you.
        </p>
        <button
          type="button"
          onClick={async () => { await revokePaneSession(); await signOut({ redirectUrl: basePath || "/" }); }}
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

function OrganizationSwitcher({
  me,
}: {
  me: Me;
}) {
  if (me.organizations.length < 2) return null;

  return (
    <div className="fixed bottom-20 right-4 z-30 max-w-[calc(100vw-2rem)] rounded-xl border bg-card p-2 shadow-lg">
      <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="shrink-0">Company</span>
        <select
          aria-label="Active company"
          className="h-9 max-w-[min(18rem,60vw)] rounded-md border bg-background px-3 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-ring"
          value={String(me.organization.id)}
          onChange={(event) => {
            window.localStorage.setItem(
              "activeOrganizationId",
              event.currentTarget.value,
            );
            queryClient.clear();
            window.location.reload();
          }}
        >
          {me.organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>
              {organization.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

// Decides whether a signed-in user sees the onboarding wizard or the full app.
function AppOrOnboarding() {
  const { data, error, isLoading } = useGetMe();
  const invalidOrganizationSelection =
    (error as { status?: number; data?: { error?: string } } | null)?.status ===
      403 &&
    (error as { data?: { error?: string } } | null)?.data?.error ===
      "You are not a member of that organization";

  useEffect(() => {
    if (!invalidOrganizationSelection) return;
    window.localStorage.removeItem("activeOrganizationId");
    queryClient.clear();
    window.location.reload();
  }, [invalidOrganizationSelection]);

  if (isLoading || invalidOrganizationSelection) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (browserClerk.lane === "shared" && error) {
    const message = (error as { data?: { error?: string } }).data?.error;
    return <SharedClerkNotice message={message === "No current OpsFix membership matches your verified email."
      ? message : "OpsFix could not verify your shared sign-in."} />;
  }

  // A revoked member keeps their Clerk identity/session but must not remain
  // inside the app shell after the next authenticated request.
  if ((error as { status?: number } | null)?.status === 403) {
    return <AccessRemoved />;
  }

  // Check access gating BEFORE onboarding: a trial-expired / unpaid org must
  // always reach the upgrade screen to restore access, even if it never
  // finished onboarding (otherwise it gets stuck — onboarding APIs are gated).
  let content = <AppShell />;
  if (data && isOrgGated(data.organization)) {
    content = <Billing gated />;
  } else if (data && data.organization.onboardingStatus !== "complete") {
    content = <Onboarding role={data.role} />;
  }

  return (
    <>
      {data && <OrganizationSwitcher me={data} />}
      {content}
    </>
  );
}

// Chrome-less full-screen Ask the Playbook view. Used by the browser extension,
// which opens it in a popup window. Relies on the user's existing OpsFix login
// (same-domain, so the Clerk session is shared); signed-out users are sent to
// sign-in and returned here afterward.
function AskEmbedRoute() {
  // Preserve any prefilled question (?q=...) through the sign-in redirect so a
  // signed-out user still gets their question auto-asked after logging in.
  const target = `/ask${window.location.search}`;
  const signInTo = `/sign-in?redirect_url=${encodeURIComponent(target)}`;
  return (
    <>
      <AuthShow when="signed-in">
        <AskEmbed />
      </AuthShow>
      <AuthShow when="signed-out">
        <Redirect to={signInTo} />
      </AuthShow>
    </>
  );
}

function HomeRoute() {
  return (
    <>
      <AuthShow when="signed-in">
        <AppOrOnboarding />
      </AuthShow>
      <AuthShow when="signed-out">
        <Landing />
      </AuthShow>
    </>
  );
}

function ProtectedRoutes() {
  return (
    <>
      <AuthShow when="signed-in">
        <AppOrOnboarding />
      </AuthShow>
      <AuthShow when="signed-out">
        <Redirect to="/" />
      </AuthShow>
    </>
  );
}

// Helps the webview stay up-to-date when the signed-in user changes by
// clearing the QueryClient cache.
function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function ClerkProviderWithRoutes({ publishableKey, clerkJSVersion }: { publishableKey: string; clerkJSVersion: string }) {
  const [, setLocation] = useLocation();
  // @clerk/react 6.10 exposes the script version to its loader via this internal prop.
  const clerkScriptOptions = { __internal_clerkJSVersion: clerkJSVersion };

  return (
    <ClerkProvider
      {...clerkScriptOptions}
      publishableKey={publishableKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back",
            subtitle: "Sign in to your workspace",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            subtitle: "Start your 10-day free trial",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <FixHQReturnBar />
          <Switch>
            <Route path="/hub-handoff">
              <HubHandoff shared={browserClerk.lane === "shared"} />
            </Route>
            <Route path="/" component={HomeRoute} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/ask" component={AskEmbedRoute} />
            <Route path="/getting-started" component={GettingStarted} />
            <Route path="/email-preferences" component={EmailPreferences} />
            <Route path="/email-updates/preferences" component={PublicEmailPreferences} />
            <Route component={ProtectedRoutes} />
          </Switch>
          <NativeFeedback />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  if (!clerkPubKey || browserClerk.lane === "unavailable") {
    return <SharedClerkNotice message="Shared sign-in is not configured." />;
  }
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes publishableKey={clerkPubKey} clerkJSVersion={browserClerk.clerkJSVersion} />
    </WouterRouter>
  );
}

function SharedClerkNotice({ message }: { message: string }) {
  return (
    <>
      <FixHQReturnBar />
      <main role="alert" className="p-6 text-center">{message}</main>
    </>
  );
}

export default App;
