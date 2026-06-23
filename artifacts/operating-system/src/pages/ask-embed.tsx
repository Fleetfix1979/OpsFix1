import { Sparkles } from "lucide-react";
import { AskPlaybookContent } from "@/components/AskPlaybookContent";

export default function AskEmbed() {
  const initialQuestion =
    new URLSearchParams(window.location.search).get("q") ?? undefined;
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="h-14 border-b bg-card flex items-center gap-2 px-4 shrink-0">
        <Sparkles className="h-5 w-5 text-primary" />
        <span className="font-serif font-bold text-lg tracking-tight">
          Ask the Playbook
        </span>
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
