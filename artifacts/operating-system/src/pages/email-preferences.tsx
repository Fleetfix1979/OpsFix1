import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { CheckCircle2, AlertCircle, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EmailPreferences() {
  const [, setLocation] = useLocation();
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token");
    if (urlToken) {
      setToken(urlToken);
    } else {
      setStatus("error");
      setErrorMessage("No unsubscribe token provided in the link. Please use the exact link from your email.");
    }
  }, []);

  const handleUnsubscribe = async () => {
    if (!token) return;
    
    setStatus("loading");
    setErrorMessage("");

    try {
      const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
      const response = await fetch(`${basePath}/api/email-onboarding/unsubscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token }),
      });

      if (!response.ok) {
        throw new Error("Failed to unsubscribe. The link may have expired or is invalid.");
      }

      setStatus("success");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "An unexpected error occurred. Please try again.");
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="h-6 w-6 text-primary" />
          </div>
        </div>

        <h1 className="text-center font-serif text-2xl font-bold">Email Preferences</h1>
        
        {status === "success" ? (
          <div className="mt-6 text-center animate-in fade-in zoom-in duration-300">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-semibold">You're unsubscribed</h2>
            <p className="mt-2 text-muted-foreground">
              You will no longer receive these automated onboarding and check-in emails.
            </p>
            <Button
              variant="outline"
              className="mt-8 w-full"
              onClick={() => setLocation("/")}
            >
              Return to app
            </Button>
          </div>
        ) : status === "error" ? (
          <div className="mt-6 text-center animate-in fade-in zoom-in duration-300">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
              <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
            <h2 className="text-xl font-semibold">Something went wrong</h2>
            <p className="mt-2 text-muted-foreground">{errorMessage}</p>
            {token && (
              <Button
                variant="default"
                className="mt-6 w-full"
                onClick={handleUnsubscribe}
              >
                Try again
              </Button>
            )}
          </div>
        ) : (
          <div className="mt-6 text-center animate-in fade-in duration-300">
            <p className="text-muted-foreground">
              Click the button below to opt out of automated onboarding and check-in emails from OpsFix.
            </p>
            <Button
              variant="default"
              className="mt-8 w-full"
              onClick={handleUnsubscribe}
              disabled={status === "loading" || !token}
            >
              {status === "loading" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Unsubscribing...
                </>
              ) : (
                "Unsubscribe from emails"
              )}
            </Button>
            <p className="mt-6 text-xs text-muted-foreground text-center">
              Important communications regarding your account or billing will still be sent.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
