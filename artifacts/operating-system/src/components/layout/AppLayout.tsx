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
  UserPlus,
  CreditCard,
  LayoutGrid,
  LogOut,
  Volume2,
  BarChart3,
  Mail,
  MessageSquare,
} from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { revokePaneSession } from "@/lib/appAuth";
import { useGetMe } from "@workspace/api-client-react";
import { AskPlaybook } from "@/components/AskPlaybook";
import { usePlatformAccess } from "@/hooks/use-platform-email";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function trialDaysLeft(trialEndsAt: string | null): number | null {
  if (!trialEndsAt) return null;
  const end = new Date(trialEndsAt).getTime();
  if (Number.isNaN(end)) return null;
  const ms = end - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

function TrialBanner() {
  const { data } = useGetMe();
  const org = data?.organization;
  if (!org || org.accessStatus !== "trialing") return null;
  const days = trialDaysLeft(org.trialEndsAt);
  if (days === null) return null;

  return (
    <div className="bg-primary/10 border-b border-primary/20 text-primary px-6 py-2.5 text-sm font-medium flex items-center gap-2 shrink-0">
      <Sparkles className="h-4 w-4" />
      {days > 0
        ? `${days} ${days === 1 ? "day" : "days"} left in your free trial`
        : "Your free trial has ended"}
    </div>
  );
}

// Personalized welcome greetings for specific people, keyed by name. These are
// inside-shop nicknames the owner asked for. Matching is done on a normalized
// name (lowercased, punctuation stripped) so apostrophes/casing don't matter.
// Greetings without a pre-generated clip use the browser's built-in speech.
type Greeting = { text: string; audio?: string };

function personalGreeting(fullName: string, email: string): Greeting | null {
  if (email.trim().toLowerCase() === "davids@obryanautorepair.com")
    return { text: "bring it preacher man" };
  if (email.trim().toLowerCase() === "jp@obryanautorepair.com")
    return { text: "COME ON WENDY THEM BRAIDS AINT CUTTING IT" };
  if (email.trim().toLowerCase() === "fireinjune717@obryanautorepair.com")
    return { text: "Whaaaaat" };
  if (email.trim().toLowerCase() === "jesse@obryanautorepair.com")
    return { text: "GET IT MAN GET IT!" };
  if (email.trim().toLowerCase() === "pittparts@obryanautorepair.com")
    return { text: "ITS NOT slow speed sugar, it suuuupppperrrr speeeed" };
  const norm = fullName
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm) return null;
  const first = norm.split(" ")[0];
  const has = (...parts: string[]) => parts.every((p) => norm.includes(p));

  if (has("ronnie", "ogle"))
    return { text: "Yo Sylvester, ninja turtle!", audio: "ronnie" };
  if (first === "brittany")
    return {
      text: "Time to make some money — get in the field, girl!",
      audio: "brittany",
    };
  if (has("jarrod", "robbins"))
    return { text: "Good job!", audio: "jarrod" };
  if (norm.includes("sean") && (norm.includes("obryan") || norm.includes("obrien")))
    return {
      text: "You're doing such an awesome job, Mr. O'Bryan. Keep up the good work!",
      audio: "sean",
    };
  return null;
}

function WelcomeBanner() {
  const { user } = useUser();
  const fullName = user?.fullName ?? "";
  const firstName = fullName.trim().split(/\s+/)[0] ?? "";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const greeting = React.useMemo(
    () => personalGreeting(fullName, email),
    [fullName, email],
  );
  const message =
    greeting?.text ?? (firstName ? `Welcome back, ${firstName}!` : null);
  const audioKey = greeting?.audio ?? null;
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const spokenRef = React.useRef(false);

  // Play the greeting: prefer the high-quality generated voice clip for known
  // people; for everyone else fall back to the browser's built-in speech.
  const play = React.useCallback(() => {
    if (typeof window === "undefined") return;
    if (audioKey) {
      try {
        if (!audioRef.current) {
          audioRef.current = new Audio(
            `${import.meta.env.BASE_URL}greetings/${audioKey}.mp3`,
          );
        }
        audioRef.current.currentTime = 0;
        void audioRef.current.play();
        return;
      } catch {
        // Fall through to speech synthesis below.
      }
    }
    if (message && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(message));
      } catch {
        // Audio unavailable or blocked; fail silently.
      }
    }
  }, [audioKey, message]);

  // Play once when the user lands on the page. Some browsers block audio until
  // a user gesture; the speaker button is the fallback.
  React.useEffect(() => {
    if (!message || spokenRef.current) return;
    spokenRef.current = true;
    const t = setTimeout(play, 400);
    return () => clearTimeout(t);
  }, [message, play]);

  if (!message) return null;

  return (
    <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 px-5 py-4 flex items-center gap-3">
      <Sparkles className="h-5 w-5 text-primary shrink-0" />
      <div className="text-lg font-semibold text-foreground flex-1">
        {message}
      </div>
      <button
        type="button"
        onClick={play}
        aria-label="Play greeting"
        title="Play greeting"
        className="shrink-0 inline-flex items-center justify-center h-9 w-9 rounded-full text-primary hover:bg-primary/10 transition-colors"
      >
        <Volume2 className="h-5 w-5" />
      </button>
    </div>
  );
}

function UserFooter() {
  const { user } = useUser();
  const { signOut } = useClerk();

  const name =
    user?.fullName ||
    user?.primaryEmailAddress?.emailAddress ||
    "Account";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="flex items-center gap-3 px-2 py-1.5">
        <div className="h-9 w-9 rounded-full bg-sidebar-primary/20 text-white flex items-center justify-center text-sm font-semibold shrink-0">
          {(name || "?").trim().slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-white truncate">{name}</div>
          {email && (
            <div className="text-xs text-sidebar-foreground/60 truncate">
              {email}
            </div>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={async () => { await revokePaneSession(); await signOut({ redirectUrl: basePath || "/" }); }}
        className="mt-1 w-full flex items-center gap-3 px-3 py-2 rounded-md text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors text-sm"
      >
        <LogOut className="h-4 w-4" />
        <span>Log out</span>
      </button>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [askOpen, setAskOpen] = React.useState(false);
  const { data: me } = useGetMe();
  const { data: platformAccess } = usePlatformAccess();
  const showBilling = me?.organization.accessStatus !== "free_domain";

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
    { name: "Flow", href: "/", icon: LayoutDashboard },
    { name: "Command Center", href: "/dashboard", icon: LayoutDashboard },
    { name: "Knowledge", href: "/knowledge", icon: Library },
    { name: "Accountability", href: "/accountability", icon: Scale },
    { name: "Memos", href: "/memos", icon: FileText },
    { name: "Playbooks", href: "/playbooks", icon: BookOpen },
    { name: "Roles", href: "/roles", icon: Users },
    { name: "Compass", href: "/compass", icon: Compass },
    { name: "Meetings", href: "/meetings", icon: Calendar },
    { name: "Projects", href: "/projects", icon: FolderKanban },
    { name: "Apps", href: "/apps", icon: LayoutGrid },
    { name: "Team", href: "/members", icon: UserPlus },
    ...(me?.role === "owner"
      ? [{ name: "Usage", href: "/usage", icon: BarChart3 }]
      : []),
    ...(me?.role === "owner" || me?.role === "admin"
      ? [{ name: "Feedback inbox", href: "/feedback", icon: MessageSquare }]
      : []),
    ...(platformAccess?.allowed
      ? [{ name: "Platform Emails", href: "/platform/emails", icon: Mail }]
      : []),
    ...(showBilling
      ? [{ name: "Billing", href: "/billing", icon: CreditCard }]
      : []),
  ];

  return (
    <div className="flex h-[calc(100dvh-2.75rem)] overflow-hidden bg-background">
      <aside className="w-64 bg-sidebar border-r border-sidebar-border text-sidebar-foreground flex flex-col hidden md:flex">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <div className="font-serif font-bold text-xl tracking-tight text-white">OpsFix</div>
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
        <UserFooter />
      </aside>
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <TrialBanner />
        <header className="h-16 border-b bg-card flex items-center justify-between px-6 shrink-0 md:hidden">
          <div className="font-serif font-bold text-xl tracking-tight">OpsFix</div>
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
            {location === "/" && <WelcomeBanner />}
            {children}
          </div>
        </div>
      </main>
      <AskPlaybook open={askOpen} onOpenChange={setAskOpen} />
    </div>
  );
}
