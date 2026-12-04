export const CATEGORY_LABELS: Record<string, string> = {
  // income
  DONATION: "Donation",
  REGISTRATION_FEE: "Registration fee",
  ANNUAL_SUBSCRIPTION: "Annual subscription",
  MEMBER_CONTRIBUTION: "Member contribution",
  GRANT: "Grant",
  FUNDRAISING: "Fundraising",
  OTHER_INCOME: "Other income",
  // expenses
  SEEDLINGS: "Seedlings",
  EQUIPMENT: "Equipment",
  TRANSPORT: "Transport",
  TRAINING: "Training",
  MEETINGS: "Meetings",
  COMMUNICATION: "Communication",
  ADMIN: "Administration",
  OUTREACH: "Outreach",
  OTHER: "Other",
};

export const METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  MPESA: "M-Pesa",
  BANK: "Bank (KCB)",
  OTHER: "Other",
};

export const categoryLabel = (c: string) => CATEGORY_LABELS[c] ?? c;
export const methodLabel = (m: string) => METHOD_LABELS[m] ?? m;

/** Today in Nairobi as YYYY-MM-DD (for date inputs). */
export const todayKe = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

export const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
