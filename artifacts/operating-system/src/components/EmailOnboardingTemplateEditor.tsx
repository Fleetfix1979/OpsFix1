import React, { useState, useEffect } from "react";
import { EmailOnboardingRevisionHistory, getGetEmailOnboardingTemplateRevisionsQueryKey } from "./EmailOnboardingRevisionHistory";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetEmailOnboardingTemplatesQueryKey,
  useGetEmailOnboardingTemplates,
  useSaveEmailOnboardingTemplate,
  useResetEmailOnboardingTemplate,
  usePreviewEmailOnboardingTemplate,
  EmailOnboardingTemplateStep,
  type EmailOnboardingTemplate,
  type EmailOnboardingTemplates,
  ApiError,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Eye, Info, Loader2, Save, Undo2, LayoutTemplate } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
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

const STEPS = [
  { id: EmailOnboardingTemplateStep.welcome, label: "Welcome" },
  { id: EmailOnboardingTemplateStep.day2, label: "Day 2" },
  { id: EmailOnboardingTemplateStep.day7, label: "Day 7" },
  { id: EmailOnboardingTemplateStep.day14, label: "Day 14" },
  { id: EmailOnboardingTemplateStep.day30, label: "Day 30" },
];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Please try again.";
}

type Draft = {
  subject: string;
  body: string;
  base: EmailOnboardingTemplate;
};
const draftFrom = (template: EmailOnboardingTemplate): Draft => ({
  subject: template.subject, body: template.body, base: template,
});

export default function EmailOnboardingTemplateEditor({ isOwner }: { isOwner: boolean }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const templatesQuery = useGetEmailOnboardingTemplates({
    query: {
      queryKey: getGetEmailOnboardingTemplatesQueryKey(),
      enabled: isOwner,
      staleTime: 30000,
      refetchOnMount: "always",
    },
  });

  const [activeStep, setActiveStep] = useState<EmailOnboardingTemplateStep>(EmailOnboardingTemplateStep.welcome);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [conflicts, setConflicts] = useState<Record<string, EmailOnboardingTemplate | undefined>>({});
  const [compareStep, setCompareStep] = useState<string | null>(null);
  
  const [showResetConfirm, setShowResetConfirm] = useState<EmailOnboardingTemplateStep | null>(null);
  const [resetRevision, setResetRevision] = useState(0);
  
  const [previewData, setPreviewData] = useState<{ html: string; text: string; subject: string } | null>(null);
  const [isPreviewStale, setIsPreviewStale] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<"html" | "text">("html");

  const updateCachedTemplate = (template: EmailOnboardingTemplate) => {
    queryClient.setQueryData<EmailOnboardingTemplates>(getGetEmailOnboardingTemplatesQueryKey(), old =>
      old ? { templates: old.templates.map(item => item.step === template.step ? template : item) } : old,
    );
    void queryClient.invalidateQueries({ queryKey: getGetEmailOnboardingTemplatesQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getGetEmailOnboardingTemplateRevisionsQueryKey(template.step) });
  };

  const clearConflict = (step: string) => {
    setConflicts(prev => ({ ...prev, [step]: undefined }));
    setCompareStep(null);
    saveMutation.reset();
    resetMutation.reset();
  };

  const handleConflict = (error: unknown): boolean => {
    if (!(error instanceof ApiError) || error.status !== 409) return false;
    const current = (error.data as { current?: EmailOnboardingTemplate } | null)?.current;
    if (!current) return false;
    setConflicts(prev => ({ ...prev, [current.step]: current }));
    setShowResetConfirm(null);
    // Do not replace the draft or its original revision on a rejected write.
    return true;
  };
  
  const saveMutation = useSaveEmailOnboardingTemplate({
    mutation: {
      onSuccess: (data) => {
        toast({ title: "Template saved" });
        setDrafts(prev => ({ ...prev, [data.step]: draftFrom(data) }));
        clearConflict(data.step);
        updateCachedTemplate(data);
      },
      onError: (error) => {
        if (handleConflict(error)) return;
        toast({ title: "Could not save template", variant: "destructive" });
      }
    }
  });

  const resetMutation = useResetEmailOnboardingTemplate({
    mutation: {
      onSuccess: (data) => {
        toast({ title: "Template reset to default" });
        updateCachedTemplate(data);
        setShowResetConfirm(null);
        setDrafts(prev => ({ ...prev, [data.step]: draftFrom(data) }));
        clearConflict(data.step);
        setPreviewData(null);
      },
      onError: (error) => {
        if (handleConflict(error)) return;
        toast({ title: "Could not reset template", variant: "destructive" });
      }
    }
  });

  const previewMutation = usePreviewEmailOnboardingTemplate({
    mutation: {
      onSuccess: (data) => {
        setPreviewData(data);
        setIsPreviewStale(false);
      },
      onError: () => {
        toast({ title: "Could not generate preview", variant: "destructive" });
      }
    }
  });

  // Refresh untouched drafts from other sessions without replacing local edits.
  useEffect(() => {
    if (!templatesQuery.data) return;
    const incoming = templatesQuery.data.templates;
    setDrafts(prev => {
      const next = { ...prev };
      let changed = false;
      for (const t of incoming) {
        const draft = next[t.step];
        if (!conflicts[t.step] && (!draft || (draft.subject === draft.base.subject && draft.body === draft.base.body))) {
          next[t.step] = draftFrom(t);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [templatesQuery.data, conflicts]);

  if (!isOwner) return null;

  const currentServerTemplate = templatesQuery.data?.templates.find(t => t.step === activeStep);
  const currentDraft = drafts[activeStep];
  const conflict = conflicts[activeStep];
  if (!templatesQuery.isLoading && !templatesQuery.isError && !currentDraft) return null;
  const displayedDraft = currentDraft || { subject: "", body: "" };
  
  const isDirty = currentServerTemplate 
    ? (currentServerTemplate.subject !== displayedDraft.subject || currentServerTemplate.body !== displayedDraft.body)
    : false;

  const handleDraftChange = (field: 'subject' | 'body', value: string) => {
    if (!currentDraft) return;
    setDrafts(prev => ({
      ...prev,
      [activeStep]: {
        ...prev[activeStep],
        [field]: value
      }
    }));
    if (previewData && !isPreviewStale) {
      setIsPreviewStale(true);
    }
    saveMutation.reset();
    previewMutation.reset();
  };

  const handlePreview = () => {
    if (!currentDraft.subject || !currentDraft.body) return;
    setPreviewData(null);
    previewMutation.mutate({ 
      step: activeStep, 
      data: { subject: currentDraft.subject, body: currentDraft.body } 
    });
  };

  const handleSave = () => {
    if (!currentDraft?.subject || !currentDraft.body || conflict) return;
    saveMutation.mutate({ 
      step: activeStep, 
      data: { subject: currentDraft.subject, body: currentDraft.body, expectedRevision: currentDraft.base.revision } 
    });
  };

  const handleReset = () => {
    setResetRevision(currentDraft.base.revision);
    setShowResetConfirm(activeStep);
  };

  return (
    <Card className="mt-8" data-testid="card-email-templates">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <LayoutTemplate className="h-5 w-5 text-primary" />
          Email templates
        </CardTitle>
        <CardDescription>
          Customize the onboarding emails sent to your team. 
          Saves and resets affect future enrollments only. Existing queued, provider-scheduled,
          and retry emails keep their original content. This editor does not send emails,
          add recipients, or change who is eligible for the sequence.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {templatesQuery.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading templates...
          </div>
        ) : templatesQuery.isError ? (
          <div className="flex items-start gap-2 text-sm text-destructive py-4">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>Could not load email templates. Refresh and try again.</span>
            <Button variant="outline" size="sm" onClick={() => void templatesQuery.refetch()}>Try again</Button>
          </div>
        ) : (
          <div className="space-y-6">
            <Tabs 
              value={activeStep} 
              onValueChange={(val) => {
                setActiveStep(val as EmailOnboardingTemplateStep);
                setPreviewData(null);
                setIsPreviewStale(false);
              }}
            >
              <TabsList className="mb-4 flex-wrap h-auto">
                {STEPS.map((step) => {
                  const srv = templatesQuery.data?.templates.find(t => t.step === step.id);
                  const drf = drafts[step.id];
                  const dirty = srv && drf && (srv.subject !== drf.subject || srv.body !== drf.body);
                  return (
                    <TabsTrigger key={step.id} value={step.id} className="relative" disabled={previewMutation.isPending || saveMutation.isPending || resetMutation.isPending}>
                      {step.label}
                      {dirty && (
                        <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-primary" />
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>

            {conflict && (
              <div role="alert" className="space-y-3 rounded-md border border-amber-500 p-4" data-testid="template-conflict">
                <p className="font-medium">Another owner changed this template.</p>
                <p className="text-sm">Your draft is still here. Compare it with the saved version, or reload the saved version and discard your draft.</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setCompareStep(activeStep)}>Compare versions</Button>
                  <Button variant="outline" onClick={() => {
                    setDrafts(prev => ({ ...prev, [activeStep]: draftFrom(conflict) }));
                    updateCachedTemplate(conflict);
                    clearConflict(activeStep);
                    setPreviewData(null);
                  }}>Reload saved version (discard draft)</Button>
                </div>
                {compareStep === activeStep && (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      {[{ title: "Your draft", value: currentDraft }, { title: `Saved version (revision ${conflict.revision})`, value: conflict }].map(({ title, value }) => (
                        <div key={title} className="min-w-0 space-y-2">
                          <h4 className="text-sm font-semibold">{title}</h4>
                          <p className="break-words text-sm">{value.subject}</p>
                          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-muted p-3 text-xs">{value.body}</pre>
                        </div>
                      ))}
                    </div>
                    <Button variant="secondary" onClick={() => {
                      setDrafts(prev => ({ ...prev, [activeStep]: { ...prev[activeStep], base: conflict } }));
                      updateCachedTemplate(conflict);
                      clearConflict(activeStep);
                    }}>Keep my draft and continue editing</Button>
                    <p className="text-xs text-muted-foreground">Nothing is saved yet. Merge any changes into your draft, then save. A newer change will be checked again.</p>
                  </>
                )}
              </div>
            )}

            <div className="grid lg:grid-cols-2 gap-8">
              {/* Editor Column */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Edit message</h3>
                  {currentServerTemplate?.isCustom && (
                    <Badge variant="secondary" className="text-xs">Customized</Badge>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="email-template-subject" className="text-sm font-medium">Subject</label>
                  <Input 
                    id="email-template-subject"
                    value={currentDraft.subject}
                    onChange={(e) => handleDraftChange('subject', e.target.value)}
                    maxLength={200}
                    placeholder="Enter email subject"
                    disabled={previewMutation.isPending || saveMutation.isPending || resetMutation.isPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="email-template-body" className="flex flex-wrap gap-1 items-center justify-between text-sm font-medium">
                    Body
                    <span className="text-xs text-muted-foreground font-normal">Tokens: {'{{email}}'}, {'{{signupUrl}}'}, {'{{signInUrl}}'}, {'{{extensionUrl}}'}, {'{{feedbackUrl}}'}</span>
                  </label>
                  <Textarea 
                    id="email-template-body"
                    value={currentDraft.body}
                    onChange={(e) => handleDraftChange('body', e.target.value)}
                    maxLength={12000}
                    rows={12}
                    className="font-mono text-sm resize-y"
                    placeholder="Enter email body (plain text only)"
                    disabled={previewMutation.isPending || saveMutation.isPending || resetMutation.isPending}
                  />
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground bg-muted/40 p-2 rounded-md border border-border/50">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Plain text only; HTML is not rendered. Sign-in/get-started, extension-guide, feedback, and email opt-out links are protected and added automatically.</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button 
                    onClick={handlePreview} 
                    variant="secondary"
                    disabled={previewMutation.isPending || saveMutation.isPending || resetMutation.isPending || !currentDraft.subject.trim() || !currentDraft.body.trim()}
                  >
                    {previewMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Eye className="h-4 w-4 mr-2" />
                    )}
                    Generate preview
                  </Button>
                  
                  <Button 
                    onClick={handleSave} 
                    disabled={!!conflict || previewMutation.isPending || resetMutation.isPending || saveMutation.isPending || !isDirty || !currentDraft.subject.trim() || !currentDraft.body.trim()}
                  >
                    {saveMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save changes
                  </Button>
                  
                  {(currentServerTemplate?.isCustom || isDirty) && (
                    <Button 
                      variant="ghost" 
                      onClick={handleReset}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={!!conflict || previewMutation.isPending || resetMutation.isPending || saveMutation.isPending}
                    >
                      <Undo2 className="h-4 w-4 mr-2" />
                      Reset to default
                    </Button>
                  )}
                </div>
                {!conflict && (saveMutation.error || resetMutation.error || previewMutation.error) && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage(saveMutation.error || resetMutation.error || previewMutation.error)}
                  </p>
                )}
                <EmailOnboardingRevisionHistory
                  key={activeStep}
                  step={activeStep}
                  expectedRevision={currentDraft?.base.revision ?? 0}
                  onConflict={handleConflict}
                  disabled={!!conflict || saveMutation.isPending || resetMutation.isPending || previewMutation.isPending}
                  onRestore={template => {
                    updateCachedTemplate(template);
                    setDrafts(prev => ({ ...prev, [template.step]: draftFrom(template) }));
                    clearConflict(template.step);
                    setPreviewData(null);
                    toast({ title: "Revision restored for future enrollments" });
                  }}
                />
              </div>

              {/* Preview Column */}
              <div className="space-y-4">
                <h3 className="font-semibold text-sm flex items-center justify-between">
                  <span>Preview <span className="text-muted-foreground font-normal ml-1">(new.teammate@example.com)</span></span>
                </h3>

                <div className="border rounded-md bg-white text-foreground overflow-hidden flex flex-col h-[500px]">
                  {!previewData ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
                      <LayoutTemplate className="h-10 w-10 mb-4 opacity-20" />
                      <p className="text-sm">Click "Generate preview" to see how this email will look.</p>
                    </div>
                  ) : (
                    <>
                      <div className="border-b px-4 py-3 bg-muted/20">
                        <div className="text-xs font-semibold text-muted-foreground mb-1">SUBJECT</div>
                        <div className="text-sm">{previewData.subject}</div>
                      </div>
                      
                      <div className="flex border-b bg-muted/10">
                        <button
                          className={`flex-1 py-2 text-xs font-medium ${previewFormat === 'html' ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                          onClick={() => setPreviewFormat('html')}
                        >
                          HTML
                        </button>
                        <button
                          className={`flex-1 py-2 text-xs font-medium ${previewFormat === 'text' ? 'border-b-2 border-primary text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                          onClick={() => setPreviewFormat('text')}
                        >
                          Plain Text
                        </button>
                      </div>

                      <div className="flex-1 min-h-0 relative bg-white">
                        {isPreviewStale && (
                          <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex flex-col items-center justify-center">
                            <span className="bg-background text-foreground text-sm font-medium px-4 py-2 rounded-md shadow-sm border">
                              Draft changed. Generate preview again.
                            </span>
                          </div>
                        )}
                        
                        {previewFormat === 'html' ? (
                          <iframe 
                            srcDoc={`<meta name="referrer" content="no-referrer"><style>a{pointer-events:none}body{overflow-wrap:anywhere}</style>${previewData.html}`}
                            className="w-full h-full border-0" 
                            title="Email HTML Preview"
                            sandbox=""
                          />
                        ) : (
                          <div className="p-4 overflow-auto h-full text-sm font-mono whitespace-pre-wrap">
                            {previewData.text}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      <AlertDialog
        open={showResetConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !resetMutation.isPending) setShowResetConfirm(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset template?</AlertDialogTitle>
            <AlertDialogDescription>
              This restores the system default for the {STEPS.find(s => s.id === showResetConfirm)?.label} template. Saved copy remains available in revision history. Future enrollments will receive the default message; existing messages and provider schedules are unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={resetMutation.isPending || showResetConfirm === null}
              onClick={(event) => {
                event.preventDefault();
                if (showResetConfirm) {
                  resetMutation.mutate({ step: showResetConfirm, data: { expectedRevision: resetRevision } });
                }
              }}
            >
              {resetMutation.isPending ? "Resetting..." : "Reset to default"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
