import { useEffect, useState } from "react";
import { usePreviewEmail } from "@/hooks/use-platform-email";
import { Loader2, AlertCircle } from "lucide-react";

interface EmailPreviewProps {
  subject: string;
  body: string;
}

export function EmailPreview({ subject, body }: EmailPreviewProps) {
  const [html, setHtml] = useState<string | null>(null);
  const preview = usePreviewEmail();

  useEffect(() => {
    // Only preview if we have some content
    if (!subject && !body) {
      setHtml(null);
      return;
    }

    const timer = setTimeout(() => {
      preview.mutate({ subject, body }, {
        onSuccess: (data) => setHtml(data.html),
      });
    }, 500); // debounce

    return () => clearTimeout(timer);
  }, [subject, body]);

  return (
    <div className="flex h-full min-h-[400px] flex-col rounded-md border bg-muted/30">
      <div className="border-b bg-muted/50 px-4 py-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Preview</p>
      </div>
      <div className="relative flex-1 bg-white">
        {preview.isPending && !html && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {preview.isError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white p-4 text-center z-10 text-red-600">
            <AlertCircle className="mb-2 h-8 w-8" />
            <p className="text-sm font-medium">Failed to load preview</p>
            <p className="text-xs">{preview.error.message}</p>
          </div>
        )}
        {!subject && !body && !html ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white text-muted-foreground z-10 text-sm">
            Enter subject and body to see preview
          </div>
        ) : (
          html && (
            <iframe
              srcDoc={html}
              sandbox=""
              className="absolute inset-0 h-full w-full border-0"
              title="Email Preview"
            />
          )
        )}
      </div>
    </div>
  );
}
