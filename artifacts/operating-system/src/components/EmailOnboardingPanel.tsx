import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetEmailOnboardingQueryKey,
  useGetEmailOnboarding,
  useRetryEmailOnboarding,
  useStopEmailOnboarding,
  type EmailOnboardingEnrollment,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  Clock3,
  MailCheck,
  RotateCcw,
  Square,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import EmailOnboardingTemplateEditor from "./EmailOnboardingTemplateEditor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface EmailOnboardingPanelProps {
  isOwner: boolean;
}

function formatStatus(status: string) {
  return status
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  const normalized = status.toLowerCase();
  if (normalized === "error" || normalized === "failed") return "destructive";
  if (normalized === "delivered" || normalized === "sent") return "default";
  if (normalized === "simulated") return "outline";
  return "secondary";
}

function stepLabel(step: string) {
  const normalized = step.toLowerCase().replace(/[_-]+/g, "");
  if (normalized === "welcome" || normalized === "day0") return "Welcome";
  if (/^day(2|7|14|30)$/.test(normalized)) {
    return `Day ${normalized.slice(3)} check-in`;
  }
  return formatStatus(step);
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function errorStatus(error: unknown) {
  return (error as { status?: number })?.status;
}

export default function EmailOnboardingPanel({
  isOwner,
}: EmailOnboardingPanelProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const editorRef = React.useRef<HTMLDivElement>(null);
  const [enrollmentToStop, setEnrollmentToStop] =
    React.useState<EmailOnboardingEnrollment | null>(null);

  const onboardingQuery = useGetEmailOnboarding({
    query: {
      enabled: isOwner,
      queryKey: getGetEmailOnboardingQueryKey(),
      // Provider state can change while this page is open, but polling is finite.
      refetchInterval: 15000,
      refetchOnMount: true,
    },
  });

  const refreshOnboarding = () =>
    queryClient.invalidateQueries({
      queryKey: getGetEmailOnboardingQueryKey(),
    });

  const stopMutation = useStopEmailOnboarding({
    mutation: {
      onSuccess: () => {
        setEnrollmentToStop(null);
        refreshOnboarding();
        toast({ title: "Check-ins stopped" });
      },
      onError: () => {
        toast({
          title: "Could not stop check-ins",
          description: "Refresh the panel and try again.",
          variant: "destructive",
        });
      },
    },
  });

  const retryMutation = useRetryEmailOnboarding({
    mutation: {
      onSuccess: () => {
        refreshOnboarding();
        toast({ title: "Message retry queued" });
      },
      onError: () => {
        toast({
          title: "Could not retry message",
          description: "Refresh the panel and try again.",
          variant: "destructive",
        });
      },
    },
  });

  if (!isOwner) return null;

  const response = onboardingQuery.data;

  return (
    <>
      <Card data-testid="card-email-onboarding">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <MailCheck className="h-5 w-5 text-primary" />
              Email onboarding
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              data-testid="button-edit-email-content"
            >
              Edit email content
            </Button>
          </div>
          <p
            className="text-sm text-muted-foreground"
            data-testid="text-email-onboarding-description"
          >
            Monitor automated welcomes and Day 2, 7, 14, and 30 check-ins.
            Provider statuses are shown as returned; simulated messages never
            leave the development environment.
          </p>
        </CardHeader>
        <CardContent>
          {onboardingQuery.isLoading ? (
            <div
              className="flex items-center gap-2 text-sm text-muted-foreground"
              data-testid="status-email-onboarding-loading"
            >
              <Clock3 className="h-4 w-4" />
              Loading email status...
            </div>
          ) : onboardingQuery.isError ? (
            <div
              className="flex items-start gap-2 text-sm text-destructive"
              data-testid="status-email-onboarding-error"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>
                {errorStatus(onboardingQuery.error) === 403
                  ? "Email onboarding is not available for this account."
                  : "Email onboarding status could not be loaded. Refresh and try again."}
              </span>
            </div>
          ) : response && !response.enabled ? (
            <div
              className="rounded-md border bg-muted/30 p-4 text-sm"
              data-testid="status-email-onboarding-disabled"
            >
              <div className="font-medium">Email onboarding is disabled</div>
              {response.reason && (
                <div
                  className="mt-1 text-muted-foreground"
                  data-testid="text-email-onboarding-disabled-reason"
                >
                  {response.reason}
                </div>
              )}
            </div>
          ) : response && response.enrollments.length === 0 ? (
            <div
              className="text-sm text-muted-foreground"
              data-testid="status-email-onboarding-empty"
            >
              No active email onboarding enrollments.
            </div>
          ) : (
            <div className="space-y-4" data-testid="list-email-enrollments">
              {response?.enrollments.map((enrollment) => (
                <div
                  key={enrollment.id}
                  className="rounded-md border p-4"
                  data-testid={`card-email-enrollment-${enrollment.id}`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div
                        className="font-medium truncate"
                        data-testid={`text-email-enrollment-email-${enrollment.id}`}
                      >
                        {enrollment.email}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Started {formatDate(enrollment.startedAt) ?? "Unknown"}
                      </div>
                    </div>
                    <Badge
                      variant={statusVariant(enrollment.status)}
                      data-testid={`status-email-enrollment-${enrollment.id}`}
                    >
                      {formatStatus(enrollment.status)}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`button-stop-email-enrollment-${enrollment.id}`}
                      disabled={stopMutation.isPending || retryMutation.isPending}
                      onClick={() => setEnrollmentToStop(enrollment)}
                    >
                      <Square className="h-3.5 w-3.5 mr-1.5" />
                      Stop check-ins
                    </Button>
                  </div>

                  <div className="mt-4 space-y-2">
                    {enrollment.messages.map((message) => {
                      const failed =
                        message.status.toLowerCase() === "error" ||
                        message.status.toLowerCase() === "failed" ||
                        Boolean(message.error);
                      return (
                        <div
                          key={message.id}
                          className="rounded-md bg-muted/40 px-3 py-2 text-sm"
                          data-testid={`row-email-message-${message.id}`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="font-medium"
                              data-testid={`text-email-message-step-${message.id}`}
                            >
                              {stepLabel(message.step)}
                            </span>
                            <Badge
                              variant={statusVariant(message.status)}
                              data-testid={`status-email-message-${message.id}`}
                            >
                              {formatStatus(message.status)}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              Provider status: {message.status}
                            </span>
                            {failed && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="ml-auto h-7"
                                data-testid={`button-retry-email-message-${message.id}`}
                                disabled={
                                  retryMutation.isPending ||
                                  stopMutation.isPending
                                }
                                onClick={() =>
                                  retryMutation.mutate({ id: enrollment.id })
                                }
                              >
                                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                Retry
                              </Button>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span
                              data-testid={`text-email-message-scheduled-${message.id}`}
                            >
                              Scheduled:{" "}
                              {formatDate(message.scheduledAt) ?? "Unknown"}
                            </span>
                            {message.sentAt && (
                              <span
                                data-testid={`text-email-message-sent-${message.id}`}
                              >
                                Sent: {formatDate(message.sentAt)}
                              </span>
                            )}
                          </div>
                          {message.error && (
                            <div
                              className="mt-1 flex items-start gap-1.5 text-xs text-destructive"
                              data-testid={`text-email-message-error-${message.id}`}
                            >
                              <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                              {message.error}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={enrollmentToStop !== null}
        onOpenChange={(open) => {
          if (!open && !stopMutation.isPending) setEnrollmentToStop(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stop email check-ins?</AlertDialogTitle>
            <AlertDialogDescription>
              {enrollmentToStop
                ? `Future onboarding messages for ${enrollmentToStop.email} will be stopped. Messages already sent will not be recalled.`
                : "Future onboarding messages will be stopped."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={stopMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-stop-email-enrollment"
              disabled={stopMutation.isPending || enrollmentToStop === null}
              onClick={() => {
                if (enrollmentToStop) {
                  stopMutation.mutate({ id: enrollmentToStop.id });
                }
              }}
            >
              {stopMutation.isPending ? "Stopping..." : "Stop check-ins"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div ref={editorRef}>
        <EmailOnboardingTemplateEditor isOwner={isOwner} />
      </div>
    </>
  );
}