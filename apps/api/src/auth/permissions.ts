import type { Role } from "@prisma/client";

/* ──────────────────────────────────────────────────────────────────────────
 * Permission catalogue — the single source of truth for what exists and how it
 * is described in the "Roles & permissions" panel.
 * ────────────────────────────────────────────────────────────────────────── */
export const PERMISSION_CATALOGUE = [
  {
    group: "Events",
    items: [
      { key: "events:read", label: "View events" },
      { key: "events:create", label: "Create events" },
      { key: "events:update", label: "Edit events" },
      { key: "events:delete", label: "Delete events" },
      { key: "events:checkin", label: "Check in to events" },
      { key: "events:proof:verify", label: "Verify proof of work" },
    ],
  },
  {
    group: "Impact",
    items: [
      { key: "impact:read", label: "View own impact" },
      { key: "impact:read:all", label: "View club-wide impact" },
      { key: "impact:log", label: "Submit own activity for approval" },
      { key: "impact:record", label: "Record and review members' impact" },
      { key: "impact:certificate:issue", label: "Issue certificates" },
    ],
  },
  {
    group: "Members",
    items: [
      { key: "members:read", label: "Open the Members area" },
      { key: "members:directory", label: "See the full member directory" },
      { key: "members:approve", label: "Approve or reject applications" },
      { key: "members:create", label: "Add members directly" },
      { key: "members:manage", label: "Manage members" },
    ],
  },
  {
    group: "Inventory",
    items: [
      { key: "inventory:read", label: "View equipment" },
      { key: "inventory:checkout", label: "Request equipment" },
      { key: "inventory:approve", label: "Approve equipment requests" },
      { key: "inventory:manage", label: "Add and remove equipment" },
    ],
  },
  {
    group: "Incidents",
    items: [
      { key: "incidents:read", label: "View incidents" },
      { key: "incidents:create", label: "Report incidents" },
      { key: "incidents:resolve", label: "Resolve incidents" },
    ],
  },
  {
    group: "Swap shop & learning",
    items: [
      { key: "swap:read", label: "Browse the swap shop" },
      { key: "swap:create", label: "List and request swap items" },
      { key: "learning:read", label: "Read learning guides" },
      { key: "learning:manage", label: "Add and edit learning guides" },
    ],
  },
  {
    group: "Finance",
    items: [
      { key: "finance:read", label: "View finance" },
      { key: "finance:manage", label: "Record income and expenses" },
      { key: "finance:approve", label: "Approve expenses" },
      { key: "donations:read", label: "View donations" },
    ],
  },
  {
    group: "Website",
    items: [
      { key: "projects:manage", label: "Publish and edit public projects" },
      { key: "announcements:manage", label: "Publish site notices" },
      { key: "blog:write", label: "Write and publish blog stories" },
      { key: "petitions:manage", label: "Manage petitions" },
      { key: "notifications:send", label: "Send notifications and emails to members" },
    ],
  },
  {
    group: "System",
    items: [
      { key: "admin:users:manage", label: "Manage user accounts" },
      { key: "admin:roles:manage", label: "Manage roles and permissions" },
      { key: "admin:audit:read", label: "View the audit log" },
      { key: "admin:settings:manage", label: "Manage system settings" },
    ],
  },
] as const;

export type Permission =
  (typeof PERMISSION_CATALOGUE)[number]["items"][number]["key"];

export const PERMISSIONS: Permission[] = [];
for (const g of PERMISSION_CATALOGUE) {
  for (const i of g.items) PERMISSIONS.push(i.key);
}
const VALID = new Set<string>(PERMISSIONS);
export const isPermission = (v: string): v is Permission => VALID.has(v);

/* ──────────────────────────────────────────────────────────────────────────
 * Built-in defaults. The ICT Manager can change what each role can do from the
 * panel; only the differences from this table are stored in the database.
 * ────────────────────────────────────────────────────────────────────────── */
export const ROLE_DEFAULTS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "events:read","events:create","events:update","events:delete","events:checkin","events:proof:verify",
    "impact:read","impact:read:all","impact:log","impact:record","impact:certificate:issue",
    "members:read","members:directory","members:approve","members:create","members:manage",
    "inventory:read","inventory:checkout","inventory:approve","inventory:manage",
    "incidents:read","incidents:create","incidents:resolve",
    "swap:read","swap:create","learning:read","learning:manage",
    "finance:read","finance:manage","finance:approve","donations:read",
    "admin:users:manage","admin:audit:read",
    "petitions:manage","notifications:send",
  ],
  OPERATIONS_ADMIN: [
    "events:read","events:create","events:update","events:delete","events:checkin","events:proof:verify",
    "impact:read","impact:read:all","impact:record","impact:certificate:issue",
    "members:read","members:directory","members:approve","members:create",
    "inventory:read","inventory:checkout","inventory:approve","inventory:manage",
    "incidents:read","incidents:create","incidents:resolve",
    "swap:read","learning:read","learning:manage","petitions:manage","notifications:send",
  ],
  FINANCE_ADMIN: [
    "events:read","impact:read","impact:read:all","members:read","members:directory",
    "inventory:read","inventory:approve",
    "finance:read","finance:manage","finance:approve","donations:read",
  ],
  // Retired ("Field Officer"): no longer offered or assigned. Kept only because the database enum still has it.
  TEAM_LEAD: [
    "events:read","events:checkin","impact:read","impact:log",
    "members:read","inventory:read","incidents:create",
    "swap:read","swap:create","learning:read",
  ],
  // Deputy of the Chairperson: a little less (no deleting events, no certificates, no admin, no recording money).
  VICE_CHAIRPERSON: [
    "events:read","events:create","events:update","events:checkin","events:proof:verify",
    "impact:read","impact:read:all","impact:log","impact:record",
    "members:read","members:directory","members:approve",
    "inventory:read","inventory:checkout","inventory:approve",
    "incidents:read","incidents:create","incidents:resolve",
    "swap:read","swap:create","learning:read",
    "finance:read","finance:approve",
  ],
  // Supports the Secretary: a little less (cannot approve members or manage inventory and learning).
  ASSISTANT_SECRETARY: [
    "events:read","events:create","events:update","events:checkin",
    "impact:read","impact:read:all","impact:log","impact:record",
    "members:read","members:directory",
    "inventory:read","inventory:checkout",
    "incidents:read","incidents:create",
    "swap:read","swap:create","learning:read",
  ],
  // Monitors programmes and represents members. Finance and member approvals can be granted by the ICT Manager.
  COMMITTEE_MEMBER: [
    "events:read","events:checkin","impact:read","impact:read:all","impact:log",
    "members:read","members:directory","inventory:read",
    "incidents:read","incidents:create",
    "swap:read","swap:create","learning:read",
  ],
  MEMBER: [
    "events:read","events:checkin","impact:read","impact:log",
    "members:read","inventory:read","incidents:create",
    "swap:read","swap:create","learning:read",
  ],
  ICT_MANAGER: [
    "events:read","events:create","events:update","events:delete",
    "impact:read","members:read","members:directory","members:approve",
    "swap:read","learning:read","learning:manage",
    "projects:manage","announcements:manage","blog:write","notifications:send",
    "admin:users:manage","admin:roles:manage","admin:audit:read","admin:settings:manage",
  ],
};

/** Roles that no longer exist in the organisation. They stay in the database enum but are hidden everywhere. */
export const RETIRED_ROLES: Role[] = ["TEAM_LEAD"];

export const ROLE_LIST = (Object.keys(ROLE_DEFAULTS) as Role[]).filter((r) => !RETIRED_ROLES.includes(r));

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Chairperson / CEO",
  OPERATIONS_ADMIN: "Secretary",
  FINANCE_ADMIN: "Treasurer",
  TEAM_LEAD: "Field Officer (retired)",
  MEMBER: "Member / Volunteer",
  ICT_MANAGER: "ICT Manager",
  VICE_CHAIRPERSON: "Vice-Chairperson",
  ASSISTANT_SECRETARY: "Assistant Secretary",
  COMMITTEE_MEMBER: "Committee Member",
};

/**
 * Permissions that can never be taken away from a role. This stops anyone from
 * locking the organisation out of the panel that manages access.
 */
export const LOCKED: Partial<Record<Role, Permission[]>> = {
  ICT_MANAGER: ["admin:roles:manage", "admin:users:manage"],
  SUPER_ADMIN: ["admin:users:manage"],
};

export const isLocked = (role: Role, p: Permission): boolean =>
  (LOCKED[role] ?? []).includes(p);

/* ──────────────────────────────────────────────────────────────────────────
 * Live overrides (loaded from the database by PermissionsRegistry).
 * ────────────────────────────────────────────────────────────────────────── */
type Override = { granted: Set<Permission>; revoked: Set<Permission> };
const overrides = new Map<Role, Override>();
const effective = new Map<Role, Permission[]>();

export function applyOverrides(
  rows: { role: Role; permission: string; granted: boolean }[],
): void {
  overrides.clear();
  effective.clear();
  for (const r of rows) {
    if (!isPermission(r.permission)) continue; // ignore stale names
    let o = overrides.get(r.role);
    if (!o) {
      o = { granted: new Set(), revoked: new Set() };
      overrides.set(r.role, o);
    }
    (r.granted ? o.granted : o.revoked).add(r.permission);
  }
}

export function defaultPermissionsFor(role: Role): Permission[] {
  return [...(ROLE_DEFAULTS[role] ?? [])];
}

export function permissionsFor(role: Role | undefined | null): Permission[] {
  if (!role) return [];
  const cached = effective.get(role);
  if (cached) return cached;

  const base = new Set<Permission>(ROLE_DEFAULTS[role] ?? []);
  const o = overrides.get(role);
  if (o) {
    o.granted.forEach((p) => base.add(p));
    o.revoked.forEach((p) => base.delete(p));
  }
  for (const p of LOCKED[role] ?? []) base.add(p);

  const list = [...base];
  effective.set(role, list);
  return list;
}
