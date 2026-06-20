import React from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  Users,
  Compass,
  Calendar,
  FolderKanban,
  Sparkles,
  Library,
  Scale,
} from "lucide-react";
import { AskPlaybook } from "@/components/AskPlaybook";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [askOpen, setAskOpen] = React.useState(false);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAskOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const navItems = [
    { name: "Command Center", href: "/", icon: LayoutDashboard },
    { name: "Knowledge", href: "/knowledge", icon: Library },
    { name: "Accountability", href: "/accountability", icon: Scale },
    { name: "Memos", href: "/memos", icon: FileText },
    { name: "Playbooks", href: "/playbooks", icon: BookOpen },
    { name: "Roles", href: "/roles", icon: Users },
    { name: "Compass", href: "/compass", icon: Compass },
    { name: "Meetings", href: "/meetings", icon: Calendar },
    { name: "Projects", href: "/projects", icon: FolderKanban },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="w-64 bg-sidebar border-r border-sidebar-border text-sidebar-foreground flex flex-col hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <div className="font-serif font-bold text-xl tracking-tight text-white">Business OS</div>
        </div>
        <div className="px-3 pt-4">
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md bg-sidebar-primary/15 text-white border border-sidebar-primary/30 hover:bg-sidebar-primary/25 transition-colors"
          >
            <Sparkles className="h-5 w-5 text-sidebar-primary" />
            <span className="font-medium">Ask the Playbook</span>
            <kbd className="ml-auto text-[10px] rounded bg-white/10 px-1.5 py-0.5 font-mono text-white/70">
              ⌘K
            </kbd>
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"}`}>
                <item.icon className={`h-5 w-5 ${isActive ? "text-sidebar-primary" : ""}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-16 border-b bg-card flex items-center justify-between px-6 shrink-0 md:hidden">
          <div className="font-serif font-bold text-xl tracking-tight">Business OS</div>
          <button
            type="button"
            onClick={() => setAskOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-primary/10 text-primary px-3 py-2 text-sm font-medium"
          >
            <Sparkles className="h-4 w-4" /> Ask
          </button>
        </header>
        <div className="flex-1 overflow-auto bg-background/50 p-6 md:p-10">
          <div className="max-w-6xl mx-auto w-full">
            {children}
          </div>
        </div>
      </main>
      <AskPlaybook open={askOpen} onOpenChange={setAskOpen} />
    </div>
  );
}
