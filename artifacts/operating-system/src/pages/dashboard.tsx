import React from "react";
import { useGetDashboardSummary } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { FileText, FolderKanban, Calendar } from "lucide-react";

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary();

  if (isLoading) {
    return <div className="space-y-6"><Skeleton className="h-12 w-1/3" /><Skeleton className="h-[200px] w-full" /></div>;
  }

  if (!summary) return null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">Command Center</h1>
        <p className="text-muted-foreground mt-2">Here's what's happening across the business.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Memos", count: summary.memoCount, href: "/memos" },
          { label: "Active Projects", count: summary.activeProjectCount, href: "/projects" },
          { label: "Open Tasks", count: summary.openTaskCount, href: "/projects" },
          { label: "Upcoming Meetings", count: summary.meetingCount, href: "/meetings" },
        ].map(stat => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
              <CardContent className="p-6">
                <div className="text-3xl font-bold font-serif group-hover:text-primary transition-colors">{stat.count}</div>
                <div className="text-sm font-medium text-muted-foreground mt-1">{stat.label}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-lg font-serif flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Pinned Memos
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {summary.pinnedMemos.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No pinned memos</div>
            ) : (
              <div className="divide-y">
                {summary.pinnedMemos.map(memo => (
                  <Link href="/memos" key={memo.id} className="block p-4 hover:bg-muted/50 transition-colors">
                    <div className="font-medium">{memo.title}</div>
                    <div className="text-xs text-muted-foreground mt-1 flex gap-2">
                      <span className="text-primary">{memo.category}</span>
                      <span>&bull;</span>
                      <span>{memo.author}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-lg font-serif flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" /> Active Projects
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {summary.activeProjects.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No active projects</div>
            ) : (
              <div className="divide-y">
                {summary.activeProjects.map(project => (
                  <Link href={`/projects/${project.id}`} key={project.id} className="block p-4 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{project.name}</div>
                      <div className="text-xs font-mono bg-primary/10 text-primary px-2 py-1 rounded">
                        {project.doneCount} / {project.taskCount}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex gap-2">
                      <span>Owner: {project.owner}</span>
                      {project.dueDate && (
                        <>
                          <span>&bull;</span>
                          <span>Due: {new Date(project.dueDate).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
