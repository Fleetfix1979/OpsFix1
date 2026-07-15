import { Sparkles } from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { AskPlaybookContent } from "@/components/AskPlaybookContent";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function AskEmbed() {
  const initialQuestion =
    new URLSearchParams(window.location.search).get("q") ?? undefined;
  const { user } = useUser();
  const { signOut } = useClerk();
  const email = user?.primaryEmailAddress?.emailAddress;
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="h-14 border-b bg-card flex items-center gap-2 px-4 shrink-0">
        <Sparkles className="h-5 w-5 text-primary" />
        <span className="font-serif font-bold text-lg tracking-tight">
          Ask the Playbook
        </span>
        {email && (
          <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground min-w-0">
            <span className="truncate max-w-[160px]" title={email}>
              {email}
            </span>
            <button
              type="button"
              onClick={() =>
                signOut({
                  redirectUrl: `${basePath}/ask${window.location.search}`,
                })
              }
              className="shrink-0 font-medium text-primary underline underline-offset-2"
            >
              Sign out
            </button>
          </span>
        )}
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-2xl mx-auto w-full">
          <p className="text-sm text-muted-foreground mb-4">
            Get the exact path to follow, straight from O&apos;Bryan&apos;s own
            standards. Answers are grounded in our documents only.
          </p>
          <AskPlaybookContent initialQuestion={initialQuestion} />
        </div>
      </div>
    </div>
  );
}
