import React, { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetEmailTemplates,
  useUpdateEmailTemplate,
  useResetEmailTemplate,
  usePreviewEmailTemplate,
  getGetEmailTemplatesQueryKey,
  type EmailTemplateStep,
} from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  AlertCircle,
  Check,
  History,
  LayoutTemplate,
  Save,
} from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";

const STEPS: EmailTemplateStep[] = ["welcome", "day2", "day7", "day14", "day30"];

function stepLabel(step: string) {
  if (step === "welcome") return "Welcome";
  if (step.startsWith("day")) return `Day ${step.slice(3)}`;
  return step;
}

interface EmailTemplateEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function EmailTemplateEditor({
  open,
  onOpenChange,
}: EmailTemplateEditorProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [activeStep, setActiveStep] = useState<EmailTemplateStep>("welcome");
  
  const { data: templatesResponse, isLoading, isError, refetch } = useGetEmailTemplates({
    query: {
      enabled: open,
      queryKey: getGetEmailTemplatesQueryKey(),
      staleTime: 0,
      refetchOnMount: "always",
    }
  });

  const templates = templatesResponse?.templates ?? [];
  const activeTemplate = templates.find(t => t.step === activeStep);
  
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftRevision, setDraftRevision] = useState(0);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewError, setPreviewError] = useState("");
  
  const initializedStep = useRef<string | null>(null);

  useEffect(() => {
    if (open && activeTemplate && initializedStep.current !== activeStep) {
      setDraftSubject(activeTemplate.subject);
      setDraftBody(activeTemplate.body);
      setDraftRevision(activeTemplate.revision);
      initializedStep.current = activeStep;
    }
  }, [open, activeTemplate, activeStep]);

  useEffect(() => {
    if (!open) {
      initializedStep.current = null;
      setActiveStep("welcome");
      setPendingTabSwitch(null);
      setPendingClose(false);
      setShowDiscardAlert(false);
      setShowRestoreAlert(false);
      setDraftSubject("");
      setDraftBody("");
      setPreviewHtml("");
    }
  }, [open]);
  
  const [pendingTabSwitch, setPendingTabSwitch] = useState<EmailTemplateStep | null>(null);
  const [pendingClose, setPendingClose] = useState(false);
  const [showDiscardAlert, setShowDiscardAlert] = useState(false);
  const [showRestoreAlert, setShowRestoreAlert] = useState(false);
  
  const updateMutation = useUpdateEmailTemplate();
  const resetMutation = useResetEmailTemplate();
  const previewMutation = usePreviewEmailTemplate();
  
  const isSaving = updateMutation.isPending;
  const isRestoring = resetMutation.isPending;
  const isPreviewLoading = previewMutation.isPending;

  const isDirty = activeTemplate 
    ? draftSubject !== activeTemplate.subject || draftBody !== activeTemplate.body 
    : false;

  const handleOpenChange = (newOpen: boolean) => {
    if (isSaving || isRestoring) return;
    if (!newOpen) {
      if (isDirty) {
        setPendingClose(true);
        setShowDiscardAlert(true);
      } else {
        onOpenChange(false);
      }
    } else {
      onOpenChange(true);
    }
  };

  const handleTabChange = (value: string) => {
    if (isSaving || isRestoring || value === activeStep) return;
    const nextStep = value as EmailTemplateStep;
    if (isDirty) {
      setPendingTabSwitch(nextStep);
      setShowDiscardAlert(true);
    } else {
      setActiveStep(nextStep);
    }
  };

  const confirmDiscard = () => {
    setShowDiscardAlert(false);
    if (pendingClose) {
      onOpenChange(false);
      setPendingClose(false);
    } else if (pendingTabSwitch) {
      setActiveStep(pendingTabSwitch);
      initializedStep.current = null;
      setPendingTabSwitch(null);
    }
  };

  const cancelDiscard = () => {
    setShowDiscardAlert(false);
    setPendingClose(false);
    setPendingTabSwitch(null);
  };

  const handleSave = () => {
    if (!activeTemplate) return;
    updateMutation.mutate(
      { step: activeStep, data: { subject: draftSubject, body: draftBody, expectedRevision: draftRevision } },
      {
        onSuccess: (updatedTemplate) => {
          setDraftSubject(updatedTemplate.subject);
          setDraftBody(updatedTemplate.body);
          setDraftRevision(updatedTemplate.revision);
          queryClient.setQueryData(getGetEmailTemplatesQueryKey(), (old: any) => {
            if (!old) return old;
            return {
              ...old,
              templates: old.templates.map((t: any) => 
                t.step === activeStep ? updatedTemplate : t
              )
            };
          });
          toast({ title: "Template saved" });
        },
        onError: (error) => {
          toast({ title: "Failed to save", description: error instanceof Error ? error.message : "Your draft has been preserved.", variant: "destructive" });
        }
      }
    );
  };

  const confirmRestore = () => {
    resetMutation.mutate(
      { step: activeStep, data: { expectedRevision: draftRevision } },
      {
        onSuccess: (resetTemplate) => {
          queryClient.setQueryData(getGetEmailTemplatesQueryKey(), (old: any) => {
            if (!old) return old;
            return {
              ...old,
              templates: old.templates.map((t: any) => 
                t.step === activeStep ? resetTemplate : t
              )
            };
          });
          setDraftSubject(resetTemplate.subject);
          setDraftBody(resetTemplate.body);
          setDraftRevision(resetTemplate.revision);
          setShowRestoreAlert(false);
          toast({ title: "Template restored to default" });
        },
        onError: (error) => {
          toast({ title: "Failed to restore", description: error instanceof Error ? error.message : "Your draft has been preserved.", variant: "destructive" });
          setShowRestoreAlert(false);
        }
      }
    );
  };

  const previewFnRef = useRef(previewMutation.mutate);
  previewFnRef.current = previewMutation.mutate;

  useEffect(() => {
    if (!open || !activeTemplate || initializedStep.current !== activeStep) return;
    let cancelled = false;
    setPreviewError("");
    if (draftSubject === activeTemplate.subject && draftBody === activeTemplate.body) {
      setPreviewHtml(activeTemplate.previewHtml);
      return;
    }

    setPreviewHtml("");
    const handler = setTimeout(() => {
      previewFnRef.current(
        { step: activeStep, data: { subject: draftSubject, body: draftBody } },
        {
          onSuccess: (res) => { if (!cancelled) setPreviewHtml(res.html); },
          onError: () => {
            if (!cancelled) setPreviewError("Preview unavailable. Check that the subject and message are not empty and try editing again.");
          },
        }
      );
    }, 500);
    return () => { cancelled = true; clearTimeout(handler); };
  }, [open, activeStep, draftSubject, draftBody, activeTemplate]);


  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-6xl h-[90vh] flex flex-col p-0 gap-0 overflow-hidden [&>button]:z-20">
          <DialogHeader className="pl-6 pr-12 py-4 border-b shrink-0 bg-background">
            <DialogTitle className="flex items-center gap-2">
              <LayoutTemplate className="h-5 w-5 text-primary" />
              Edit email content
            </DialogTitle>
            <DialogDescription>
              Customize onboarding emails. Edits affect future enrollments only. Required unsubscribe and organization links are appended automatically. Preview never sends mail.
            </DialogDescription>
          </DialogHeader>
          
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-muted-foreground gap-4">
               <Spinner className="h-6 w-6 text-primary" />
               <p>Loading templates...</p>
            </div>
          ) : isError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-destructive gap-2">
               <AlertCircle className="h-6 w-6" />
               <p>Failed to load email templates. Please try again.</p>
               <Button variant="outline" onClick={() => refetch()}>Try again</Button>
            </div>
          ) : (
            <div className="flex-1 flex min-h-0">
              <Tabs
                value={activeStep}
                onValueChange={handleTabChange}
                orientation="vertical"
                className="flex-1 flex flex-col md:flex-row min-w-0 min-h-0"
              >
                <div className="w-full md:w-48 border-b md:border-r bg-muted/20 p-2 md:p-4 shrink-0 overflow-x-auto">
                  <TabsList className="flex md:flex-col h-auto bg-transparent p-0 gap-1 w-max md:w-full">
                    {STEPS.map((step) => {
                      const t = templates.find((x) => x.step === step);
                      return (
                        <TabsTrigger
                          key={step}
                          value={step}
                          disabled={isSaving || isRestoring}
                          className="w-full justify-start text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
                        >
                          <div className="flex flex-col items-start gap-1">
                            <span>{stepLabel(step)}</span>
                            {t?.isCustomized && (
                              <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">Customized</Badge>
                            )}
                          </div>
                        </TabsTrigger>
                      );
                    })}
                  </TabsList>
                </div>
                
                <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-y-auto">
                  <div className="flex-1 grid md:grid-cols-2 min-h-0">
                    <div className="flex flex-col border-r min-h-[400px] md:min-h-0">
                      <div className="p-4 border-b flex items-center justify-between bg-muted/10 shrink-0">
                        <h3 className="font-semibold text-lg">{stepLabel(activeStep)} Email</h3>
                        {activeTemplate?.isCustomized && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-muted-foreground hover:text-foreground h-8"
                            onClick={() => setShowRestoreAlert(true)}
                            disabled={isRestoring || isSaving}
                          >
                            <History className="h-4 w-4 mr-1.5" />
                            Restore default
                          </Button>
                        )}
                      </div>
                      
                      <ScrollArea className="flex-1 p-4">
                        <div className="space-y-6">
                          <div className="space-y-2">
                            <Label htmlFor="subject">Subject line</Label>
                            <Input
                              id="subject"
                              value={draftSubject}
                              onChange={(e) => setDraftSubject(e.target.value)}
                              placeholder="e.g., Welcome to the team!"
                              disabled={isSaving || isRestoring}
                            />
                          </div>
                          
                          <div className="space-y-2 flex flex-col h-full">
                            <Label htmlFor="body">Email body (plain text)</Label>
                            <Textarea
                              id="body"
                              value={draftBody}
                              onChange={(e) => setDraftBody(e.target.value)}
                              placeholder="Write your email content here..."
                              className="min-h-[300px] resize-y font-mono text-sm"
                              disabled={isSaving || isRestoring}
                            />
                            <p className="text-xs text-muted-foreground mt-2">
                              Your signature, organization details, and unsubscribe links are automatically appended.
                            </p>
                          </div>
                        </div>
                      </ScrollArea>
                      
                      <div className="p-4 border-t bg-muted/10 shrink-0 flex items-center justify-between">
                        <div className="text-sm text-muted-foreground">
                          {isDirty ? (
                            <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-500">
                              <AlertCircle className="h-4 w-4" />
                              Unsaved changes
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5">
                              <Check className="h-4 w-4 text-emerald-600" />
                              Saved
                            </span>
                          )}
                        </div>
                        <Button 
                          onClick={handleSave} 
                          disabled={!isDirty || !draftSubject.trim() || !draftBody.trim() || isSaving || isRestoring}
                        >
                          {isSaving && <Spinner className="mr-2 h-4 w-4" />}
                          <Save className="h-4 w-4 mr-2" />
                          Save changes
                        </Button>
                      </div>
                    </div>
                    
                    <div className="flex flex-col min-h-[360px] md:min-h-0 bg-white">
                      <div className="p-4 border-b bg-muted/10 shrink-0 flex items-center justify-between">
                        <h3 className="font-semibold text-lg text-foreground">Preview</h3>
                        {isPreviewLoading && <Spinner className="h-4 w-4 text-muted-foreground" />}
                      </div>
                      {previewError && <p role="alert" className="p-4 text-sm text-destructive">{previewError}</p>}
                      <div className="flex-1 bg-white relative">
                        <iframe
                          srcDoc={previewHtml}
                          className="absolute inset-0 w-full h-full border-0"
                          sandbox=""
                          title="Email Preview"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={showDiscardAlert} onOpenChange={setShowDiscardAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved edits to the current email template. If you proceed, your changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDiscard}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmDiscard}
            >
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showRestoreAlert} onOpenChange={setShowRestoreAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore default template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will overwrite your current customizations with the system default template for this step. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRestoring}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={confirmRestore}
              disabled={isRestoring}
            >
              {isRestoring ? "Restoring..." : "Restore default"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
