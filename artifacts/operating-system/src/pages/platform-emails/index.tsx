import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePlatformAccess, usePlatformEmailData } from "@/hooks/use-platform-email";
import { Loader2, Mail, ShieldAlert } from "lucide-react";
import { WeeklyTipsTab } from "./WeeklyTipsTab";
import { AnnouncementsTab } from "./AnnouncementsTab";
import { DeliveryReviewTab } from "./DeliveryReviewTab";
import { useClerk } from "@clerk/react";

export default function PlatformEmails() {
  useEffect(() => {
    document.title = "Platform Emails - OpsFix";
  }, []);

  const { data: access, isLoading: accessLoading, error: accessError } = usePlatformAccess();
  const { data, isLoading: dataLoading, error: dataError } = usePlatformEmailData(access?.allowed === true);
  const { signOut } = useClerk();

  if (accessLoading || (access?.allowed && dataLoading)) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (accessError || !access?.allowed) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h1 className="font-serif text-2xl font-bold">Access Denied</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You do not have permission to access the platform email management console.
          </p>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
        <div className="text-center text-red-500">
          <p>Failed to load email data.</p>
          <p className="text-sm opacity-80">{dataError.message}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-8 pb-10">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <Mail className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">
            Platform Emails
          </h1>
          <p className="text-muted-foreground">
            Manage weekly usage tips and platform announcements for all organizations.
          </p>
        </div>
      </div>

      <Tabs defaultValue="tips" className="space-y-6">
        <TabsList className="grid w-full max-w-[600px] grid-cols-3">
          <TabsTrigger value="tips">Weekly Tips</TabsTrigger>
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="deliveries">Delivery Review</TabsTrigger>
        </TabsList>
        <TabsContent value="tips" className="m-0 focus-visible:outline-none">
          <WeeklyTipsTab data={data} />
        </TabsContent>
        <TabsContent value="announcements" className="m-0 focus-visible:outline-none">
          <AnnouncementsTab data={data} />
        </TabsContent>
        <TabsContent value="deliveries" className="m-0 focus-visible:outline-none">
          <DeliveryReviewTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
