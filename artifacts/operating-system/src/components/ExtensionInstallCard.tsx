import { Chrome, ExternalLink, Download } from "lucide-react";
import { Link } from "wouter";

// Chrome Web Store listing URL. Only exists after the owner publishes the
// extension (see chrome-extension/PUBLISHING.md). Configure it via the
// VITE_EXTENSION_STORE_URL environment variable; until then we show a quiet
// placeholder so new teammates still learn the extension exists.
const STORE_URL: string | undefined = import.meta.env
  .VITE_EXTENSION_STORE_URL as string | undefined;

export function ExtensionInstallCard() {
  const url = STORE_URL?.trim();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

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
              <> Download the extension directly to install it manually in Chrome.</>
            )}
          </p>
          <div className="mt-2 flex items-center gap-4">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
              >
                Add to Chrome
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <a
                href={`${basePath}/downloads/OpsFix-Ask-the-Playbook-extension.zip`}
                className="inline-flex items-center gap-1.5 font-medium text-primary underline underline-offset-2 hover:opacity-80 transition-opacity"
                download
              >
                Download extension
                <Download className="h-3.5 w-3.5" />
              </a>
            )}
            {!url && (
              <Link
                href="/getting-started#extension"
                className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                Installation instructions
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
