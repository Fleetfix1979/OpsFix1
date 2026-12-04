import { QueryClient } from "@tanstack/react-query";

// A 4xx answer is definitive — most importantly 401 (no session) and 404
// ("no record yet") — and retrying it with backoff only holds the app's
// gates on a loading screen (Hub Pane Checks #5). Anything else keeps the
// historical single retry.
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) return false;
  return failureCount < 1;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: shouldRetryQuery,
    },
  },
});
