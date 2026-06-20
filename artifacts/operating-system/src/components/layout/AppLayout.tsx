import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, FileText, BookOpen, Users, Compass, Calendar, FolderKanban } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { name: "Command Center", href: "/", icon: LayoutDashboard },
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
        <header className="h-16 border-b bg-card flex items-center px-8 shrink-0 md:hidden">
            <div className="font-serif font-bold text-xl tracking-tight">Business OS</div>
        </header>
        <div className="flex-1 overflow-auto bg-background/50 p-6 md:p-10">
          <div className="max-w-6xl mx-auto w-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
