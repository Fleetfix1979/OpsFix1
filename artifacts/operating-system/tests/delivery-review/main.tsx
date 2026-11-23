import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { getGetMeQueryKey } from "@workspace/api-client-react";
import { Route, Switch } from "wouter";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import PlatformEmails from "@/pages/platform-emails";
import EmailOnboardingTemplateEditor from "@/components/EmailOnboardingTemplateEditor";
import { RevisionBaselineFixture } from "./revision-baseline";
import HubHandoff from "@/pages/hub-handoff";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});

function FixtureWorkspace() {
  const client = useQueryClient();
  return <h1>{client.getQueryData<{ organization: { name: string } }>(getGetMeQueryKey())?.organization.name ??
    "Session not confirmed by OpsFix"}</h1>;
}

function HubLaunchFixture() {
  return (
    <Switch>
      <Route path="/hub-handoff"><HubHandoff shared /></Route>
      <Route path="/" component={FixtureWorkspace} />
    </Switch>
  );
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <TooltipProvider delayDuration={0}>
      {location.pathname === "/apps/opsfix" ? (
        <iframe title="OpsFix app" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
          src={`http://127.0.0.1:4179/hub-handoff${location.search}#t=fixture-launch`} />
      ) : location.pathname === "/hub-handoff" ? <HubLaunchFixture /> :
        location.pathname === "/revisions" ? <EmailOnboardingTemplateEditor isOwner /> :
        location.pathname === "/revision-baseline" ? <RevisionBaselineFixture /> : <PlatformEmails />}
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>,
);