import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  LayoutGrid,
  Search,
  Truck,
  ExternalLink,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { appDirectory, type AppListing } from "@/data/apps";

function matchesQuery(app: AppListing, q: string): boolean {
  if (!q) return true;
  const haystack = [
    app.name,
    app.tagline,
    app.description,
    app.login ?? "",
    ...app.roles.map((r) => `${r.name} ${r.description}`),
    ...app.keywords,
  ]
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

function AppCard({ app }: { app: AppListing }) {
  const Icon = app.icon ?? Truck;
  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="bg-muted/30 border-b">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif font-bold text-xl tracking-tight truncate">
              {app.name}
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {app.tagline}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 pt-6 flex-1">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {app.description}
        </p>

        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Access &amp; roles
          </div>
          <div className="space-y-1.5">
            {app.roles.map((role) => (
              <div key={role.name} className="flex gap-2 text-sm">
                <span className="font-medium shrink-0">{role.name}</span>
                <span className="text-muted-foreground">
                  — {role.description}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            {app.login ? `Sign-in via ${app.login}` : "No sign-in required"}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            Keywords
          </div>
          <div className="flex flex-wrap gap-1.5">
            {app.keywords.map((kw) => (
              <Badge key={kw} variant="secondary" className="font-normal">
                {kw}
              </Badge>
            ))}
          </div>
        </div>

        <div className="mt-auto pt-2">
          <Button asChild className="w-full sm:w-auto">
            <a href={app.url} target="_blank" rel="noopener noreferrer">
              Open app
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Apps() {
  const [query, setQuery] = React.useState("");

  const filtered = appDirectory.filter((app) => matchesQuery(app, query));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif font-bold text-3xl tracking-tight flex items-center gap-3">
          <LayoutGrid className="h-7 w-7 text-primary" />
          Apps
        </h1>
        <p className="text-muted-foreground mt-1">
          Connected tools and apps for your team.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search apps by name or keyword..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-sm text-muted-foreground border rounded-lg p-8 text-center">
          No apps match "{query}".
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}
    </div>
  );
}
