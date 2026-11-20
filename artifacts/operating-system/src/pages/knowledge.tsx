import React, { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListKnowledge,
  useSearchKnowledge,
  useCreateKnowledge,
  useGetMe,
  getListKnowledgeQueryKey,
  type KnowledgeArticleSummary,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Library, FileText, Search, KeyRound, Plus } from "lucide-react";
import { getGroup, ROLE_GROUPS } from "@/lib/roleGroups";

export const TOOLS_CATEGORY = "Shop Tools & Logins";

function ArticleCard({ article }: { article: KnowledgeArticleSummary }) {
  const group = article.groupKey ? getGroup(article.groupKey) : undefined;
  const isTool = article.category === TOOLS_CATEGORY;
  const Icon = isTool ? KeyRound : FileText;
  return (
    <Link href={`/knowledge/${article.id}`}>
      <Card className="h-full hover:border-primary/50 transition-colors cursor-pointer">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Icon
                className={`h-4 w-4 shrink-0 ${isTool ? "text-primary" : "text-muted-foreground"}`}
              />
              <span className="font-serif font-bold truncate">
                {article.title}
              </span>
            </div>
            {group ? (
              <Badge
                className="text-[10px] text-white border-transparent shrink-0"
                style={{ backgroundColor: group.color }}
              >
                {group.label}
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[10px] shrink-0">
                Company-wide
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground line-clamp-3">
            {article.summary}
          </p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline" className="text-[10px]">
              {article.category}
            </Badge>
            <span>{article.source}</span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function AddToolDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [groupKey, setGroupKey] = useState<string>("company");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const create = useCreateKnowledge({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListKnowledgeQueryKey() });
        setOpen(false);
        setTitle("");
        setGroupKey("company");
        setSummary("");
        setBody("");
        setError(null);
      },
      onError: () => {
        setError("Could not save the tool. Please try again.");
      },
    },
  });

  const canSubmit =
    title.trim() && summary.trim() && body.trim() && !create.isPending;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-1" /> Add tool
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a shop tool or login</DialogTitle>
          <DialogDescription>
            Creates a knowledge article under &ldquo;{TOOLS_CATEGORY}&rdquo;.
            Pick who it&apos;s for — keep management-only details (like account
            numbers) in a separate article scoped to Managers.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tool-title">Title</Label>
            <Input
              id="tool-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Identifix Login & Training (Technicians)"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Who can see it</Label>
            <Select value={groupKey} onValueChange={setGroupKey}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="company">Company-wide</SelectItem>
                {ROLE_GROUPS.map((g) => (
                  <SelectItem key={g.key} value={g.key}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tool-summary">Summary</Label>
            <Input
              id="tool-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="One or two sentences about what this tool is for"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tool-body">Access details</Label>
            <Textarea
              id="tool-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              placeholder={`## Access\n- Website: ...\n- Username: ...\n- Password: ...\n\n## Support\n- ...`}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button
            disabled={!canSubmit}
            onClick={() =>
              create.mutate({
                data: {
                  title: title.trim(),
                  category: TOOLS_CATEGORY,
                  groupKey: groupKey === "company" ? null : groupKey,
                  summary: summary.trim(),
                  body,
                },
              })
            }
          >
            {create.isPending ? "Saving..." : "Save tool"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Knowledge() {
  const { data: articles, isLoading } = useListKnowledge();
  const { data: me } = useGetMe();
  const [query, setQuery] = useState("");
  const [settledQuery, setSettledQuery] = useState("");
  const [view, setView] = useState<"all" | "tools">("all");
  const q = query.trim();
  const category = view === "tools" ? TOOLS_CATEGORY : undefined;
  useEffect(() => {
    const timeout = window.setTimeout(() => setSettledQuery(q), 250);
    return () => window.clearTimeout(timeout);
  }, [q]);
  const search = useSearchKnowledge({ q: settledQuery, category }, {
    query: {
      enabled: Boolean(q) && q === settledQuery,
      // List invalidation on article create/edit/delete also refreshes search.
      queryKey: [...getListKnowledgeQueryKey(), "search", settledQuery, category],
    },
  });
  const filtered = q ? search.data?.articles ?? []
    : (articles ?? []).filter(article => !category || article.category === category);
  const searching = Boolean(q) && (q !== settledQuery || search.isLoading);

  const toolCount = useMemo(
    () => (articles ?? []).filter((a) => a.category === TOOLS_CATEGORY).length,
    [articles],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold tracking-tight flex items-center gap-2">
          <Library className="h-7 w-7 text-primary" /> Knowledge Base
        </h1>
        <p className="text-muted-foreground mt-2">
          Every O&apos;Bryan standard, playbook, and operational guideline in one
          searchable place. Looking for a specific answer? Use{" "}
          <span className="font-medium">Ask the Playbook</span> (&#8984;K).
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-md flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the knowledge base..."
            aria-label="Search the knowledge base"
            maxLength={1000}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border p-1">
          <Button
            variant={view === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("all")}
          >
            All documents
          </Button>
          <Button
            variant={view === "tools" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("tools")}
          >
            <KeyRound className="h-4 w-4 mr-1" />
            {TOOLS_CATEGORY}
            {toolCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-[10px]">
                {toolCount}
              </Badge>
            )}
          </Button>
        </div>
        {view === "tools" && me?.role === "owner" && <AddToolDialog />}
      </div>

      {view === "tools" && (
        <p className="text-sm text-muted-foreground -mt-2">
          Every shop software login in one place. Articles scoped to a role
          group keep management-only details (like account numbers) out of the
          technician versions.
        </p>
      )}

      {q && !searching && search.data?.correctedWords && (
        <p role="status" className="text-sm text-muted-foreground">
          Showing results for <strong>“{search.data.correctedWords}”</strong>.
        </p>
      )}

      {searching || (!q && isLoading) ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : q && search.isError ? (
        <p role="alert" className="text-sm text-destructive">Search is temporarily unavailable. Try again.</p>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {view === "tools" && !query.trim()
            ? "No shop tools have been added yet."
            : "No documents match your search."}
        </p>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}
