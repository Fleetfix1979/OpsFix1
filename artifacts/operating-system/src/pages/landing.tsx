import React from "react";
import { Link } from "wouter";
import {
  LayoutDashboard,
  Library,
  Scale,
  BookOpen,
  Compass,
  Sparkles,
  ArrowRight,
} from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const features = [
  {
    icon: LayoutDashboard,
    title: "The Basics",
    body: "Five positions, one arrow each: Sales, Parts, Technicians, Leadership, Managers — with the Command Center as the audited index behind them.",
  },
  {
    icon: Library,
    title: "Knowledge Base",
    body: "Every standard, SOP, and playbook in one searchable place.",
  },
  {
    icon: Scale,
    title: "Accountability",
    body: "Clear roles, owners, and KPIs so nothing falls through the cracks.",
  },
  {
    icon: Sparkles,
    title: "Ask the Playbook",
    body: "An assistant grounded in your own standards — answers, not guesses.",
  },
  {
    icon: BookOpen,
    title: "Playbooks & SOPs",
    body: "Document the way work gets done and keep your team aligned.",
  },
  {
    icon: Compass,
    title: "Compass",
    body: "Mission, vision, values, and goals to keep everyone pointed north.",
  },
];

export default function Landing() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="h-16 border-b bg-card/60 backdrop-blur">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="font-serif font-bold text-xl tracking-tight">
            OpsFix
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="text-sm font-medium px-4 py-2 rounded-md hover:bg-muted transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="text-sm font-medium px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground mb-6">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          The operating system for your business
        </div>
        <h1 className="text-4xl md:text-6xl font-serif font-bold tracking-tight max-w-3xl mx-auto">
          Run your whole company from one place
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
          Standards, playbooks, accountability, and an assistant that actually
          knows how your team works. Set up your workspace in minutes.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
          >
            Start free trial <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md border font-medium hover:bg-muted transition-colors"
          >
            Sign in
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          10-day free trial &middot; No credit card required
        </p>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-24">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border bg-card p-6 text-left"
            >
              <div className="rounded-xl bg-primary/10 p-2.5 w-fit">
                <f.icon className="h-6 w-6 text-primary" strokeWidth={1.75} />
              </div>
              <h3 className="mt-4 font-serif font-bold text-lg">{f.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-muted-foreground">
          <div className="font-serif font-bold text-foreground">OpsFix</div>
          <div className="flex items-center gap-4">
            <a href={`${basePath}/sign-in`} className="hover:text-foreground">
              Sign in
            </a>
            <a href={`${basePath}/sign-up`} className="hover:text-foreground">
              Get started
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
