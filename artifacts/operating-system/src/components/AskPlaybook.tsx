import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sparkles } from "lucide-react";
import { AskPlaybookContent } from "./AskPlaybookContent";

export function AskPlaybook({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="h-5 w-5 text-primary" /> Ask the Playbook
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Get the exact path to follow, straight from O&apos;Bryan&apos;s own
            standards. Answers are grounded in our documents only.
          </p>
        </DialogHeader>

        <AskPlaybookContent onCitationClick={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
