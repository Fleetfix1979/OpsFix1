import { useEffect } from "react";
import {
  useGetBillingStatus,
  useCreateBillingCheckout,
  useCreateBillingPortal,
  getGetBillingStatusQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import type { BillingStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { trialDaysLeft } from "@/lib/access";
import { ShieldCheck, Sparkles, CheckCircle2 } from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatPrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    }).format(amount / 100);
  } catch {
    return `$${(amount / 100).toFixed(0)}`;
  }
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

const PLAN_FEATURES = [
  "Unlimited team members",
  "AI-powered playbook assistant",
  "Knowledge base, memos, and meetings",
  "Projects and accountability tracking",
];

export default function Billing({ gated = false }: { gated?: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const statusQuery = useGetBillingStatus();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkout = params.get("checkout");
    if (checkout) {
      if (checkout === "success") {
        toast({ title: "Subscription active", description: "Thank you for subscribing." });
      }
      queryClient.invalidateQueries({ queryKey: getGetBillingStatusQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      params.delete("checkout");
      const next = `${window.location.pathname}${params.toString() ? `?${params}` : ""}`;
      window.history.replaceState({}, "", next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const returnUrl = `${window.location.origin}${basePath}/billing?checkout=success`;
  const cancelReturnUrl = `${window.location.origin}${basePath}/billing`;

  const checkout = useCreateBillingCheckout({
    mutation: {
      onSuccess: (data) => {
        if (data.url) {
          window.location.href = data.url;
        } else {
          toast({
            title: "Could not start checkout",
            description: "Please try again in a moment.",
            variant: "destructive",
          });
        }
      },
      onError: () => {
        toast({
          title: "Could not start checkout",
          description: "Please try again in a moment.",
          variant: "destructive",
        });
      },
    },
  });

  const portal = useCreateBillingPortal({
    mutation: {
      onSuccess: (data) => {
        if (data.url) {
          window.location.href = data.url;
        } else {
          toast({
            title: "Could not open billing portal",
            description: "Please try again in a moment.",
            variant: "destructive",
          });
        }
      },
      onError: () => {
        toast({
          title: "Could not open billing portal",
          description: "Please try again in a moment.",
          variant: "destructive",
        });
      },
    },
  });

  if (statusQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  const status = statusQuery.data;
  if (!status) {
    return (
      <div className="text-center text-muted-foreground py-20">
        Unable to load billing information.
      </div>
    );
  }

  const isOwner = status.role === "owner";
  const onSubscribe = () =>
    checkout.mutate({ data: { returnUrl } });
  const onManage = () =>
    portal.mutate({ data: { returnUrl: cancelReturnUrl } });

  if (gated) {
    return (
      <GatedScreen
        status={status}
        isOwner={isOwner}
        onSubscribe={onSubscribe}
        subscribing={checkout.isPending}
      />
    );
  }

  return (
    <BillingContent
      status={status}
      isOwner={isOwner}
      onSubscribe={onSubscribe}
      onManage={onManage}
      subscribing={checkout.isPending}
      managing={portal.isPending}
    />
  );
}

function PlanCard({
  status,
  children,
}: {
  status: BillingStatus;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      <div className="bg-primary/5 border-b px-8 py-6">
        <div className="text-sm font-medium text-primary uppercase tracking-wide">
          {status.plan.name}
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="font-serif font-bold text-4xl">
            {formatPrice(status.plan.amount, status.plan.currency)}
          </span>
          <span className="text-muted-foreground">/{status.plan.interval}</span>
        </div>
      </div>
      <div className="px-8 py-6">
        <ul className="space-y-3">
          {PLAN_FEATURES.map((f) => (
            <li key={f} className="flex items-center gap-3 text-sm">
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function GatedScreen({
  status,
  isOwner,
  onSubscribe,
  subscribing,
}: {
  status: BillingStatus;
  isOwner: boolean;
  onSubscribe: () => void;
  subscribing: boolean;
}) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="font-serif font-bold text-2xl">
            Your free trial has ended
          </h1>
          <p className="mt-2 text-muted-foreground">
            Subscribe to keep using Business OS and restore access for your team.
          </p>
        </div>
        <PlanCard status={status}>
          {isOwner ? (
            <Button
              className="w-full"
              size="lg"
              onClick={onSubscribe}
              disabled={subscribing}
            >
              {subscribing ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Subscribe now
                </>
              )}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground text-center">
              Ask an owner of your organization to subscribe to restore access.
            </p>
          )}
        </PlanCard>
      </div>
    </div>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-3 border-b last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function statusLabel(status: BillingStatus): string {
  switch (status.accessStatus) {
    case "free_domain":
      return "Included";
    case "active":
      return "Active";
    case "trialing":
      return "Free trial";
    case "past_due":
      return "Payment past due";
    case "canceled":
      return "Canceled";
    default:
      return status.accessStatus;
  }
}

function BillingContent({
  status,
  isOwner,
  onSubscribe,
  onManage,
  subscribing,
  managing,
}: {
  status: BillingStatus;
  isOwner: boolean;
  onSubscribe: () => void;
  onManage: () => void;
  subscribing: boolean;
  managing: boolean;
}) {
  const isFreeDomain = status.accessStatus === "free_domain";
  const hasSubscription = Boolean(status.subscription);
  const days = trialDaysLeft(status.trialEndsAt);
  const renewDate = formatDate(status.subscription?.currentPeriodEnd ?? null);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif font-bold text-3xl">Billing</h1>
        <p className="mt-1 text-muted-foreground">
          Manage your subscription and access.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-card shadow-sm p-6">
          <h2 className="font-serif font-semibold text-lg mb-2">
            Current status
          </h2>
          <div className="mt-2">
            <StatusRow label="Status" value={statusLabel(status)} />
            {status.accessStatus === "trialing" && days !== null && (
              <StatusRow
                label="Trial"
                value={
                  days > 0
                    ? `${days} ${days === 1 ? "day" : "days"} left`
                    : "Ended"
                }
              />
            )}
            {hasSubscription && (
              <StatusRow
                label={
                  status.subscription?.cancelAtPeriodEnd
                    ? "Access until"
                    : "Renews"
                }
                value={renewDate ?? "—"}
              />
            )}
          </div>

          {isFreeDomain && (
            <p className="mt-4 text-sm text-muted-foreground">
              Your organization has complimentary access. No subscription is
              required.
            </p>
          )}

          {!isFreeDomain && (
            <div className="mt-6 flex flex-col gap-3">
              {hasSubscription ? (
                isOwner ? (
                  <Button
                    variant="outline"
                    onClick={onManage}
                    disabled={managing}
                  >
                    {managing ? <Spinner className="h-4 w-4" /> : "Manage subscription"}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Only an owner can manage the subscription.
                  </p>
                )
              ) : isOwner ? (
                <Button onClick={onSubscribe} disabled={subscribing}>
                  {subscribing ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" /> Subscribe
                    </>
                  )}
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Ask an owner to subscribe to keep access after the trial.
                </p>
              )}
            </div>
          )}
        </div>

        {!isFreeDomain && <PlanCard status={status}>{null}</PlanCard>}
      </div>
    </div>
  );
}
