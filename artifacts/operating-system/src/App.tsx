import React from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import Dashboard from "@/pages/dashboard";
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

const queryClient = new QueryClient();

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/" component={Dashboard} />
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
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
