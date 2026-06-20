import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Scale,
  Search,
  Target,
  ClipboardCheck,
  Copy,
  Check,
  RotateCcw,
} from "lucide-react";

interface Phase {
  key: "discovery" | "expectation" | "accountability";
  label: string;
  icon: typeof Search;
  color: string;
  purpose: string;
  prompts: string[];
}

const PHASES: Phase[] = [
  {
    key: "discovery",
    label: "Discovery",
    icon: Search,
    color: "#2563eb",
    purpose:
      "Understand what actually happened before you react. Separate the facts from the story and find the real root cause.",
    prompts: [
      "What specifically happened, and what is the observable fact (not your assumption)?",
      "Does this person know what was expected of them? Was the standard ever made clear?",
      "Is this a skill gap (they can't) or a will gap (they won't)?",
      "Has this happened before, or is it the first time?",
    ],
  },
  {
    key: "expectation",
    label: "Expectation",
    icon: Target,
    color: "#d97706",
    purpose:
      "State the standard plainly. The person should leave with zero ambiguity about what good looks like and by when.",
    prompts: [
      "What is the exact standard or behavior you expect going forward?",
      "What does success look like, measured concretely (number, time, quality)?",
      "By when must this change be visible?",
      "What support or tools will you provide so they can meet it?",
    ],
  },
  {
    key: "accountability",
    label: "Accountability",
    icon: ClipboardCheck,
    color: "#0d9488",
    purpose:
      "Define how you will follow up and what happens next, so the conversation has teeth and a clear path.",
    prompts: [
      "How and when will you check that the expectation is being met?",
      "What is the positive outcome if they meet it?",
      "What is the documented consequence if the pattern continues?",
      "When is the follow-up conversation scheduled?",
    ],
  },
];

type Answers = Record<string, string>;

export default function Accountability() {
  const [person, setPerson] = useState("");
  const [situation, setSituation] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const [copied, setCopied] = useState(false);

  const setAnswer = (id: string, value: string) =>
    setAnswers((prev) => ({ ...prev, [id]: value }));

  const reset = () => {
    setPerson("");
    setSituation("");
    setAnswers({});
  };

  const buildSummary = () => {
    const lines: string[] = [];
    lines.push("ACCOUNTABILITY CONVERSATION PLAN");
    if (person) lines.push(`Team member: ${person}`);
    if (situation) lines.push(`Situation: ${situation}`);
    lines.push("");
    for (const phase of PHASES) {
      lines.push(phase.label.toUpperCase());
      phase.prompts.forEach((p, i) => {
        const a = answers[`${phase.key}-${i}`];
        if (a && a.trim()) {
          lines.push(`- ${p}`);
          lines.push(`  ${a.trim()}`);
        }
      });
      lines.push("");
    }
    return lines.join("\n").trim();
  };

  const copy = async () => {
    await navigator.clipboard.writeText(buildSummary());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold tracking-tight flex items-center gap-2">
          <Scale className="h-7 w-7 text-primary" /> Manager Accountability
        </h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Work a tough conversation through O&apos;Bryan&apos;s framework:{" "}
          <span className="font-medium">Discovery</span> &rarr;{" "}
          <span className="font-medium">Expectation</span> &rarr;{" "}
          <span className="font-medium">Accountability</span>. Move from reacting
          to coaching — find the root cause, set a clear standard, and define
          follow-through.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg font-serif">The situation</CardTitle>
        </CardHeader>
        <CardContent className="pt-5 grid md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Team member</label>
            <Input
              value={person}
              onChange={(e) => setPerson(e.target.value)}
              placeholder="Who is this about?"
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-sm font-medium">
              What prompted this conversation?
            </label>
            <Input
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              placeholder="e.g. Inspections consistently over board time"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-3 gap-4">
        {PHASES.map((phase, idx) => {
          const Icon = phase.icon;
          return (
            <Card key={phase.key} className="flex flex-col">
              <CardHeader className="pb-3 border-b">
                <div className="flex items-center gap-3">
                  <div
                    className="rounded-lg p-2 text-white"
                    style={{ backgroundColor: phase.color }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        Step {idx + 1}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg font-serif mt-1">
                      {phase.label}
                    </CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-4 flex-1">
                <p className="text-sm text-muted-foreground">{phase.purpose}</p>
                <div className="space-y-4">
                  {phase.prompts.map((prompt, i) => {
                    const id = `${phase.key}-${i}`;
                    return (
                      <div key={id} className="space-y-1.5">
                        <label className="text-sm font-medium block leading-snug">
                          {prompt}
                        </label>
                        <Textarea
                          value={answers[id] ?? ""}
                          onChange={(e) => setAnswer(id, e.target.value)}
                          placeholder="Your notes..."
                          className="min-h-[64px] resize-none text-sm"
                        />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={copy}>
          {copied ? (
            <Check className="mr-2 h-4 w-4" />
          ) : (
            <Copy className="mr-2 h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy conversation plan"}
        </Button>
        <Button variant="outline" onClick={reset}>
          <RotateCcw className="mr-2 h-4 w-4" /> Clear
        </Button>
      </div>
    </div>
  );
}
