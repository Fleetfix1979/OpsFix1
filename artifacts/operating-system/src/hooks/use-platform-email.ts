import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { useAppAuthStatus } from "@/lib/appAuth";
import { useToast } from "@/hooks/use-toast";
import type { PlatformEmailDeliveryAlerts } from "@workspace/api-client-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface PlatformEmailSettings {
  weeklyEnabled: boolean;
  weekday: number;
  hour: number;
  timeZone: string;
  deliveryReady: boolean;
  deliveryProblem: string | null;
}

export interface PlatformTip {
  id: number;
  subject: string;
  body: string;
  sortOrder: number;
  enabled: boolean;
}

export interface PlatformAnnouncement {
  id: number;
  subject: string;
  body: string;
  status: 'draft' | 'scheduled' | 'sent' | 'cancelled';
  scheduledAt: string | null;
  createdAt: string;
}

export interface PlatformEmailData {
  settings: PlatformEmailSettings;
  tips: PlatformTip[];
  announcements: PlatformAnnouncement[];
  audienceCount: number;
  counts: { scheduled: number; sent: number; failed: number; cancelPending: number };
}

export interface DeliveryAudit {
  action: string;
  outcome: string;
  confirmed: boolean;
  createdAt: string;
}

export interface Delivery {
  id: number;
  recipientId: number;
  kind: string;
  announcementId: number | null;
  status: string;
  scheduledAt: string;
  attempts: number;
  firstAttempt: string | null;
  cancelIntent: boolean;
  hasProviderId: boolean;
  failureCategory: 'provider_rejected' | 'acceptance_unresolved' | 'provider_failure' | null;
  reconciliation: 'not_checked' | 'no_provider_id' | 'provider_unavailable' | 'unknown' | 'scheduled' | 'sent' | 'failed' | 'cancelled';
  reconciledAt: string | null;
  acceptance: 'unknown' | 'not_accepted' | 'accepted' | 'ambiguous';
  retryAllowed: boolean;
  retryBlockedReason: string | null;
  audit: DeliveryAudit[];
}

export interface PlatformDeliveriesResponse {
  deliveries: Delivery[];
  nextCursor: number | null;
}

export function usePlatformEmailApi() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  const fetchApi = async (path: string, options: RequestInit = {}) => {
    const token = await getToken();
    const res = await fetch(`${basePath}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error ${res.status}`);
    }
    
    if (res.status === 204) return null;
    return res.json();
  };

  return { fetchApi, queryClient };
}

export function usePlatformAccess() {
  const { fetchApi } = usePlatformEmailApi();
  const { userId, isLoaded, isSignedIn } = useAppAuthStatus();
  return useQuery<{ allowed: boolean }>({
    queryKey: ["platform-email-access", userId],
    queryFn: () => fetchApi("/api/platform-email/access"),
    enabled: isLoaded && !!isSignedIn,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function usePlatformEmailData(allowed: boolean) {
  const { fetchApi } = usePlatformEmailApi();
  const { userId, isLoaded, isSignedIn } = useAppAuthStatus();
  return useQuery<PlatformEmailData>({
    queryKey: ["platform-email-data", userId],
    queryFn: () => fetchApi("/api/platform-email"),
    enabled: allowed && isLoaded && !!isSignedIn,
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function useUpdatePlatformSettings() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (data: Partial<PlatformEmailSettings>) => 
      fetchApi("/api/platform-email/settings", { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useCreateTip() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (data: Partial<PlatformTip>) => 
      fetchApi("/api/platform-email/tips", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useUpdateTip() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<PlatformTip> & { id: number }) => 
      fetchApi(`/api/platform-email/tips/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useDeleteTip() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (id: number) => 
      fetchApi(`/api/platform-email/tips/${id}`, { method: "DELETE" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useCreateAnnouncement() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (data: { subject: string; body: string }) => 
      fetchApi("/api/platform-email/announcements", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useUpdateAnnouncement() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; subject: string; body: string }) => 
      fetchApi(`/api/platform-email/announcements/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useDeleteAnnouncement() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (id: number) => 
      fetchApi(`/api/platform-email/announcements/${id}`, { method: "DELETE" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useScheduleAnnouncement() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: ({ id, scheduledAt }: { id: number; scheduledAt: string | null }) => 
      fetchApi(`/api/platform-email/announcements/${id}/schedule`, { 
        method: "POST", 
        body: JSON.stringify({ scheduledAt, confirm: true }) 
      }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function useCancelAnnouncement() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (id: number) => 
      fetchApi(`/api/platform-email/announcements/${id}/cancel`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["platform-email-data"] }) },
    onError: (err: Error) => { toast({ title: "Error", description: err.message, variant: "destructive" }) },
  });
}

export function usePreviewEmail() {
  const { fetchApi } = usePlatformEmailApi();
  return useMutation({
    mutationFn: (data: { subject: string; body: string }) => 
      fetchApi("/api/platform-email/preview", { method: "POST", body: JSON.stringify(data) }),
  });
}

export function usePublicEmailPreferences(token: string | null) {
  return useQuery<{ weeklyTips: boolean; announcements: boolean }>({
    queryKey: ["public-email-prefs", token],
    queryFn: async () => {
      const res = await fetch(`${basePath}/api/platform-email/preferences?token=${token}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Link expired or invalid.");
      }
      return res.json();
    },
    enabled: !!token,
    retry: false,
  });
}

export function useUpdatePublicEmailPreferences() {
  return useMutation({
    mutationFn: async ({ token, weeklyTips, announcements }: { token: string; weeklyTips: boolean; announcements: boolean }) => {
      const res = await fetch(`${basePath}/api/platform-email/preferences?token=${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeklyTips, announcements }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to update preferences.");
      }
      return res.json();
    }
  });
}

export function usePlatformDeliveries(before: number | null, jobIds: number[] | null = null) {
  const { fetchApi } = usePlatformEmailApi();
  const { userId, isLoaded, isSignedIn } = useAppAuthStatus();
  const isFirstPage = before === null;
  
  return useQuery<PlatformDeliveriesResponse>({
    queryKey: ["platform-email-deliveries", userId, before, jobIds],
    queryFn: () => {
      const params = new URLSearchParams();
      if (before) params.set("before", String(before));
      if (jobIds) params.set("jobIds", jobIds.join(","));
      return fetchApi(`/api/platform-email/deliveries?${params}`);
    },
    enabled: isLoaded && !!isSignedIn,
    // Cursor pages are snapshots while they are open. Refetching an older
    // page after rows are deleted can replace its next cursor and strand rows
    // behind the cursor chain the admin already traversed.
    staleTime: isFirstPage ? 15_000 : Infinity,
    refetchInterval: isFirstPage ? 30_000 : false,
    refetchOnWindowFocus: isFirstPage,
  });
}

export function useDeliveryAlerts() {
  const { fetchApi, queryClient } = usePlatformEmailApi();
  const { userId, isLoaded, isSignedIn } = useAppAuthStatus();
  const queryKey = ["platform-email-delivery-alerts", userId];
  const alerts = useQuery<PlatformEmailDeliveryAlerts>({
    queryKey,
    queryFn: () => fetchApi("/api/platform-email/delivery-alerts"),
    enabled: isLoaded && !!isSignedIn,
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const acknowledge = useMutation({
    mutationFn: (jobIds: number[]): Promise<PlatformEmailDeliveryAlerts> =>
      fetchApi("/api/platform-email/delivery-alerts/acknowledge", {
        method: "POST", body: JSON.stringify({ jobIds }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: ["platform-email-deliveries", userId] });
    },
  });
  return { alerts, acknowledge };
}

export function useReconcileDelivery() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  const { userId } = useAppAuthStatus();
  
  return useMutation({
    mutationFn: (id: number) => 
      fetchApi(`/api/platform-email/deliveries/${id}/reconcile`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: (data: { delivery: Delivery }) => { 
      // Update cache locally instead of invalidating everything
      queryClient.setQueriesData({ queryKey: ["platform-email-deliveries", userId] }, (old: any) => {
        if (!old) return old;
        return {
          ...old,
          deliveries: old.deliveries.map((d: Delivery) => d.id === data.delivery.id ? data.delivery : d)
        };
      });
      queryClient.invalidateQueries({ queryKey: ["platform-email-data"] });
      
      let description = "Delivery status updated from provider.";
      if (data.delivery.reconciliation === 'no_provider_id') {
        description = "No provider ID found for this delivery.";
      } else if (data.delivery.reconciliation === 'provider_unavailable') {
        description = "Provider lookup is currently unavailable.";
      }
      
      toast({ title: "Reconciled", description });
    },
    onError: (err: Error) => { 
      toast({ title: "Reconciliation Failed", description: err.message, variant: "destructive" });
      queryClient.invalidateQueries({ queryKey: ["platform-email-deliveries", userId] });
    },
  });
}

export function useRetryDelivery() {
  const { toast } = useToast();
  const { fetchApi, queryClient } = usePlatformEmailApi();
  const { userId } = useAppAuthStatus();
  
  return useMutation({
    mutationFn: (id: number) => 
      fetchApi(`/api/platform-email/deliveries/${id}/retry`, { method: "POST", body: JSON.stringify({ confirm: true }) }),
    onSuccess: (data: { delivery: Delivery }) => { 
      queryClient.setQueriesData({ queryKey: ["platform-email-deliveries", userId] }, (old: any) => {
        if (!old) return old;
        return {
          ...old,
          deliveries: old.deliveries.map((d: Delivery) => d.id === data.delivery.id ? data.delivery : d)
        };
      });
      queryClient.invalidateQueries({ queryKey: ["platform-email-data"] });
      toast({ title: "Retry Queued", description: "Delivery retry has been safely queued." });
    },
    onError: (err: Error) => { 
      toast({ title: "Retry Failed", description: err.message, variant: "destructive" });
      queryClient.invalidateQueries({ queryKey: ["platform-email-deliveries", userId] });
    },
  });
}
