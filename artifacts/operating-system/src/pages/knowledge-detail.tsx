import React from "react";
import { useRoute, Link } from "wouter";
import ReactMarkdown from "react-markdown";
import { useGetKnowledge, getGetKnowledgeQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText } from "lucide-react";
import { getGroup } from "@/lib/roleGroups";
import { VideoEmbed, isVideoUrl } from "@/components/VideoEmbed";

export default function KnowledgeDetail() {
  const [, params] = useRoute("/knowledge/:id");
  const id = Number(params?.id);
  const { data: article, isLoading, isError } = useGetKnowledge(id, {
    query: {
      enabled: Number.isInteger(id),
      queryKey: getGetKnowledgeQueryKey(id),
    },
  });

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

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Link
        href="/knowledge"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Knowledge Base
      </Link>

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
