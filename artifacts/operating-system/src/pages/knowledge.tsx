import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { useListKnowledge } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Library, FileText, Search } from "lucide-react";
import { getGroup } from "@/lib/roleGroups";

export default function Knowledge() {
  const { data: articles, isLoading } = useListKnowledge();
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
    </div>
  );
}
