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
  login: string;
  roles: AppRole[];
  keywords: string[];
}

export const appDirectory: AppListing[] = [
  {
    id: "service-truck-inventory",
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
];
