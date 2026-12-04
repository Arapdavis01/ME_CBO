/** Fees set in Article 3 of the Constitution (can be revised by the General Assembly). */
export const FEES = {
  registrationKes: 300, // one-time
  annualKes: 1500, // per year
} as const;

export const INCOME_CATEGORIES = [
  "DONATION",
  "REGISTRATION_FEE",
  "ANNUAL_SUBSCRIPTION",
  "MEMBER_CONTRIBUTION",
  "GRANT",
  "FUNDRAISING",
  "OTHER_INCOME",
] as const;

export const EXPENSE_CATEGORIES = [
  "SEEDLINGS",
  "EQUIPMENT",
  "TRANSPORT",
  "TRAINING",
  "MEETINGS",
  "COMMUNICATION",
  "ADMIN",
  "OUTREACH",
  "OTHER",
] as const;

export const METHODS = ["CASH", "MPESA", "BANK", "OTHER"] as const;

/** Income that must be linked to a member. */
export const MEMBER_CATEGORIES = ["REGISTRATION_FEE", "ANNUAL_SUBSCRIPTION", "MEMBER_CONTRIBUTION"] as const;

export type Kind = "INCOME" | "EXPENSE";
