import { Chrome, ExternalLink } from "lucide-react";

// Chrome Web Store listing URL. Only exists after the owner publishes the
// extension (see chrome-extension/PUBLISHING.md). Configure it via the
// VITE_EXTENSION_STORE_URL environment variable; until then we show a quiet
// placeholder so new teammates still learn the extension exists.
const STORE_URL: string | undefined = import.meta.env
  .VITE_EXTENSION_STORE_URL as string | undefined;

export function ExtensionInstallCard() {
  const url = STORE_URL?.trim();

  return (
    <div className="rounded-xl border bg-muted/30 px-4 py-3">
      <div className="flex items-start gap-3">
        <Chrome className="h-5 w-5 mt-0.5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">Get the browser extension</div>
          <p className="text-muted-foreground mt-0.5">
            Ask the Playbook from any tab — the extension puts this assistant
            one click away.
            {url ? (
              <>
                {" "}
                After installing, paste this site&apos;s address (
                <span className="font-medium text-foreground">
                  {window.location.origin}
                </span>
                ) into the extension&apos;s settings — it opens automatically
                on install.
              </>
            ) : (
              <> The install link will appear here once it&apos;s published.</>
            )}
          </p>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 mt-2 font-medium text-primary underline underline-offset-2"
            >
              Add to Chrome
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
