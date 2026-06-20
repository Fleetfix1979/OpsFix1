import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  useListKnowledge,
  useListIllustrations,
  useDeleteIllustration,
  getListIllustrationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Library, FileText, Search, ImageIcon, Trash2, Loader2 } from "lucide-react";
import { getGroup } from "@/lib/roleGroups";

export default function Knowledge() {
  const { data: articles, isLoading } = useListKnowledge();
  const { data: illustrations, isLoading: illustrationsLoading } =
    useListIllustrations();
  const queryClient = useQueryClient();
  const deleteIllustration = useDeleteIllustration({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getListIllustrationsQueryKey(),
        });
      },
    },
  });
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const list = articles ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );
  }, [articles, query]);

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

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the knowledge base..."
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No documents match your search.
        </p>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((a) => {
            const group = a.groupKey ? getGroup(a.groupKey) : undefined;
            return (
              <Link key={a.id} href={`/knowledge/${a.id}`}>
                <Card className="h-full hover:border-primary/50 transition-colors cursor-pointer">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="font-serif font-bold truncate">
                          {a.title}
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
                      {a.summary}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline" className="text-[10px]">
                        {a.category}
                      </Badge>
                      <span>{a.source}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <div className="pt-6 border-t space-y-4">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-tight flex items-center gap-2">
            <ImageIcon className="h-6 w-6 text-primary" /> Saved Pictures
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Illustrations created from{" "}
            <span className="font-medium">Ask the Playbook</span> answers. Browse
            and reuse the pictures your team has generated.
          </p>
        </div>

        {illustrationsLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        ) : (illustrations ?? []).length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No saved pictures yet. Generate one from an Ask the Playbook answer
            and it will show up here.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(illustrations ?? []).map((ill) => (
              <Card key={ill.id} className="overflow-hidden flex flex-col">
                <img
                  src={`/api/storage${ill.objectPath}`}
                  alt={ill.description}
                  className="w-full aspect-square object-cover bg-muted"
                  loading="lazy"
                />
                <CardContent className="p-4 space-y-2 flex flex-col flex-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Question
                  </p>
                  <p className="text-sm font-medium line-clamp-2">
                    {ill.question}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-3">
                    {ill.description}
                  </p>
                  <div className="flex items-center justify-between pt-2 mt-auto">
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(ill.createdAt).toLocaleDateString()}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive h-8 px-2"
                      disabled={
                        deleteIllustration.isPending &&
                        pendingDeleteId === ill.id
                      }
                      onClick={() => {
                        setPendingDeleteId(ill.id);
                        deleteIllustration.mutate({ id: ill.id });
                      }}
                    >
                      {deleteIllustration.isPending &&
                      pendingDeleteId === ill.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
