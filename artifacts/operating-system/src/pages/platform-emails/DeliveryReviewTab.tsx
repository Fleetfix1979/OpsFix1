import { useState } from "react";
import { usePlatformDeliveries, useReconcileDelivery, useRetryDelivery, useDeliveryAlerts, Delivery } from "@/hooks/use-platform-email";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCw, RotateCcw, AlertTriangle, CheckCircle2, History } from "lucide-react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";

export function DeliveryReviewTab() {
  const [cursor, setCursor] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  // Keep the selected IDs stable when alerts refresh or are acknowledged.
  const [focusedIds, setFocusedIds] = useState<number[] | null>(null);
  const { alerts, acknowledge } = useDeliveryAlerts();
  
  const { data, isLoading, isError, error, isRefetching, refetch } = usePlatformDeliveries(cursor, focusedIds);

  const focusDeliveries = (ids: number[] | null) => {
    setFocusedIds(ids ? [...ids] : null);
    setCursor(null);
    setHistory([]);
  };
  
  const handleNextPage = () => {
    if (data?.nextCursor) {
      setHistory((prev) => [...prev, cursor || 0]);
      setCursor(data.nextCursor);
    }
  };

  const handlePrevPage = () => {
    setHistory((prev) => {
      const newHistory = [...prev];
      const prevCursor = newHistory.pop();
      setCursor(prevCursor === 0 ? null : (prevCursor || null));
      return newHistory;
    });
  };

  if (isLoading && !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Delivery Review</CardTitle>
          <CardDescription>Monitor, reconcile, and recover platform email deliveries.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-destructive flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Failed to Load Deliveries
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{error?.message || "An unknown error occurred."}</p>
          <Button variant="outline" onClick={() => refetch()}>Try again</Button>
          {focusedIds && <Button variant="outline" onClick={() => focusDeliveries(null)}>Show all deliveries</Button>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle>Delivery Review</CardTitle>
          <CardDescription>
            Monitor, reconcile, and recover platform email deliveries.
          </CardDescription>
        </div>
        {isRefetching && (
          <div className="flex items-center text-xs text-muted-foreground">
            <RefreshCw className="mr-2 h-3 w-3 animate-spin" />
            Updating...
          </div>
        )}
      </CardHeader>
      <CardContent>
        {alerts.isError ? (
          <div className="mb-4 rounded-md border border-destructive/50 p-4 text-sm" role="status">
            Delivery alerts could not be loaded.
            <Button variant="outline" size="sm" className="ml-3" onClick={() => alerts.refetch()}>Try again</Button>
          </div>
        ) : alerts.data && alerts.data.count > 0 ? (
          <div className="mb-4 rounded-md border border-amber-500/50 bg-amber-500/5 p-4 space-y-2" role="status">
            <p className="font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              {alerts.data.count} {alerts.data.count === 1 ? "delivery needs" : "deliveries need"} attention
            </p>
            <p className="text-sm text-muted-foreground">
              Unresolved or failed jobs, or deliveries more than 24 hours overdue, across all pages.
              {alerts.data.oldestAt && ` Oldest attempt or schedule: ${format(new Date(alerts.data.oldestAt), "MMM d, yyyy, h:mm a")}.`}
            </p>
            <p className="text-xs text-muted-foreground break-words">
              Delivery IDs: {alerts.data.jobIds.join(", ")}{alerts.data.count > 100 ? " (oldest 100 shown)" : ""}.
            </p>
            <p className="text-sm text-muted-foreground">
              Acknowledging silences these jobs for all platform admins. It does not resolve, retry, or send email.
              Jobs remain available in the review list and new jobs still alert.
            </p>
            <Button variant="outline" size="sm" disabled={acknowledge.isPending}
              onClick={() => acknowledge.mutate(alerts.data!.jobIds)}>
              {acknowledge.isPending ? "Acknowledging..." : `Acknowledge ${alerts.data.jobIds.length} shown`}
            </Button>
            {acknowledge.isError && <p className="text-sm text-destructive">Acknowledgement failed. Please try again.</p>}
          </div>
        ) : alerts.data ? (
          <p className="mb-4 text-sm text-muted-foreground">No unacknowledged delivery alerts. Acknowledged jobs may still need review.</p>
        ) : null}
        {alerts.data && alerts.data.jobIds.length > 0 && (
          <Button variant="outline" className="mb-4" onClick={() => focusDeliveries(alerts.data!.jobIds)}>
            Review {alerts.data.jobIds.length} alerted deliveries
          </Button>
        )}
        {focusedIds && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border p-3">
            <p className="text-sm">Reviewing {focusedIds.length} selected alert IDs. Opening this view does not acknowledge or resend them. This selection stays visible after acknowledgement.</p>
            <Button variant="outline" size="sm" onClick={() => focusDeliveries(null)}>Show all deliveries</Button>
          </div>
        )}
        {data?.deliveries.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <p className="text-lg font-medium">No deliveries found</p>
            <p className="text-sm">There are no delivery records matching this query.</p>
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[80px]">ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Acceptance</TableHead>
                  <TableHead>Reconciliation</TableHead>
                  <TableHead>Schedule / Attempts</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.deliveries.map((delivery) => (
                  <DeliveryRow key={delivery.id} delivery={delivery} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data && (
          <div className="mt-4 flex items-center justify-between px-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={history.length === 0}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={!data.nextCursor}
            >
              Next
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DeliveryRow({ delivery }: { delivery: Delivery }) {
  const reconcile = useReconcileDelivery();
  const retry = useRetryDelivery();
  
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isRetryOpen, setIsRetryOpen] = useState(false);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'sent': return <Badge variant="default" className="bg-green-500 hover:bg-green-600 dark:bg-green-600 dark:hover:bg-green-700">Sent</Badge>;
      case 'failed': return <Badge variant="destructive">Failed</Badge>;
      case 'scheduled': return <Badge variant="secondary">Scheduled</Badge>;
      case 'cancelled': return <Badge variant="outline">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getAcceptanceBadge = (acceptance: string) => {
    switch (acceptance) {
      case 'accepted': return <Badge variant="default" className="bg-emerald-500 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-700">Accepted</Badge>;
      case 'not_accepted': return <Badge variant="destructive">Not Accepted</Badge>;
      case 'ambiguous': return <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-700 hover:bg-yellow-500/30 dark:bg-yellow-500/20 dark:text-yellow-400">Ambiguous</Badge>;
      default: return <Badge variant="outline" className="text-muted-foreground">Unknown</Badge>;
    }
  };

  const getReconciliationBadge = (recon: string) => {
    if (recon === 'not_checked') return <span className="text-muted-foreground">Not checked</span>;
    if (recon === 'sent') return <span className="text-green-600 dark:text-green-400 font-medium">Sent</span>;
    if (recon === 'failed') return <span className="text-destructive font-medium">Failed</span>;
    return <span className="capitalize">{recon.replace(/_/g, ' ')}</span>;
  };

  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{delivery.id}</TableCell>
      <TableCell>
        <div className="flex flex-col">
          <span className="font-medium capitalize">{delivery.kind.replace(/_/g, ' ')}</span>
          {delivery.announcementId && (
            <span className="text-xs text-muted-foreground">Ann. #{delivery.announcementId}</span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1 items-start">
          {getStatusBadge(delivery.status)}
          {delivery.failureCategory && (
            <span className="text-xs text-destructive truncate max-w-[120px] capitalize" title={delivery.failureCategory.replace(/_/g, ' ')}>
              {delivery.failureCategory.replace(/_/g, ' ')}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell>
        {getAcceptanceBadge(delivery.acceptance)}
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1 text-sm">
          {getReconciliationBadge(delivery.reconciliation)}
          {delivery.reconciledAt && (
            <span className="text-xs text-muted-foreground">
              {format(new Date(delivery.reconciledAt), "MMM d, h:mm a")}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-col text-sm">
          <span>{format(new Date(delivery.scheduledAt), "MMM d, h:mm a")}</span>
          <span className="text-xs text-muted-foreground">
            Attempts: {delivery.attempts}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-2">
          <Dialog open={isAuditOpen} onOpenChange={setIsAuditOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" title="View Audit Log" aria-label={`View Audit Log for Delivery ${delivery.id}`}>
                <History className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Audit Log: Delivery #{delivery.id}</DialogTitle>
                <DialogDescription>
                  History of state changes and actions.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                {delivery.audit.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No audit records found.</p>
                ) : (
                  <div className="space-y-4">
                    {delivery.audit.map((entry, i) => (
                      <div key={i} className="flex gap-3 text-sm border-l-2 border-primary/30 pl-3 py-1">
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">{entry.action.replace(/_/g, ' ')}</span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(entry.createdAt), "MMM d, h:mm:ss a")}
                            </span>
                          </div>
                          <p className="text-muted-foreground">{entry.outcome}</p>
                          {entry.confirmed && (
                            <Badge variant="outline" className="text-[10px] mt-1 uppercase tracking-wider">Confirmed</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => reconcile.mutate(delivery.id)}
                disabled={reconcile.isPending}
                aria-label={`Reconcile Delivery ${delivery.id}`}
              >
                <RefreshCw className={`h-4 w-4 ${reconcile.isPending ? 'animate-spin' : ''}`} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reconcile with Provider</TooltipContent>
          </Tooltip>

          <Dialog open={isRetryOpen} onOpenChange={setIsRetryOpen}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={!delivery.retryAllowed ? 0 : -1} className="inline-block cursor-help outline-none">
                  <Button 
                    variant="outline" 
                    size="icon" 
                    onClick={() => {
                      if (delivery.retryAllowed) setIsRetryOpen(true);
                    }}
                    disabled={!delivery.retryAllowed}
                    className={!delivery.retryAllowed ? "opacity-50 pointer-events-none" : "border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"}
                    aria-label={`Retry Delivery ${delivery.id}`}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">
                {delivery.retryAllowed ? "Retry Delivery" : (delivery.retryBlockedReason || "Retry not allowed")}
              </TooltipContent>
            </Tooltip>
            {delivery.retryAllowed && (
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="text-destructive flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    Confirm Safe Retry
                  </DialogTitle>
                  <DialogDescription>
                    You are about to retry delivery #{delivery.id}.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="bg-muted p-4 rounded-md text-sm border">
                    <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                      <li><span className="font-medium text-foreground">Provider ID:</span> {delivery.hasProviderId ? 'Present' : 'None'}</li>
                      <li><span className="font-medium text-foreground">Current Status:</span> <span className="capitalize">{delivery.status}</span></li>
                      <li><span className="font-medium text-foreground">Acceptance:</span> <span className="capitalize">{delivery.acceptance.replace(/_/g, ' ')}</span></li>
                      <li><span className="font-medium text-foreground">Reconciliation:</span> <span className="capitalize">{delivery.reconciliation.replace(/_/g, ' ')}</span></li>
                    </ul>
                  </div>
                  <div className="border-l-4 border-destructive pl-4 py-2 text-sm font-medium text-destructive">
                    <p>
                      The server will verify that this job did not reach the user and is still within the 23-hour safety window before queuing a safe retry.
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsRetryOpen(false)}>Cancel</Button>
                  <Button 
                    variant="destructive" 
                    onClick={() => {
                      retry.mutate(delivery.id, {
                        onSuccess: () => setIsRetryOpen(false)
                      });
                    }}
                    disabled={retry.isPending}
                  >
                    {retry.isPending ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Confirm Retry
                  </Button>
                </DialogFooter>
              </DialogContent>
            )}
          </Dialog>
        </div>
      </TableCell>
    </TableRow>
  );
}
