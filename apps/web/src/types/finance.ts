export type FinanceKind = "INCOME" | "EXPENSE";
export type FinanceStatus = "RECORDED" | "PENDING" | "APPROVED" | "REJECTED" | "VOIDED";
export type PaymentMethod = "CASH" | "MPESA" | "BANK" | "OTHER";

export type FinanceEntry = {
  id: string;
  kind: FinanceKind;
  category: string;
  amountKes: number;
  entryDate: string; // YYYY-MM-DD
  method: PaymentMethod | string;
  reference: string | null;
  party: string;
  memberId: string | null;
  periodYear: number | null;
  note: string | null;
  status: FinanceStatus;
  createdByName: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdAt: string;
};

export type FinanceConfig = {
  fees: { registrationKes: number; annualKes: number };
  incomeCategories: string[];
  expenseCategories: string[];
  methods: string[];
  memberCategories: string[];
};

export type FinanceSummary = {
  year: number;
  totalIncomeKes: number;
  totalExpensesKes: number;
  balanceKes: number;
  pendingExpensesKes: number;
  pendingExpenseCount: number;
  monthIncomeKes: number;
  monthExpensesKes: number;
  months: { month: string; income: number; expenses: number }[];
  incomeByCategory: { category: string; amountKes: number }[];
  expenseByCategory: { category: string; amountKes: number }[];
};

export type EntryList = {
  items: FinanceEntry[];
  total: number;
  page: number;
  pages: number;
  sumKes: number;
};

export type MemberPayment = {
  id: string;
  fullName: string;
  phone: string | null;
  registrationPaidKes: number;
  subscriptionPaidKes: number;
  otherPaidKes: number;
  registrationOk: boolean;
  subscriptionOk: boolean;
};

export type BudgetLine = { kind: FinanceKind; category: string; budgetKes: number; actualKes: number };

export type OnlinePaymentsStatus = {
  enabled: boolean;
  provider: string;
  message: string;
  keys: Record<string, boolean>;
};

export type NewEntry = {
  kind: FinanceKind;
  category: string;
  amountKes: number;
  entryDate: string;
  method: string;
  reference?: string;
  party?: string;
  memberId?: string;
  periodYear?: number;
  note?: string;
};
