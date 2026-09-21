import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import PlatformEmails from "@/pages/platform-emails";
import EmailOnboardingTemplateEditor from "@/components/EmailOnboardingTemplateEditor";
import { RevisionBaselineFixture } from "./revision-baseline";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
});

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <TooltipProvider delayDuration={0}>
      {location.pathname === "/revisions" ? <EmailOnboardingTemplateEditor isOwner /> :
        location.pathname === "/revision-baseline" ? <RevisionBaselineFixture /> : <PlatformEmails />}
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>,
);