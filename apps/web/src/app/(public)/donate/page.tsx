// apps/web/src/app/(public)/donate/page.tsx
import type { Metadata } from "next";
import { CheckCircle2, HeartHandshake, Leaf, Phone, ShieldCheck, Smartphone, TreePine } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { CopyButton } from "@/components/public/CopyButton";
import { getDonateContent } from "@/lib/public/content";
import { siteConfig } from "@/config/site";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Donate",
  description:
    "Donate to Mosoriot Environmental CBO by M-Pesa Paybill. Your gift funds tree planting, clean-ups and environmental education in Mosoriot, Nandi County.",
};

const money = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

export default async function DonatePage() {
  const d = await getDonateContent();
  const { registration, contact } = siteConfig;

  const rows = [
    { label: "Paybill / Business number", value: d.paybill, big: true, copy: true },
    { label: "Account number", value: d.account, big: true, copy: true },
    { label: "Account name", value: d.accountName, big: false, copy: false },
  ];

  const steps = [
    "Open M-Pesa on your phone and choose Lipa na M-Pesa, then Pay Bill.",
    `Enter the Business number ${d.paybill}.`,
    `Enter the Account number ${d.account}.`,
    "Enter the amount you wish to give.",
    `Before you enter your PIN, check that the name shown is ${d.accountName.toUpperCase()}.`,
    "Enter your M-Pesa PIN and send. Keep the confirmation message.",
  ];

  return (
    <>
      <SiteHeader />
      <main>
        {/* ───────── Hero ───────── */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#14532d] via-[#166534] to-[#15803d] text-white">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="container-mobile relative mx-auto max-w-4xl px-4 py-14 text-center sm:py-20">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
              <Leaf className="h-3.5 w-3.5" aria-hidden /> Every shilling grows something
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight text-white sm:text-5xl">{d.headline}</h1>
            {d.note && <p className="mx-auto mt-4 max-w-2xl text-base text-white/85 sm:text-lg">{d.note}</p>}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <a
                href="#paybill"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-amber-500 px-6 font-bold text-white shadow-lg transition hover:bg-amber-600"
              >
                <HeartHandshake className="h-5 w-5" aria-hidden /> Give by M-Pesa
              </a>
              <a
                href="#impact"
                className="inline-flex min-h-[48px] items-center rounded-full border border-white/40 px-6 font-semibold text-white transition hover:bg-white/10"
              >
                Where your gift goes
              </a>
            </div>
          </div>
        </section>

        <div className="container-mobile mx-auto max-w-4xl space-y-12 px-4 py-10 sm:py-14">
          {/* ───────── Paybill details + poster ───────── */}
          <section id="paybill" aria-labelledby="pay-h" className="scroll-mt-20">
            <h2 id="pay-h" className="text-center text-2xl font-bold text-[var(--fg)]">Donate by Paybill</h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-sm text-[var(--fg-muted)]">
              Use M-Pesa, Airtel Money or T-Kash. Pay to the {d.bank ? `${d.bank} ` : ""}Paybill below.
            </p>

            <div className="mt-8 grid items-start gap-8 md:grid-cols-2">
              <div className="space-y-3">
                {rows.map((r) => (
                  <div
                    key={r.label}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">{r.label}</p>
                      <p
                        className={
                          r.big
                            ? "mt-1 select-all font-mono text-3xl font-extrabold tracking-wider text-[var(--primary)]"
                            : "mt-1 text-lg font-bold text-[var(--fg)]"
                        }
                      >
                        {r.value}
                      </p>
                    </div>
                    {r.copy && <CopyButton value={r.value} label={r.label} />}
                  </div>
                ))}

                <div className="flex items-start gap-2 rounded-2xl bg-green-50 p-4 text-sm text-green-900 dark:bg-green-950/30 dark:text-green-100">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  <p>
                    Compare these numbers with the official poster beside them. Only pay to the details on this page
                    or on our official posters.
                  </p>
                </div>
              </div>

              <figure className="mx-auto w-full max-w-md">
                <a href="/images/paybill-poster.jpg" target="_blank" rel="noopener" aria-label="Open the payment poster full size">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/paybill-poster.jpg"
                    alt={`Official payment poster: Lipa na Paybill, business number ${d.paybill}, account number ${d.account}, account name ${d.accountName}`}
                    width={1000}
                    height={1000}
                    loading="lazy"
                    className="w-full rounded-3xl border border-[var(--border)] shadow-lg"
                  />
                </a>
                <figcaption className="mt-2 text-center text-xs text-[var(--fg-subtle)]">
                  Our official payment poster. Tap to enlarge or save it to share.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* ───────── Steps ───────── */}
          <section aria-labelledby="steps-h">
            <h2 id="steps-h" className="text-center text-2xl font-bold text-[var(--fg)]">How to pay in six steps</h2>
            <ol className="mx-auto mt-6 grid max-w-3xl gap-3 sm:grid-cols-2">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-fg)]">
                    {i + 1}
                  </span>
                  <span className="text-sm text-[var(--fg)]">{s}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* ───────── Impact ───────── */}
          {d.impact.length > 0 && (
            <section id="impact" aria-labelledby="impact-h" className="scroll-mt-20">
              <h2 id="impact-h" className="text-center text-2xl font-bold text-[var(--fg)]">What your gift can do</h2>
              <p className="mx-auto mt-2 max-w-xl text-center text-sm text-[var(--fg-muted)]">
                Examples of what different gifts help us achieve. You are free to give any amount.
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {d.impact.map((x) => (
                  <li
                    key={x.amount + x.label}
                    className="flex gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-sm"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                      <TreePine className="h-6 w-6" aria-hidden />
                    </span>
                    <div>
                      <p className="text-xl font-extrabold text-[var(--fg)]">{money(x.amount)}</p>
                      <p className="mt-0.5 text-sm text-[var(--fg-muted)]">{x.label}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ───────── Coming soon: STK push ───────── */}
          <section aria-labelledby="soon-h" className="rounded-3xl border-2 border-dashed border-[var(--border)] p-6 text-center">
            <Smartphone className="mx-auto h-8 w-8 text-[var(--fg-subtle)]" aria-hidden />
            <h2 id="soon-h" className="mt-2 text-lg font-bold text-[var(--fg)]">Pay with a prompt on your phone</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--fg-muted)]">
              Soon you will be able to enter your number here and approve the payment on your phone, with no typing of
              numbers. Until then, please use the Paybill above.
            </p>
            <span className="mt-3 inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700">
              Coming soon
            </span>
          </section>

          {/* ───────── Trust ───────── */}
          <section aria-labelledby="trust-h" className="rounded-3xl bg-[var(--bg-muted)] p-6 sm:p-8">
            <h2 id="trust-h" className="flex items-center gap-2 text-xl font-bold text-[var(--fg)]">
              <CheckCircle2 className="h-6 w-6 text-[var(--primary)]" aria-hidden /> Registered and accountable
            </h2>
            <p className="mt-2 text-sm text-[var(--fg-muted)]">
              {siteConfig.fullName} is a community-based organisation. {registration.status}.
              {registration.registrationNumber ? ` Registration number ${registration.registrationNumber}.` : ""}
            </p>
            <p className="mt-3 text-sm text-[var(--fg-muted)]">
              Need a receipt, want to give in kind, or have a question about your gift? Contact us and we will gladly help.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={`tel:${contact.phoneTel}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--fg)]"
              >
                <Phone className="h-4 w-4" aria-hidden /> {contact.phone}
              </a>
              <a
                href={`mailto:${contact.email}`}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--fg)]"
              >
                {contact.email}
              </a>
            </div>
            <p className="mt-4 text-xs text-[var(--fg-subtle)]">
              {contact.address} · {contact.location}. Gifts are voluntary and we thank every giver.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
