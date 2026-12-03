// apps/web/src/lib/public/content.ts
/**
 * Reads the website text that the ICT Manager edits in the dashboard.
 * If nothing was saved, or the API is asleep, the built-in text in config/content.ts is used,
 * so these pages never break.
 */
import {
  defaultAbout,
  defaultDonate,
  type AboutContent,
  type DonateContent,
} from "@/config/content";

const API = process.env.API_URL ?? "http://localhost:4000/api/v1";

async function fetchValue(key: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${API}/public/content/${key}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { value: Record<string, unknown> | null };
    return body.value;
  } catch {
    return null;
  }
}

export async function getAboutContent(): Promise<AboutContent> {
  const v = await fetchValue("about");
  if (!v) return defaultAbout;
  const a = v as Partial<AboutContent>;
  return {
    mission: a.mission || defaultAbout.mission,
    vision: a.vision || defaultAbout.vision,
    overall: a.overall || defaultAbout.overall,
    objectives: a.objectives?.length ? a.objectives : defaultAbout.objectives,
    values: a.values?.length ? a.values : defaultAbout.values,
    activities: a.activities?.length ? a.activities : defaultAbout.activities,
  };
}

export async function getDonateContent(): Promise<DonateContent> {
  const v = await fetchValue("donate");
  if (!v) return defaultDonate;
  const d = v as Partial<DonateContent>;
  return {
    paybill: d.paybill || defaultDonate.paybill,
    account: d.account || defaultDonate.account,
    accountName: d.accountName || defaultDonate.accountName,
    bank: d.bank ?? defaultDonate.bank,
    headline: d.headline || defaultDonate.headline,
    note: d.note ?? defaultDonate.note,
    impact: d.impact ?? defaultDonate.impact,
  };
}
