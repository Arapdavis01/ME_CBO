import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { FinanceEntry, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { NotificationsService } from "../notifications/notifications.service";
import {
  EXPENSE_CATEGORIES,
  FEES,
  INCOME_CATEGORIES,
  MEMBER_CATEGORIES,
  METHODS,
  type Kind,
} from "./finance.constants";

type Actor = { id: string };

const str = (v: unknown, max: number, field: string, required = false): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new BadRequestException(`${field} is required`);
  if (s.length > max) throw new BadRequestException(`${field} is too long (max ${max} characters)`);
  return s;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" -> Date at UTC midnight (the column is a plain date). */
function parseDay(v: unknown, field: string): Date {
  const s = typeof v === "string" ? v.trim() : "";
  if (!DAY.test(s)) throw new BadRequestException(`${field} must be a date`);
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`${field} is not a valid date`);
  return d;
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const todayNairobi = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

const kes = (n: number) => `KSh ${n.toLocaleString("en-KE")}`;

@Injectable()
export class FinanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /* ───────────── shape ───────────── */

  private view(e: FinanceEntry) {
    return {
      id: e.id,
      kind: e.kind as Kind,
      category: e.category,
      amountKes: e.amountKes,
      entryDate: dayOf(e.entryDate),
      method: e.method,
      reference: e.reference,
      party: e.party,
      memberId: e.memberId,
      periodYear: e.periodYear,
      note: e.note,
      status: e.status as "RECORDED" | "PENDING" | "APPROVED" | "REJECTED" | "VOIDED",
      createdByName: e.createdByName,
      reviewedByName: e.reviewedByName,
      reviewedAt: e.reviewedAt?.toISOString() ?? null,
      reviewNote: e.reviewNote,
      voidedAt: e.voidedAt?.toISOString() ?? null,
      voidReason: e.voidReason,
      createdAt: e.createdAt.toISOString(),
    };
  }

  /** Money that really happened: income that is recorded, expenses that were approved. */
  private counted(): Prisma.FinanceEntryWhereInput {
    return {
      OR: [
        { kind: "INCOME", status: "RECORDED" },
        { kind: "EXPENSE", status: "APPROVED" },
      ],
    };
  }

  config() {
    return {
      fees: FEES,
      incomeCategories: INCOME_CATEGORIES,
      expenseCategories: EXPENSE_CATEGORIES,
      methods: METHODS,
      memberCategories: MEMBER_CATEGORIES,
    };
  }

  /* ───────────── entries ───────────── */

  async list(q: Record<string, string | undefined>) {
    const where: Prisma.FinanceEntryWhereInput = {};
    if (q.kind === "INCOME" || q.kind === "EXPENSE") where.kind = q.kind;
    if (q.status) where.status = q.status;
    if (q.category) where.category = q.category;
    if (q.memberId && UUID.test(q.memberId)) where.memberId = q.memberId;
    if (q.from && DAY.test(q.from)) where.entryDate = { ...(where.entryDate as object), gte: parseDay(q.from, "From") };
    if (q.to && DAY.test(q.to)) where.entryDate = { ...(where.entryDate as object), lte: parseDay(q.to, "To") };
    const search = (q.q ?? "").trim().slice(0, 80);
    if (search) {
      where.OR = [
        { party: { contains: search, mode: "insensitive" } },
        { reference: { contains: search, mode: "insensitive" } },
        { note: { contains: search, mode: "insensitive" } },
      ];
    }

    const limit = Math.min(Math.max(Number(q.limit) || 50, 1), 2000);
    const page = Math.max(Number(q.page) || 1, 1);

    const [total, rows, sum] = await Promise.all([
      this.prisma.financeEntry.count({ where }),
      this.prisma.financeEntry.findMany({
        where,
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.financeEntry.aggregate({
        where: { AND: [where, { status: { notIn: ["VOIDED", "REJECTED"] } }] },
        _sum: { amountKes: true },
      }),
    ]);
    return {
      items: rows.map((r) => this.view(r)),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      sumKes: sum._sum.amountKes ?? 0,
    };
  }

  async create(body: unknown, actor: Actor) {
    const b = (body ?? {}) as Record<string, unknown>;
    const kind = b.kind === "INCOME" ? "INCOME" : b.kind === "EXPENSE" ? "EXPENSE" : null;
    if (!kind) throw new BadRequestException("Choose income or expense");

    const category = str(b.category, 40, "Category", true);
    const allowed: readonly string[] = kind === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!allowed.includes(category)) throw new BadRequestException("This category is not valid");

    const amount = Number(b.amountKes);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100_000_000) {
      throw new BadRequestException("Enter the amount in whole shillings");
    }

    const entryDate = parseDay(b.entryDate, "Date");
    const today = parseDay(todayNairobi(), "Today");
    if (entryDate.getTime() > today.getTime()) throw new BadRequestException("The date cannot be in the future");
    if (entryDate.getUTCFullYear() < 2020) throw new BadRequestException("The date is too old");

    const method = str(b.method, 10, "Payment method") || "CASH";
    if (!(METHODS as readonly string[]).includes(method)) throw new BadRequestException("Payment method is not valid");

    const reference = str(b.reference, 60, "Reference") || null;
    const note = str(b.note, 500, "Note") || null;
    let party = str(b.party, 120, kind === "INCOME" ? "Received from" : "Paid to");

    // member-linked income
    let memberId: string | null = null;
    let periodYear: number | null = null;
    if (kind === "INCOME" && (MEMBER_CATEGORIES as readonly string[]).includes(category)) {
      const id = typeof b.memberId === "string" ? b.memberId : "";
      if (!UUID.test(id)) throw new BadRequestException("Choose the member who paid");
      const member = await this.prisma.user.findUnique({ where: { id }, select: { id: true, fullName: true } });
      if (!member) throw new BadRequestException("Member not found");
      memberId = member.id;
      party = party || member.fullName;
      if (category === "ANNUAL_SUBSCRIPTION") {
        periodYear = Number(b.periodYear) || entryDate.getUTCFullYear();
        if (periodYear < 2020 || periodYear > 2100) throw new BadRequestException("The subscription year is not valid");
      }
    }
    if (!party) {
      if (kind === "EXPENSE") throw new BadRequestException("Say who was paid");
      party = "Anonymous";
    }

    if (reference) {
      const dup = await this.prisma.financeEntry.findFirst({
        where: { reference: { equals: reference, mode: "insensitive" }, kind, status: { not: "VOIDED" } },
        select: { id: true, entryDate: true, party: true, amountKes: true, status: true },
      });
      if (dup) {
        throw new BadRequestException(
          `The reference ${reference} was already recorded on ${dayOf(dup.entryDate)} (${dup.party || "no name"}, ${kes(dup.amountKes)}, ${dup.status.toLowerCase()}). Check the ${kind === "INCOME" ? "Income" : "Expenses"} list. If it was a mistake, void that entry first.`,
        );
      }
    }

    const me = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { fullName: true } });
    const row = await this.prisma.financeEntry.create({
      data: {
        kind,
        category,
        amountKes: amount,
        entryDate,
        method,
        reference,
        party,
        memberId,
        periodYear,
        note,
        status: kind === "INCOME" ? "RECORDED" : "PENDING",
        createdById: actor.id,
        createdByName: me?.fullName ?? "",
      },
    });

    void this.audit.record({
      actorId: actor.id,
      action: `finance.${kind.toLowerCase()}.create`,
      target: row.id,
      metadata: { category, amountKes: amount },
    });

    if (kind === "EXPENSE") {
      void this.notifications.notifyWithPermission(
        "finance:approve",
        {
          kind: "INFO",
          title: "Expense waiting for approval",
          body: `${kes(amount)} to ${party}. Recorded by ${me?.fullName ?? "an officer"}.`,
          href: "/finance/expenses",
        },
        actor.id,
      );
    }
    return this.view(row);
  }

  async approve(id: string, actor: Actor) {
    const e = await this.mustFind(id);
    if (e.kind !== "EXPENSE" || e.status !== "PENDING") throw new BadRequestException("Only a pending expense can be approved");
    if (e.createdById === actor.id) {
      throw new ForbiddenException("Another officer must approve this expense. You recorded it yourself.");
    }
    const me = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { fullName: true } });
    const row = await this.prisma.financeEntry.update({
      where: { id },
      data: { status: "APPROVED", reviewedById: actor.id, reviewedByName: me?.fullName ?? "", reviewedAt: new Date() },
    });
    void this.audit.record({ actorId: actor.id, action: "finance.expense.approve", target: id, metadata: { amountKes: e.amountKes } });
    if (e.createdById) {
      void this.notifications.notifyUsers([e.createdById], {
        kind: "INFO",
        title: "Expense approved",
        body: `${kes(e.amountKes)} to ${e.party} was approved.`,
        href: "/finance/expenses",
      });
    }
    return this.view(row);
  }

  async reject(id: string, body: unknown, actor: Actor) {
    const e = await this.mustFind(id);
    if (e.kind !== "EXPENSE" || e.status !== "PENDING") throw new BadRequestException("Only a pending expense can be rejected");
    if (e.createdById === actor.id) throw new ForbiddenException("Another officer must review this expense.");
    const reason = str((body as Record<string, unknown>)?.reason, 300, "Reason", true);
    const me = await this.prisma.user.findUnique({ where: { id: actor.id }, select: { fullName: true } });
    const row = await this.prisma.financeEntry.update({
      where: { id },
      data: { status: "REJECTED", reviewedById: actor.id, reviewedByName: me?.fullName ?? "", reviewedAt: new Date(), reviewNote: reason },
    });
    void this.audit.record({ actorId: actor.id, action: "finance.expense.reject", target: id, metadata: { reason } });
    if (e.createdById) {
      void this.notifications.notifyUsers([e.createdById], {
        kind: "INFO",
        title: "Expense not approved",
        body: `${kes(e.amountKes)} to ${e.party}: ${reason}`,
        href: "/finance/expenses",
      });
    }
    return this.view(row);
  }

  /** Records are never erased. A mistake is voided (with a reason) and entered again. */
  async voidEntry(id: string, body: unknown, actor: Actor) {
    const e = await this.mustFind(id);
    if (e.status === "VOIDED") throw new BadRequestException("This entry is already voided");
    const reason = str((body as Record<string, unknown>)?.reason, 300, "Reason", true);
    if (reason.length < 3) throw new BadRequestException("Please give a short reason");
    const row = await this.prisma.financeEntry.update({
      where: { id },
      data: { status: "VOIDED", voidedAt: new Date(), voidReason: reason },
    });
    void this.audit.record({
      actorId: actor.id,
      action: "finance.entry.void",
      target: id,
      metadata: { reason, kind: e.kind, amountKes: e.amountKes },
    });
    return this.view(row);
  }

  private async mustFind(id: string) {
    const e = await this.prisma.financeEntry.findUnique({ where: { id } });
    if (!e) throw new NotFoundException("Entry not found");
    return e;
  }

  /* ───────────── summary ───────────── */

  async summary() {
    const now = new Date(Date.now() + 3 * 3600 * 1000);
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const monthStart = new Date(Date.UTC(y, m, 1));
    const yearStart = new Date(Date.UTC(y, 0, 1));
    const sixAgo = new Date(Date.UTC(y, m - 5, 1));

    const sum = async (where: Prisma.FinanceEntryWhereInput) =>
      (await this.prisma.financeEntry.aggregate({ where, _sum: { amountKes: true } }))._sum.amountKes ?? 0;

    const [income, expenses, pendingExp, monthInc, monthExp, recent, pendingCount, yearRows] = await Promise.all([
      sum({ kind: "INCOME", status: "RECORDED" }),
      sum({ kind: "EXPENSE", status: "APPROVED" }),
      sum({ kind: "EXPENSE", status: "PENDING" }),
      sum({ kind: "INCOME", status: "RECORDED", entryDate: { gte: monthStart } }),
      sum({ kind: "EXPENSE", status: "APPROVED", entryDate: { gte: monthStart } }),
      this.prisma.financeEntry.findMany({
        where: { AND: [this.counted(), { entryDate: { gte: sixAgo } }] },
        select: { kind: true, entryDate: true, amountKes: true },
      }),
      this.prisma.financeEntry.count({ where: { kind: "EXPENSE", status: "PENDING" } }),
      this.prisma.financeEntry.findMany({
        where: { AND: [this.counted(), { entryDate: { gte: yearStart } }] },
        select: { kind: true, category: true, amountKes: true },
      }),
    ]);

    const months: { month: string; income: number; expenses: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - i, 1));
      months.push({ month: d.toISOString().slice(0, 7), income: 0, expenses: 0 });
    }
    for (const r of recent) {
      const slot = months.find((x) => x.month === r.entryDate.toISOString().slice(0, 7));
      if (!slot) continue;
      if (r.kind === "INCOME") slot.income += r.amountKes;
      else slot.expenses += r.amountKes;
    }

    const byCat = (kind: Kind) => {
      const map = new Map<string, number>();
      for (const r of yearRows) if (r.kind === kind) map.set(r.category, (map.get(r.category) ?? 0) + r.amountKes);
      return [...map].map(([category, amountKes]) => ({ category, amountKes })).sort((a, b) => b.amountKes - a.amountKes);
    };

    return {
      year: y,
      totalIncomeKes: income,
      totalExpensesKes: expenses,
      balanceKes: income - expenses,
      pendingExpensesKes: pendingExp,
      pendingExpenseCount: pendingCount,
      monthIncomeKes: monthInc,
      monthExpensesKes: monthExp,
      months,
      incomeByCategory: byCat("INCOME"),
      expenseByCategory: byCat("EXPENSE"),
    };
  }

  /* ───────────── members' payments ───────────── */

  async members(yearRaw?: string) {
    const year = Number(yearRaw) || new Date().getUTCFullYear();
    const [users, rows] = await Promise.all([
      this.prisma.user.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, fullName: true, phone: true, createdAt: true },
        orderBy: { fullName: "asc" },
        take: 2000,
      }),
      this.prisma.financeEntry.findMany({
        where: {
          kind: "INCOME",
          status: "RECORDED",
          memberId: { not: null },
          category: { in: [...MEMBER_CATEGORIES] },
        },
        select: { memberId: true, category: true, amountKes: true, periodYear: true },
      }),
    ]);

    const acc = new Map<string, { reg: number; sub: number; other: number; total: number }>();
    for (const r of rows) {
      if (!r.memberId) continue;
      const a = acc.get(r.memberId) ?? { reg: 0, sub: 0, other: 0, total: 0 };
      a.total += r.amountKes;
      if (r.category === "REGISTRATION_FEE") a.reg += r.amountKes;
      else if (r.category === "ANNUAL_SUBSCRIPTION") {
        if (r.periodYear === year) a.sub += r.amountKes;
      } else a.other += r.amountKes;
      acc.set(r.memberId, a);
    }

    return {
      year,
      fees: FEES,
      members: users.map((u) => {
        const a = acc.get(u.id) ?? { reg: 0, sub: 0, other: 0, total: 0 };
        return {
          id: u.id,
          fullName: u.fullName,
          phone: u.phone,
          registrationPaidKes: a.reg,
          subscriptionPaidKes: a.sub,
          otherPaidKes: a.other,
          registrationOk: a.reg >= FEES.registrationKes,
          subscriptionOk: a.sub >= FEES.annualKes,
        };
      }),
    };
  }

  /* ───────────── budget ───────────── */

  async budget(yearRaw?: string) {
    const year = Number(yearRaw) || new Date().getUTCFullYear();
    const from = new Date(Date.UTC(year, 0, 1));
    const to = new Date(Date.UTC(year, 11, 31));
    const [budgets, entries] = await Promise.all([
      this.prisma.financeBudget.findMany({ where: { year } }),
      this.prisma.financeEntry.findMany({
        where: { AND: [this.counted(), { entryDate: { gte: from, lte: to } }] },
        select: { kind: true, category: true, amountKes: true },
      }),
    ]);

    const actual = new Map<string, number>();
    for (const e of entries) actual.set(`${e.kind}:${e.category}`, (actual.get(`${e.kind}:${e.category}`) ?? 0) + e.amountKes);
    const planned = new Map(budgets.map((b) => [`${b.kind}:${b.category}`, b.amountKes]));

    const line = (kind: Kind, category: string) => ({
      kind,
      category,
      budgetKes: planned.get(`${kind}:${category}`) ?? 0,
      actualKes: actual.get(`${kind}:${category}`) ?? 0,
    });
    return {
      year,
      income: INCOME_CATEGORIES.map((c) => line("INCOME", c)),
      expenses: EXPENSE_CATEGORIES.map((c) => line("EXPENSE", c)),
    };
  }

  async setBudget(body: unknown, actor: Actor) {
    const b = (body ?? {}) as Record<string, unknown>;
    const year = Number(b.year);
    const kind = b.kind === "INCOME" ? "INCOME" : b.kind === "EXPENSE" ? "EXPENSE" : null;
    const category = typeof b.category === "string" ? b.category : "";
    const amount = Number(b.amountKes);
    if (!Number.isInteger(year) || year < 2020 || year > 2100) throw new BadRequestException("The year is not valid");
    if (!kind) throw new BadRequestException("Choose income or expense");
    const allowed: readonly string[] = kind === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!allowed.includes(category)) throw new BadRequestException("This category is not valid");
    if (!Number.isInteger(amount) || amount < 0 || amount > 1_000_000_000) throw new BadRequestException("Enter the amount in whole shillings");

    await this.prisma.financeBudget.upsert({
      where: { year_kind_category: { year, kind, category } },
      create: { year, kind, category, amountKes: amount },
      update: { amountKes: amount },
    });
    void this.audit.record({ actorId: actor.id, action: "finance.budget.set", target: `${year}:${kind}:${category}`, metadata: { amountKes: amount } });
    return this.budget(String(year));
  }
}
