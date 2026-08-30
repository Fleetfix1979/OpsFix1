import React, { useState } from "react";
import { useRoute, Link, useLocation } from "wouter";
import ReactMarkdown from "react-markdown";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetKnowledge,
  getGetKnowledgeQueryKey,
  getListKnowledgeQueryKey,
  useUpdateKnowledge,
  useDeleteKnowledge,
  useGetMe,
  type KnowledgeArticle,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { ArrowLeft, FileText, Pencil, Trash2 } from "lucide-react";
import { getGroup, ROLE_GROUPS } from "@/lib/roleGroups";
import { VideoEmbed, isVideoUrl } from "@/components/VideoEmbed";

function EditArticleDialog({ article }: { article: KnowledgeArticle }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(article.title);
  const [category, setCategory] = useState(article.category);
  const [groupKey, setGroupKey] = useState<string>(article.groupKey ?? "company");
  const [summary, setSummary] = useState(article.summary);
  const [body, setBody] = useState(article.body);
  const [error, setError] = useState<string | null>(null);

  const update = useUpdateKnowledge({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getGetKnowledgeQueryKey(article.id),
        });
        queryClient.invalidateQueries({ queryKey: getListKnowledgeQueryKey() });
        setOpen(false);
        setError(null);
      },
      onError: () => {
        setError("Could not save your changes. Please try again.");
      },
    },
  });

  const canSubmit =
    title.trim() &&
    category.trim() &&
    summary.trim() &&
    body.trim() &&
    !update.isPending;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          // Re-seed the form from the latest article every time it opens.
          setTitle(article.title);
          setCategory(article.category);
          setGroupKey(article.groupKey ?? "company");
          setSummary(article.summary);
          setBody(article.body);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil className="h-4 w-4 mr-1" /> Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit article</DialogTitle>
          <DialogDescription>
            Changes are saved to the knowledge base and Ask the Playbook picks
            them up immediately — useful when a tool&apos;s password rotates.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-title">Title</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-category">Category</Label>
              <Input
                id="edit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-summary">Summary</Label>
            <Input
              id="edit-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-body">Content</Label>
            <Textarea
              id="edit-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={14}
              className="font-mono text-sm"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button
            disabled={!canSubmit}
            onClick={() =>
              update.mutate({
                id: article.id,
                data: {
                  title: title.trim(),
                  category: category.trim(),
                  groupKey: groupKey === "company" ? null : groupKey,
                  summary: summary.trim(),
                  body,
                },
              })
            }
          >
            {update.isPending ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteArticleDialog({ article }: { article: KnowledgeArticle }) {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = useDeleteKnowledge({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListKnowledgeQueryKey() });
        queryClient.removeQueries({
          queryKey: getGetKnowledgeQueryKey(article.id),
        });
        navigate("/knowledge");
      },
      onError: () => {
        setError("Could not delete the article. Please try again.");
      },
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="h-4 w-4 mr-1" /> Delete
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this article?</DialogTitle>
          <DialogDescription>
            &ldquo;{article.title}&rdquo; will be removed from the knowledge
            base and Ask the Playbook. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ id: article.id })}
          >
            {remove.isPending ? "Deleting..." : "Delete article"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function KnowledgeDetail() {
  const [, params] = useRoute("/knowledge/:id");
  const id = Number(params?.id);
  const { data: article, isLoading, isError } = useGetKnowledge(id, {
    query: {
      enabled: Number.isInteger(id),
      queryKey: getGetKnowledgeQueryKey(id),
    },
  });
  const { data: me } = useGetMe();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (isError || !article) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-serif font-bold">Document not found</h1>
        <Link href="/knowledge" className="text-primary hover:underline">
          Back to Knowledge Base
        </Link>
      </div>
    );
  }

  const group = article.groupKey ? getGroup(article.groupKey) : undefined;
  const isOwner = me?.role === "owner";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/knowledge"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Knowledge Base
        </Link>
        {isOwner && (
          <div className="flex items-center gap-2">
            <EditArticleDialog article={article} />
            <DeleteArticleDialog article={article} />
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px]">
            {article.category}
          </Badge>
          {group ? (
            <Badge
              className="text-[10px] text-white border-transparent"
              style={{ backgroundColor: group.color }}
            >
              {group.label}
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px]">
              Company-wide
            </Badge>
          )}
        </div>
        <h1 className="text-3xl font-serif font-bold tracking-tight">
          {article.title}
        </h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileText className="h-4 w-4" />
          {article.source}
        </div>
        <p className="text-muted-foreground">{article.summary}</p>
      </div>

      <div className="rounded-xl border bg-card p-6 md:p-8">
        <div className="prose prose-sm md:prose-base max-w-none prose-headings:font-serif prose-headings:font-bold prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-a:text-primary leading-relaxed">
          <ReactMarkdown
            components={{
              a: ({ href, children, ...props }) => {
                const raw = href ?? "";
                // Embed any recognized video link inline so videos are seen
                // directly on the page rather than as a click-away link.
                if (raw && isVideoUrl(raw)) {
                  const label =
                    typeof children === "string" ? children : undefined;
                  return <VideoEmbed url={raw} title={label} />;
                }
                const isExternal = /^(https?:)?\/\//.test(raw) || raw.startsWith("mailto:");
                const resolved =
                  isExternal || raw.startsWith("/")
                    ? raw
                    : `${import.meta.env.BASE_URL}${raw}`;
                return (
                  <a
                    href={resolved}
                    target="_blank"
                    rel="noopener noreferrer"
                    {...props}
                  >
                    {children}
                  </a>
                );
              },
              img: ({ src, alt, ...props }) => {
                const raw = typeof src === "string" ? src : "";
                // Relative image paths point at the web app's public dir and
                // must be prefixed with the base path so they resolve from any
                // route (e.g. /knowledge/12).
                const resolved =
                  /^(https?:)?\/\//.test(raw) || raw.startsWith("/")
                    ? raw
                    : `${import.meta.env.BASE_URL}${raw}`;
                return (
                  <img
                    src={resolved}
                    alt={alt ?? ""}
                    loading="lazy"
                    className="rounded-lg border"
                    {...props}
                  />
                );
              },
            }}
          >
            {article.body}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
