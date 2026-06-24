import type { LucideIcon } from "lucide-react";
import { Truck, GraduationCap, Film } from "lucide-react";

export interface AppRole {
  name: string;
  description: string;
}

export interface AppListing {
  id: string;
  name: string;
  tagline: string;
  description: string;
  url: string;
  login?: string;
  roles: AppRole[];
  keywords: string[];
  icon?: LucideIcon;
}

export const appDirectory: AppListing[] = [
  {
    id: "service-truck-inventory",
    icon: Truck,
    name: "Service Truck Inventory",
    tagline: "Fleet & field-service inventory management",
    description:
      "Service Truck Inventory is a web app for field-service and fleet teams to track service trucks, the technicians assigned to each truck, and the parts/tools each truck carries. Admins manage the truck fleet (add/edit trucks, upload truck photos, assign technicians) and manage users with role-based access. Technicians view all trucks and can edit inventory when granted permission. Includes a fleet dashboard with totals and fleet-wide inventory search, a per-truck detail page with inline inventory editing, AI-powered inventory import from Google Drive photos (OpenAI vision auto-identifies item name, part number, description, and quantity), and clickable inventory photos with in-browser AI background removal.",
    url: "https://service-truck-inventory.replit.app/",
    login: "Google SSO",
    roles: [
      {
        name: "Admin",
        description: "Manage trucks, users, and permissions",
      },
      {
        name: "Technician",
        description: "View trucks; edit inventory if permitted",
      },
    ],
    keywords: [
      "service truck inventory",
      "fleet management",
      "field service",
      "truck inventory tracking",
      "parts inventory",
      "tools tracking",
      "technician assignment",
      "fleet dashboard",
      "inventory search",
      "truck management",
      "AI inventory import",
      "Google Drive photo import",
      "OpenAI vision",
      "image background removal",
      "part number lookup",
      "role-based access",
      "admin panel",
      "technician portal",
      "Google SSO login",
      "inventory management system",
      "parts catalog",
      "vehicle inventory",
      "service fleet",
      "mobile workforce",
      "equipment tracking",
    ],
  },
  {
    id: "shopcoach",
    icon: GraduationCap,
    name: "ShopCoach",
    tagline: "Technician training, apprentice to master",
    description:
      "ShopCoach fixes the training leak by automating each technician's path from apprentice to master. Team members work through gated daily lessons covering core values, safety, and their specialized track one step at a time, clearing safety prerequisites before advancing. Confidence-rated quizzes score points and surface blindspots — confident wrong answers get flagged so techs can sharpen weak spots fast — while a shop leaderboard and rewards keep the team motivated to keep climbing.",
    url: "https://shopcoach.pro/",
    login: "ShopCoach account",
    roles: [
      {
        name: "Technician",
        description:
          "Work gated daily lessons, clear safety prerequisites, and take confidence-rated quizzes to climb the leaderboard",
      },
      {
        name: "Shop Manager",
        description:
          "Track team certification progress and blindspots, and set shop rewards",
      },
    ],
    keywords: [
      "shopcoach",
      "technician training",
      "automotive training",
      "apprentice to master",
      "daily lessons",
      "gated lessons",
      "safety prerequisites",
      "certified skills",
      "confidence-rated quizzes",
      "skill gaps",
      "blindspots",
      "shop leaderboard",
      "rewards",
      "training leak",
      "onboarding",
      "professional development",
      "auto repair training",
      "technician certification",
      "learning management",
      "team training",
    ],
  },
  {
    id: "dual-video-merger",
    icon: Film,
    name: "Dual Video Merger",
    tagline: "Stitch two clips into one video",
    description:
      "Dual Video Merger seamlessly stitches two clips together into a single video. For each of the two slots you can paste a link to a video, upload a video file, or add an image slide, then merge them into one finished clip — handy for combining before/after footage, intros and walkthroughs, or a title slide with a video.",
    url: "https://trustvideo.replit.app/",
    roles: [
      {
        name: "Anyone",
        description:
          "Paste links or upload two clips (or an image slide) and merge them into a single video",
      },
    ],
    keywords: [
      "trustvideo",
      "dual video merger",
      "video merger",
      "merge videos",
      "stitch clips",
      "combine videos",
      "join videos",
      "video editing",
      "clip merger",
      "video upload",
      "image slide",
      "before and after video",
      "concatenate video",
      "video tool",
      "content creation",
    ],
  },
];
