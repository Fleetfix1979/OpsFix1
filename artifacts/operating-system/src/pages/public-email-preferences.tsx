import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { CheckCircle2, AlertCircle, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePublicEmailPreferences, useUpdatePublicEmailPreferences } from "@/hooks/use-platform-email";

export default function PublicEmailPreferences() {
  const [, setLocation] = useLocation();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Email Preferences - OpsFix";
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token");
    if (urlToken) {
      setToken(urlToken);
    }
  }, []);

  const { data, isLoading, error } = usePublicEmailPreferences(token);
  const updatePrefs = useUpdatePublicEmailPreferences();

  const [weeklyTips, setWeeklyTips] = useState(true);
  const [announcements, setAnnouncements] = useState(true);

  // Initialize state once data is loaded
  useEffect(() => {
    if (data) {
      setWeeklyTips(data.weeklyTips);
      setAnnouncements(data.announcements);
    }
  }, [data]);

  if (!token) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm text-center">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
            <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-xl font-semibold">Missing Link Token</h2>
          <p className="mt-2 text-muted-foreground">
            No secure token provided in the link. Please use the exact link from your email.
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm text-center">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
            <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-xl font-semibold">Link Expired or Invalid</h2>
          <p className="mt-2 text-muted-foreground">
            {error instanceof Error ? error.message : "Something went wrong."}
          </p>
        </div>
      </div>
    );
  }

  const handleSave = () => {
    if (!token) return;
    updatePrefs.mutate({ token, weeklyTips, announcements });
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Mail className="h-6 w-6 text-primary" />
          </div>
        </div>

        <h1 className="text-center font-serif text-2xl font-bold">Email Preferences</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Manage which types of emails you receive from us.
        </p>

        {updatePrefs.isSuccess ? (
          <div className="mt-8 text-center animate-in fade-in duration-300">
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-semibold">Preferences Saved</h2>
            <p className="mt-2 text-muted-foreground">
              Your email preferences have been successfully updated.
            </p>
            <Button
              variant="outline"
              className="mt-8 w-full"
              onClick={() => setLocation("/")}
            >
              Return to app
            </Button>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4 shadow-sm transition-colors hover:bg-muted/50">
              <div className="space-y-0.5">
                <label className="text-sm font-medium">Weekly Usage Tips</label>
                <p className="text-xs text-muted-foreground">
                  Receive our weekly email with tips and best practices.
                </p>
              </div>
              <Switch
                checked={weeklyTips}
                onCheckedChange={setWeeklyTips}
                aria-label="Toggle weekly usage tips"
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-4 shadow-sm transition-colors hover:bg-muted/50">
              <div className="space-y-0.5">
                <label className="text-sm font-medium">Platform Announcements</label>
                <p className="text-xs text-muted-foreground">
                  Get notified about major feature releases and platform updates.
                </p>
              </div>
              <Switch
                checked={announcements}
                onCheckedChange={setAnnouncements}
                aria-label="Toggle platform announcements"
              />
            </div>

            {updatePrefs.isError && (
              <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                {updatePrefs.error instanceof Error ? updatePrefs.error.message : "Failed to update preferences."}
              </div>
            )}

            <Button
              className="w-full"
              onClick={handleSave}
              disabled={updatePrefs.isPending || (weeklyTips === data?.weeklyTips && announcements === data?.announcements)}
            >
              {updatePrefs.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save preferences"
              )}
            </Button>
            
            <p className="mt-4 text-center text-xs text-muted-foreground">
              Important account and billing notices will always be sent regardless of these settings.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
