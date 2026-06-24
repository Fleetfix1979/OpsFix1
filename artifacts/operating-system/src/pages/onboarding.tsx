import React, { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetOnboarding,
  useSubmitOnboardingBasics,
  useSubmitOnboardingPositions,
  useGenerateOnboarding,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import type {
  OnboardingState,
  OnboardingQuestion,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Plus, Trash2, Sparkles, ArrowRight, Check } from "lucide-react";

const STEP_LABELS = ["Basics", "Your business", "Each role", "Generate"];

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="h-16 border-b bg-card flex items-center px-6 shrink-0">
        <div className="font-serif font-bold text-xl tracking-tight">
          OpsFix
        </div>
        <div className="ml-3 text-sm text-muted-foreground">Setup</div>
      </header>
      <div className="flex-1 overflow-auto">
        <div className="max-w-3xl mx-auto w-full px-6 py-10">{children}</div>
      </div>
    </div>
  );
}

function StepHeader({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const active = n === step;
        const done = n < step;
        return (
          <React.Fragment key={label}>
            <div className="flex items-center gap-2">
              <div
                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold ${
                  done
                    ? "bg-primary text-primary-foreground"
                    : active
                      ? "bg-primary/15 text-primary border border-primary/30"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : n}
              </div>
              <span
                className={`text-sm ${active ? "font-medium" : "text-muted-foreground"} hidden sm:inline`}
              >
                {label}
              </span>
            </div>
            {n < STEP_LABELS.length && (
              <div className="h-px flex-1 bg-border min-w-4" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// Answers support multiple selections. We store them as newline-delimited text
// inside the existing string answer field (options are single-line phrases, so
// newline is a safe separator). Any line that is not one of the provided
// options is treated as the free-text "Other" answer.
function splitAnswer(value: string): string[] {
  return value ? value.split("\n").filter((l) => l.length > 0) : [];
}

function QuestionField({
  question,
  value,
  onChange,
}: {
  question: OnboardingQuestion;
  value: string;
  onChange: (value: string) => void;
}) {
  const options = question.options ?? [];
  const hasOptions = options.length > 0;

  const lines = splitAnswer(value);
  const selected = lines.filter((l) => options.includes(l));
  const custom = lines.filter((l) => !options.includes(l)).join("\n");
  const hasCustom = custom.length > 0;

  // Track whether the "Other" free-text box is revealed. It stays open while a
  // custom answer is present (e.g. an AI pre-fill that didn't match an option).
  const [showOther, setShowOther] = useState(hasCustom);

  if (!hasOptions) {
    return (
      <div className="space-y-2">
        <label className="font-medium text-sm">{question.question}</label>
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-24"
        />
      </div>
    );
  }

  // Rebuild the stored value from selected options + the custom answer, keeping
  // options first so order is stable.
  const commit = (nextSelected: string[], nextCustom: string) => {
    const parts = [...nextSelected];
    if (nextCustom.trim()) parts.push(nextCustom.trim());
    onChange(parts.join("\n"));
  };

  const toggle = (opt: string) => {
    const next = selected.includes(opt)
      ? selected.filter((o) => o !== opt)
      : [...selected, opt];
    commit(next, custom);
  };

  return (
    <div className="space-y-2">
      <label className="font-medium text-sm">{question.question}</label>
      <p className="text-xs text-muted-foreground">Select all that apply.</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isSelected = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={isSelected}
              onClick={() => toggle(opt)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                isSelected
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-muted border-border"
              }`}
            >
              {opt}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={showOther || hasCustom}
          onClick={() => setShowOther((s) => !s)}
          className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
            showOther || hasCustom
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-background hover:bg-muted border-border"
          }`}
        >
          Other
        </button>
      </div>
      {(showOther || hasCustom) && (
        <Input
          autoFocus
          value={custom}
          placeholder="Type your own answer"
          onChange={(e) => commit(selected, e.target.value)}
        />
      )}
    </div>
  );
}

function QuestionFields({
  questions,
  values,
  onChange,
}: {
  questions: OnboardingQuestion[];
  values: Record<string, string>;
  onChange: (id: string, value: string) => void;
}) {
  return (
    <div className="space-y-5">
      {questions.map((q) => (
        <QuestionField
          key={q.id}
          question={q}
          value={values[q.id] ?? ""}
          onChange={(value) => onChange(q.id, value)}
        />
      ))}
    </div>
  );
}

function WaitingForOwner() {
  return (
    <Shell>
      <div className="text-center py-20">
        <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-6">
          <Sparkles className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-serif font-bold tracking-tight">
          Your workspace is being set up
        </h1>
        <p className="text-muted-foreground mt-3 max-w-md mx-auto">
          The owner of your organization is completing the guided setup. Once
          it is done, your operating system will appear here.
        </p>
      </div>
    </Shell>
  );
}

export default function Onboarding({ role }: { role: string }) {
  const { data, isLoading } = useGetOnboarding();

  if (isLoading) {
    return (
      <Shell>
        <Skeleton className="h-8 w-48 mb-8" />
        <Skeleton className="h-64 w-full" />
      </Shell>
    );
  }

  if (role !== "owner") {
    return <WaitingForOwner />;
  }

  return <Wizard initial={data} />;
}

function Wizard({ initial }: { initial?: OnboardingState }) {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<number>(initial?.step ?? 1);
  const [industry, setIndustry] = useState(initial?.industry ?? "");
  const [companyName, setCompanyName] = useState(initial?.companyName ?? "");
  const [size, setSize] = useState(initial?.size ?? "");
  const [website, setWebsite] = useState(initial?.website ?? "");

  const [questions, setQuestions] = useState<OnboardingQuestion[]>(
    initial?.questions ?? [],
  );
  const [answers, setAnswers] = useState<Record<string, string>>(
    initial?.answers ?? {},
  );

  const [positions, setPositions] = useState<string[]>(
    initial?.positions?.length
      ? initial.positions.map((p) => p.title)
      : [""],
  );
  const [roleQuestions, setRoleQuestions] = useState<
    Record<string, OnboardingQuestion[]>
  >(initial?.roleQuestions ?? {});
  const [roleAnswers, setRoleAnswers] = useState<Record<string, string>>(
    initial?.roleAnswers ?? {},
  );

  const [error, setError] = useState<string | null>(null);

  const basics = useSubmitOnboardingBasics();
  const submitPositions = useSubmitOnboardingPositions();
  const generate = useGenerateOnboarding();

  const [positionTitles, setPositionTitles] = useState<Record<string, string>>(
    () =>
      (initial?.positions ?? []).reduce<Record<string, string>>((acc, p) => {
        acc[p.id] = p.title;
        return acc;
      }, {}),
  );

  const handleBasics = async () => {
    setError(null);
    if (!industry.trim()) {
      setError("Tell us your industry to continue.");
      return;
    }
    try {
      const state = await basics.mutateAsync({
        data: { industry, companyName, size, website },
      });
      setQuestions(state.questions);
      setAnswers(state.answers ?? {});
      if (state.positions?.length) {
        setPositions(state.positions.map((p) => p.title));
      }
      setStep(2);
    } catch {
      setError("Could not generate questions. Please try again.");
    }
  };

  const handlePositions = async () => {
    setError(null);
    const cleaned = positions.map((p) => p.trim()).filter(Boolean);
    if (cleaned.length === 0) {
      setError("List at least one position in your company.");
      return;
    }
    try {
      const state = await submitPositions.mutateAsync({
        data: { answers, positions: cleaned },
      });
      setRoleQuestions(state.roleQuestions ?? {});
      setRoleAnswers(state.roleAnswers ?? {});
      setPositionTitles(
        (state.positions ?? []).reduce<Record<string, string>>((acc, p) => {
          acc[p.id] = p.title;
          return acc;
        }, {}),
      );
      setStep(3);
    } catch {
      setError("Could not generate role questions. Please try again.");
    }
  };

  const handleGenerate = async () => {
    setError(null);
    try {
      await generate.mutateAsync({ data: { roleAnswers } });
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      queryClient.clear();
      setLocation("/");
    } catch {
      setError("Generation failed. Please try again.");
    }
  };

  if (generate.isPending) {
    return (
      <Shell>
        <div className="text-center py-20">
          <Spinner className="mx-auto h-8 w-8 text-primary" />
          <h1 className="text-2xl font-serif font-bold tracking-tight mt-6">
            Building your operating system
          </h1>
          <p className="text-muted-foreground mt-3 max-w-md mx-auto">
            We are generating your roles, playbooks, meeting rhythm, core
            values, and knowledge base. This can take a minute.
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <StepHeader step={step} />

      {error && (
        <div className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight">
              Let us build your operating system
            </h1>
            <p className="text-muted-foreground mt-2">
              Start with the basics. We will tailor everything that follows to
              your business.
            </p>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="font-medium text-sm">
                What industry are you in?
              </label>
              <Input
                placeholder="e.g. Auto repair, dental practice, marketing agency"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="font-medium text-sm">Company name</label>
              <Input
                placeholder="Your company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="font-medium text-sm">
                Company website{" "}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </label>
              <Input
                placeholder="e.g. www.yourcompany.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                We will read your site to pre-fill the next steps. You can
                review and change every answer.
              </p>
            </div>
            <div className="space-y-2">
              <label className="font-medium text-sm">
                Roughly how many people work here?
              </label>
              <Input
                placeholder="e.g. 12"
                value={size}
                onChange={(e) => setSize(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={handleBasics} disabled={basics.isPending}>
              {basics.isPending ? (
                <Spinner className="mr-2 h-4 w-4" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              Continue
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight">
              Tell us about your business
            </h1>
            <p className="text-muted-foreground mt-2">
              Your answers shape the playbooks, roles, and contingency plans we
              create.
            </p>
          </div>

          <QuestionFields
            questions={questions}
            values={answers}
            onChange={(id, value) =>
              setAnswers((prev) => ({ ...prev, [id]: value }))
            }
          />

          <div className="space-y-3">
            <div>
              <h2 className="font-serif font-semibold text-lg">
                Positions in your company
              </h2>
              <p className="text-muted-foreground text-sm mt-1">
                List the roles people hold. We will ask a few questions about
                each one next.
              </p>
            </div>
            {positions.map((pos, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  placeholder="e.g. Service Advisor"
                  value={pos}
                  onChange={(e) => {
                    const next = [...positions];
                    next[i] = e.target.value;
                    setPositions(next);
                  }}
                />
                {positions.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setPositions(positions.filter((_, idx) => idx !== i))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPositions([...positions, ""])}
            >
              <Plus className="mr-2 h-4 w-4" /> Add position
            </Button>
          </div>

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(1)}>
              Back
            </Button>
            <Button
              onClick={handlePositions}
              disabled={submitPositions.isPending}
            >
              {submitPositions.isPending ? (
                <Spinner className="mr-2 h-4 w-4" />
              ) : (
                <ArrowRight className="mr-2 h-4 w-4" />
              )}
              Continue
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-8">
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight">
              A little about each role
            </h1>
            <p className="text-muted-foreground mt-2">
              These details let us write accurate responsibilities, KPIs, and
              SOPs for every position.
            </p>
          </div>

          {Object.entries(roleQuestions).map(([posId, qs]) => (
            <div key={posId} className="space-y-4 border-l-2 border-primary/30 pl-5">
              <h2 className="font-serif font-semibold text-lg">
                {positionTitles[posId] ?? "Role"}
              </h2>
              <QuestionFields
                questions={qs}
                values={roleAnswers}
                onChange={(id, value) =>
                  setRoleAnswers((prev) => ({ ...prev, [id]: value }))
                }
              />
            </div>
          ))}

          {Object.keys(roleQuestions).length === 0 && (
            <p className="text-muted-foreground">
              No role questions were generated. You can continue.
            </p>
          )}

          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setStep(2)}>
              Back
            </Button>
            <Button onClick={handleGenerate} disabled={generate.isPending}>
              <Sparkles className="mr-2 h-4 w-4" />
              Generate my operating system
            </Button>
          </div>
        </div>
      )}
    </Shell>
  );
}
