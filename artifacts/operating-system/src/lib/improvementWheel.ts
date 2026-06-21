import {
  Target,
  ClipboardList,
  Brain,
  TrendingUp,
  Users,
  Settings,
  CalendarDays,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";

export type WheelSegmentKey =
  | "vision"
  | "memos"
  | "knowledge"
  | "performance"
  | "team"
  | "workflows"
  | "meetings"
  | "values";

export interface WheelSegment {
  key: WheelSegmentKey;
  /** Display order label shown on the wheel (01..08). */
  index: string;
  label: string;
  blurb: string;
  icon: LucideIcon;
}

/**
 * The eight pillars of the Continuous Improvement wheel. Order is clockwise
 * starting from the top segment (01). Each segment maps a role's group-scoped
 * content from the existing modules onto one slice of the wheel.
 */
export const WHEEL_SEGMENTS: WheelSegment[] = [
  {
    key: "vision",
    index: "01",
    label: "Company Vision",
    blurb: "Why we exist and where we are headed.",
    icon: Target,
  },
  {
    key: "memos",
    index: "02",
    label: "Memo System",
    blurb: "The latest directives and announcements.",
    icon: ClipboardList,
  },
  {
    key: "knowledge",
    index: "03",
    label: "Books Library",
    blurb: "Standards, SOPs and references for your role.",
    icon: Brain,
  },
  {
    key: "performance",
    index: "04",
    label: "Performance",
    blurb: "How your success is measured.",
    icon: TrendingUp,
  },
  {
    key: "team",
    index: "05",
    label: "Role Library",
    blurb: "Who you work with and report to.",
    icon: Users,
  },
  {
    key: "workflows",
    index: "06",
    label: "Workflow Processes",
    blurb: "The step-by-step processes you run.",
    icon: Settings,
  },
  {
    key: "meetings",
    index: "07",
    label: "Meeting Rhythm",
    blurb: "The cadence that keeps us aligned.",
    icon: CalendarDays,
  },
  {
    key: "values",
    index: "08",
    label: "Company Values",
    blurb: "The standard and where we keep improving.",
    icon: Lightbulb,
  },
];
