/**
 * Frontend RBAC mirror of the NestJS backend permission matrix.
 * Defense-in-depth ONLY — the API enforces the same rules server-side.
 *
 * These are the BUILT-IN defaults. The ICT Manager can change what each role may
 * do from "Roles & permissions"; the live list comes from GET /access/me and is
 * used by the usePermissions() hook. This file is the fallback until it loads.
 */
export type Role =
  | "SUPER_ADMIN"
  | "OPERATIONS_ADMIN"
  | "FINANCE_ADMIN"
  | "TEAM_LEAD"
  | "MEMBER"
  | "ICT_MANAGER"
  | "VICE_CHAIRPERSON"
  | "ASSISTANT_SECRETARY"
  | "COMMITTEE_MEMBER"
  | "PUBLIC";

export type Permission =
  | "events:read"
  | "events:create"
  | "events:update"
  | "events:delete"
  | "events:checkin"
  | "events:proof:verify"
  | "impact:read"
  | "impact:read:all"
  | "impact:log"
  | "impact:record"
  | "impact:certificate:issue"
  | "members:read"
  | "members:directory"
  | "members:approve"
  | "members:create"
  | "members:manage"
  | "inventory:read"
  | "inventory:checkout"
  | "inventory:approve"
  | "inventory:manage"
  | "incidents:read"
  | "incidents:create"
  | "incidents:resolve"
  | "swap:read"
  | "swap:create"
  | "learning:read"
  | "learning:manage"
  | "finance:read"
  | "finance:manage"
  | "finance:approve"
  | "donations:read"
  | "admin:users:manage"
  | "admin:roles:manage"
  | "admin:audit:read"
  | "admin:settings:manage"
  | "petitions:manage"
  | "projects:manage"
  | "announcements:manage"
  | "blog:write"
  | "notifications:send";

const ROLES: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    "events:read", "events:create", "events:update", "events:delete", "events:checkin", "events:proof:verify",
    "impact:read", "impact:read:all", "impact:log", "impact:record", "impact:certificate:issue",
    "members:read", "members:directory", "members:approve", "members:create", "members:manage",
    "inventory:read", "inventory:checkout", "inventory:approve", "inventory:manage",
    "incidents:read", "incidents:create", "incidents:resolve",
    "swap:read", "swap:create", "learning:read", "learning:manage",
    "finance:read", "finance:manage", "finance:approve", "donations:read",
    "admin:users:manage", "admin:audit:read",
    "petitions:manage", "notifications:send",
  ],
  OPERATIONS_ADMIN: [
    "events:read", "events:create", "events:update", "events:delete", "events:checkin", "events:proof:verify",
    "impact:read", "impact:read:all", "impact:record", "impact:certificate:issue",
    "members:read", "members:directory", "members:approve", "members:create",
    "inventory:read", "inventory:checkout", "inventory:approve", "inventory:manage",
    "incidents:read", "incidents:create", "incidents:resolve",
    "swap:read", "learning:read", "learning:manage", "petitions:manage", "notifications:send",
  ],
  FINANCE_ADMIN: [
    "events:read", "impact:read", "impact:read:all", "members:read", "members:directory",
    "inventory:read", "inventory:approve",
    "finance:read", "finance:manage", "finance:approve", "donations:read",
  ],
  // Retired ("Field Officer"): no longer offered or assigned.
  TEAM_LEAD: [
    "events:read", "events:checkin", "impact:read", "impact:log",
    "members:read", "inventory:read", "incidents:create",
    "swap:read", "swap:create", "learning:read",
  ],
  VICE_CHAIRPERSON: [
    "events:read", "events:create", "events:update", "events:checkin", "events:proof:verify",
    "impact:read", "impact:read:all", "impact:log", "impact:record",
    "members:read", "members:directory", "members:approve",
    "inventory:read", "inventory:checkout", "inventory:approve",
    "incidents:read", "incidents:create", "incidents:resolve",
    "swap:read", "swap:create", "learning:read",
    "finance:read", "finance:approve",
  ],
  ASSISTANT_SECRETARY: [
    "events:read", "events:create", "events:update", "events:checkin",
    "impact:read", "impact:read:all", "impact:log", "impact:record",
    "members:read", "members:directory",
    "inventory:read", "inventory:checkout",
    "incidents:read", "incidents:create",
    "swap:read", "swap:create", "learning:read",
  ],
  COMMITTEE_MEMBER: [
    "events:read", "events:checkin", "impact:read", "impact:read:all", "impact:log",
    "members:read", "members:directory", "inventory:read",
    "incidents:read", "incidents:create",
    "swap:read", "swap:create", "learning:read",
  ],
  MEMBER: [
    "events:read", "events:checkin", "impact:read", "impact:log",
    "members:read", "inventory:read", "incidents:create",
    "swap:read", "swap:create", "learning:read",
  ],
  ICT_MANAGER: [
    "events:read", "events:create", "events:update", "events:delete",
    "impact:read", "members:read", "members:directory", "members:approve",
    "swap:read", "learning:read", "learning:manage",
    "projects:manage", "announcements:manage", "blog:write", "notifications:send",
    "admin:users:manage", "admin:roles:manage", "admin:audit:read", "admin:settings:manage",
  ],
  PUBLIC: [],
};

export function permissionsFor(role: Role | null | undefined): Permission[] {
  if (!role) return [];
  return ROLES[role] ?? [];
}

export function can(
  role: Role | null | undefined,
  permission: Permission,
): boolean {
  return permissionsFor(role).includes(permission);
}

export function canAny(
  role: Role | null | undefined,
  permissions: Permission[],
): boolean {
  const held = permissionsFor(role);
  return permissions.some((p) => held.includes(p));
}

export function canAll(
  role: Role | null | undefined,
  permissions: Permission[],
): boolean {
  const held = permissionsFor(role);
  return permissions.every((p) => held.includes(p));
}

export const roleLabel: Record<Role, string> = {
  SUPER_ADMIN: "Chairperson / CEO",
  OPERATIONS_ADMIN: "Secretary",
  FINANCE_ADMIN: "Treasurer",
  TEAM_LEAD: "Field Officer (retired)",
  MEMBER: "Member / Volunteer",
  ICT_MANAGER: "ICT Manager",
  VICE_CHAIRPERSON: "Vice-Chairperson",
  ASSISTANT_SECRETARY: "Assistant Secretary",
  COMMITTEE_MEMBER: "Committee Member",
  PUBLIC: "Guest",
};
