import type { LucideIcon } from "lucide-react";
import {
  Truck,
  GraduationCap,
  Film,
  Wrench,
  NotebookPen,
  Route,
  ReceiptText,
  PackageSearch,
  Boxes,
  Calculator,
} from "lucide-react";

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
  {
    id: "mobilefix",
    icon: Wrench,
    name: "MobileFix",
    tagline: "AI operating system for emergency diesel repair",
    description:
      "MobileFix is mobile diesel repair done right — an AI-powered operating system for emergency roadside response. When a rig is down on the side of the highway, every minute counts, so MobileFix connects dispatch, technicians, and fleet managers in a single intelligent hub with AI-powered job management to get rigs back on the road fast.",
    url: "https://mobilefix.replit.app/",
    login: "MobileFix account",
    roles: [
      {
        name: "Dispatch",
        description: "Coordinate emergency jobs and route the right tech",
      },
      {
        name: "Technician",
        description: "Manage assigned roadside repair jobs from the field",
      },
      {
        name: "Fleet manager",
        description: "Track downed rigs and repair status across the fleet",
      },
    ],
    keywords: [
      "mobilefix",
      "mobile diesel repair",
      "emergency repair",
      "roadside repair",
      "diesel mechanic",
      "fleet repair",
      "dispatch",
      "job management",
      "AI operating system",
      "emergency response",
      "truck repair",
      "rig repair",
      "field service",
      "technician dispatch",
      "downtime",
    ],
  },
  {
    id: "notefix",
    icon: NotebookPen,
    name: "NoteFix",
    tagline: "Rough shop notes into customer-ready writeups",
    description:
      "NoteFix is built for automotive service: it turns rough, greasy shorthand shop notes into polished, customer-ready writeups instantly. Paste in fast technician notes and NoteFix returns a perfectly formatted Concern, Cause, and Correction ready for the service advisor — so the team stops wasting time rewriting shorthand and gets from grease to professional in seconds.",
    url: "https://asset-manager-sean905.replit.app/",
    login: "NoteFix account",
    roles: [
      {
        name: "Technician",
        description: "Paste rough shop notes to format instantly",
      },
      {
        name: "Service advisor",
        description: "Get clean Concern, Cause, and Correction writeups",
      },
    ],
    keywords: [
      "notefix",
      "shop notes",
      "service writeup",
      "concern cause correction",
      "automotive service",
      "service advisor",
      "technician notes",
      "repair order notes",
      "AI writeup",
      "customer ready notes",
      "note formatting",
      "ro notes",
      "auto repair",
      "documentation",
      "writeups",
    ],
  },
  {
    id: "fleetfix-field-sales",
    icon: Route,
    name: "Field Sales Portal",
    tagline: "Accounts, routes, and quotes for field reps",
    description:
      "The Field Sales Portal (O'Bryan Repair Solutions) is the field-sales companion for reps on the road. Sign in to access your accounts, plan and run your routes, and build quotes — keeping account details, route stops, and pricing in one place so reps can sell and follow up from the field.",
    url: "https://fleetfix.repair/",
    login: "Field sales account",
    roles: [
      {
        name: "Field sales rep",
        description: "Access accounts, routes, and quotes on the road",
      },
    ],
    keywords: [
      "fleetfix",
      "field sales portal",
      "field sales",
      "sales rep",
      "accounts",
      "routes",
      "quotes",
      "route planning",
      "outside sales",
      "obryan repair solutions",
      "crm",
      "sales territory",
      "quoting",
      "field rep",
      "sales portal",
    ],
  },
  {
    id: "filefix-obryan-hub",
    icon: ReceiptText,
    name: "O'Bryan Hub (FileFix)",
    tagline: "The digital job spike for receipts & invoices",
    description:
      "O'Bryan Hub is the digital job spike: snap photos of parts receipts and upload customer invoices, and the hub automatically reads, classifies, and bundles related paperwork together for every job. AI extraction pulls invoice numbers, vendor names, dates, and amounts with no manual data entry, job bundling matches each vendor receipt to its customer invoice by PO number, and access is restricted to obryanautorepair.com staff accounts so shop data stays secure and private.",
    url: "https://filefix.co/",
    login: "obryanautorepair.com staff account",
    roles: [
      {
        name: "Shop staff",
        description:
          "Upload receipts and invoices; view bundled paperwork per job",
      },
    ],
    keywords: [
      "filefix",
      "obryan hub",
      "digital job spike",
      "parts receipts",
      "customer invoices",
      "AI extraction",
      "invoice scanning",
      "receipt capture",
      "job bundling",
      "PO matching",
      "paperwork",
      "document management",
      "accounts payable",
      "vendor receipts",
      "internal tool",
    ],
  },
  {
    id: "partsfix",
    icon: PackageSearch,
    name: "PartsFix",
    tagline: "Find waste in your parts room inventory",
    description:
      "PartsFix surfaces waste hiding in your parts room inventory — overstock, dead and obsolete parts, duplicates, and slow movers tying up cash on the shelf — so shops can spot what to trim and keep the parts room lean.",
    url: "https://partsfix.solutions/",
    login: "PartsFix account",
    roles: [
      {
        name: "Parts manager",
        description: "Spot overstock, dead stock, and waste to clear",
      },
    ],
    keywords: [
      "partsfix",
      "parts room",
      "parts inventory",
      "inventory waste",
      "dead stock",
      "obsolete parts",
      "overstock",
      "slow movers",
      "inventory optimization",
      "stock analysis",
      "parts management",
      "shrinkage",
      "carrying cost",
      "lean inventory",
      "parts department",
    ],
  },
  {
    id: "shopfind",
    icon: Boxes,
    name: "ShopFind",
    tagline: "Find any part in seconds",
    description:
      "ShopFind gives your shop one place to track every part, every bin, and every stock level so techs stop hunting and start fixing. From the parts counter to the back office it covers fast 10-second part lookups, an admin portal with secure controls, and bulk import to load your catalog — and it works with any shop size.",
    url: "https://my-parts-finder.replit.app/",
    login: "ShopFind account",
    roles: [
      {
        name: "Technician",
        description: "Look up parts, bins, and stock levels in seconds",
      },
      {
        name: "Admin",
        description: "Manage inventory and bulk import via the admin portal",
      },
    ],
    keywords: [
      "shopfind",
      "find any part",
      "part lookup",
      "parts finder",
      "bin location",
      "stock levels",
      "parts tracking",
      "inventory",
      "parts counter",
      "bulk import",
      "admin portal",
      "shop inventory",
      "part search",
      "parts catalog",
      "stockroom",
    ],
  },
  {
    id: "repair-optimizer",
    icon: Calculator,
    name: "Repair Optimizer",
    tagline: "Build cost options to present to clients",
    description:
      "Repair Optimizer helps the shop put together clear cost options for the client. Instead of a single take-it-or-leave-it price, it lays out repair pricing choices so customers can compare options and pick the one that fits their budget — making it easier for advisors to present and close the work.",
    url: "https://repair-optimizer.replit.app/",
    login: "Repair Optimizer account",
    roles: [
      {
        name: "Service advisor",
        description: "Build and present cost options to the client",
      },
    ],
    keywords: [
      "repair optimizer",
      "cost options",
      "pricing options",
      "client pricing",
      "repair estimate",
      "estimates",
      "quotes",
      "good better best",
      "service pricing",
      "customer options",
      "price comparison",
      "repair quotes",
      "advisor tool",
      "estimating",
      "ticket builder",
    ],
  },
];
