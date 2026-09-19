import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { useToast } from "@/hooks/use-toast";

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
  const { userId, isLoaded, isSignedIn } = useAuth();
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
  const { userId, isLoaded, isSignedIn } = useAuth();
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
