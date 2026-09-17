import { Chrome, Download, ExternalLink, HelpCircle, MessageSquare, Play, Settings, Link as LinkIcon, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const STORE_URL: string | undefined = import.meta.env
  .VITE_EXTENSION_STORE_URL as string | undefined;

export default function GettingStarted() {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const url = STORE_URL?.trim();

  return (
    <div className="min-h-[100dvh] bg-background">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl">
            Getting Started
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            A quick guide to setting up your browser extension and getting help when you need it.
          </p>
          <div className="mt-6 flex justify-center gap-4">
            <Button asChild variant="outline">
              <Link href="/">Back to Dashboard</Link>
            </Button>
            <Button asChild>
              <Link href="/sign-in">Sign In</Link>
            </Button>
          </div>
        </div>

        <div className="space-y-16">
          {/* Extension Installation Section */}
          <section id="extension" className="scroll-mt-8 relative">
            <div className="absolute -inset-x-4 -inset-y-4 z-0 rounded-2xl bg-muted/30 sm:-inset-x-6"></div>
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Chrome className="h-5 w-5 text-primary" />
                </div>
                <h2 className="font-serif text-2xl font-bold">Installing the Browser Extension</h2>
              </div>
              
              <div className="prose prose-slate dark:prose-invert max-w-none text-muted-foreground">
                <p>
                  The OpsFix <strong>Ask the Playbook</strong> extension puts our assistant just one click away from any tab you have open. 
                  Please note that this extension is for desktop Chrome only, though you can still use the web app on your phone.
                </p>

                {url ? (
                  <div className="my-8 rounded-xl border bg-card p-6 shadow-sm">
                    <h3 className="mt-0 text-foreground font-semibold flex items-center gap-2">
                      <Chrome className="h-4 w-4" /> Official Chrome Web Store
                    </h3>
                    <p className="mb-4 text-sm">
                      The extension is available directly from the Chrome Web Store.
                    </p>
                    <Button asChild>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2">
                        Install from Chrome Web Store <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                    <ol className="mt-6 space-y-3 list-decimal list-inside text-sm">
                      <li>Click the button above to go to the Chrome Web Store.</li>
                      <li>Click <strong>Add to Chrome</strong>.</li>
                      <li>Once installed, paste this site's address (<strong className="text-foreground">{window.location.origin}</strong>) into the extension's settings.</li>
                    </ol>
                  </div>
                ) : (
                  <div className="my-8 rounded-xl border border-primary/20 bg-card p-6 shadow-sm">
                    <h3 className="mt-0 text-foreground font-semibold flex items-center gap-2">
                      <Download className="h-4 w-4" /> Manual Installation Guide
                    </h3>
                    <p className="mb-6 text-sm">
                      Download the extension package directly and install it via Chrome's Developer mode. 
                      If you're using a company-managed computer, you may need IT assistance for this.
                    </p>
                    
                    <div className="mb-8">
                      <Button asChild size="lg" className="w-full sm:w-auto">
                        <a 
                          href={`${basePath}/downloads/OpsFix-Ask-the-Playbook-extension.zip`}
                          download
                        >
                          <Download className="mr-2 h-4 w-4" />
                          Download Extension ZIP
                        </a>
                      </Button>
                    </div>

                    <div className="space-y-6">
                      <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">1</div>
                        <div>
                          <h4 className="font-semibold text-foreground mt-1">Download and Unzip</h4>
                          <p className="text-sm mt-1">Download the ZIP file using the button above and extract its contents to a folder on your computer. Keep this folder in a safe place, as you cannot delete it after installation.</p>
                        </div>
                      </div>
                      
                      <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">2</div>
                        <div>
                          <h4 className="font-semibold text-foreground mt-1">Open Chrome Extensions</h4>
                          <p className="text-sm mt-1">Copy and paste <code className="bg-muted px-1.5 py-0.5 rounded text-foreground">chrome://extensions</code> into your Chrome address bar and hit enter. (Clicking a link to this page won't work for security reasons).</p>
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">3</div>
                        <div>
                          <h4 className="font-semibold text-foreground mt-1">Enable Developer Mode</h4>
                          <p className="text-sm mt-1">Toggle the <strong>Developer mode</strong> switch in the top right corner of the extensions page.</p>
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">4</div>
                        <div>
                          <h4 className="font-semibold text-foreground mt-1">Load Unpacked</h4>
                          <p className="text-sm mt-1">Click the <strong>Load unpacked</strong> button that appeared in the top left. Select the folder you extracted in step 1.</p>
                        </div>
                      </div>

                      <div className="flex gap-4">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">5</div>
                        <div>
                          <h4 className="font-semibold text-foreground mt-1">Configure Settings</h4>
                          <p className="text-sm mt-1">The extension settings should open automatically. Under "Your OpsFix web address", enter <strong className="text-foreground">https://opsfix.solutions</strong> and click Save. Finally, pin the extension to your Chrome toolbar for easy access.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <hr className="border-border" />

          {/* Feedback Widget Section */}
          <section id="feedback" className="scroll-mt-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <MessageSquare className="h-5 w-5 text-primary" />
              </div>
              <h2 className="font-serif text-2xl font-bold">Sharing Your Feedback</h2>
            </div>

            <div className="prose prose-slate dark:prose-invert max-w-none text-muted-foreground">
              <p>
                In the bottom right corner of this website, you'll see a widget titled <strong>Share your feedback</strong>. 
                This tool connects you directly with the app's creator to report bugs, suggest improvements, or ask questions.
              </p>

              <div className="my-6 rounded-xl border bg-card p-5">
                <div className="flex items-start gap-4">
                  <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="mt-0 text-foreground font-semibold">Important Authentication Note</h3>
                    <p className="text-sm mb-0">
                      If you are not signed into the feedback tool, you will see a <strong>Sign in</strong> button. 
                      This sign-in process is separate from your OpsFix workspace login. If prompted, please follow the sign-in steps within the widget to submit your feedback.
                    </p>
                  </div>
                </div>
              </div>

              <h3 className="text-foreground font-semibold text-lg mt-8 mb-4">When to use the feedback widget:</h3>
              <ul className="space-y-2 mt-4">
                <li><strong>Bugs & Glitches:</strong> Something isn't working as expected.</li>
                <li><strong>Missing Standards:</strong> You noticed outdated or missing operational standards.</li>
                <li><strong>Confusing Answers:</strong> The AI provided a response that was unclear or unhelpful.</li>
                <li><strong>Feature Requests:</strong> You have an idea for an improvement.</li>
              </ul>

              <h3 className="text-foreground font-semibold text-lg mt-8 mb-4">How to write great feedback:</h3>
              <ul className="space-y-2 mt-4">
                <li><strong>Be specific:</strong> Describe what you actually saw versus what you expected to see.</li>
                <li><strong>Include screenshots:</strong> Visuals help us understand the issue much faster.</li>
                <li><strong>Protect privacy:</strong> Never include passwords, sensitive business information, or customer private data in your feedback.</li>
              </ul>

              <p className="mt-8 text-sm italic">
                If the feedback widget is not visible on your screen, please contact your manager directly.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}