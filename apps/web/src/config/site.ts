// apps/web/src/config/site.ts
/**
 * ME_CBO — Mosoriot Environmental Community-Based Organization
 * Single source of truth for identity, contact & navigation.
 */
/** The public address of the website (set NEXT_PUBLIC_SITE_URL on Vercel). No slash at the end. */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.mosoriotenvironmentalcbo.co.ke"
).replace(/\/+$/, "");

export const siteConfig = {
  name: "Mosoriot Environmental CBO",
  shortName: "ME_CBO",
  fullName: "Mosoriot Environmental Community-Based Organization",
  motto: "Caring for Creation, Sustaining Our Future",
  description:
    "Mosoriot Environmental CBO mobilizes, educates and empowers the Mosoriot community to conserve the environment, take climate action and build sustainable livelihoods and healthy communities.",
  contact: {
    address: "P.O. Box 30307, Mosoriot, Kenya",
    phone: "0741 835 028",
    phoneTel: "+254741835028",
    email: "mosoriotenvironmentalcbo@gmail.com",
    location: "Mosoriot, Nandi County, Kenya",
    physical: "Next to Cheptarit Polytechnic, near the Assistant County Commissioner's office, Mosoriot",
  },
  /**
   * Legal standing. Fill in `registrationNumber` and `registeredYear` from your
   * registration certificate; they only appear on the site once they are set.
   */
  registration: {
    status: "Registered community-based organisation under the County Government of Nandi",
    authority: "County Government of Nandi",
    registrationNumber: "DSD/29/154/02/252282",
    registeredYear: "15 September 2026",
  },
  /**
   * Your official pages. Paste the full web addresses here and they are given to Google
   * as the organisation's profiles, e.g. "https://www.facebook.com/yourpage".
   */
  social: [] as string[],
  colors: {
    forest: "#14532d",
    leaf: "#22c55e",
    earth: "#d97706",
  },
} as const;

export type NavItem = {
  label: string;
  href: string;
  icon: string; // lucide icon name
  requiresAuth?: boolean;
};

export const publicNav: NavItem[] = [
  { label: "Home", href: "/", icon: "Home" },
  { label: "About", href: "/about", icon: "Info" },
  { label: "Projects", href: "/projects", icon: "FolderKanban" },
  { label: "Events", href: "/community-events", icon: "CalendarDays" },
  { label: "Blog", href: "/blog", icon: "Newspaper" },
  { label: "Donate", href: "/donate", icon: "HeartHandshake" },
];

export const dashboardNav: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", requiresAuth: true },
  { label: "Events", href: "/events", icon: "CalendarDays", requiresAuth: true },
  { label: "Impact", href: "/impact", icon: "Leaf", requiresAuth: true },
  { label: "Members", href: "/members", icon: "Users", requiresAuth: true },
  { label: "Profile", href: "/profile", icon: "UserCircle", requiresAuth: true },
];
