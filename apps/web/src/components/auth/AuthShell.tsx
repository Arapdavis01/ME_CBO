import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { siteConfig } from "@/config/site";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-[var(--bg)]">
      <div className="container-mobile pt-4">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-4 text-sm font-medium text-[var(--fg)] shadow-sm hover:bg-[var(--bg-muted)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to the ME_CBO website
        </Link>
      </div>
      <div className="container-mobile flex flex-1 flex-col justify-center py-6 sm:py-10">
        {/* The logo image already contains the name "ME CBO" */}
        <div className="mx-auto mb-6 flex justify-center">
          <Logo height={120} priority />
        </div>

        <div className="mx-auto w-full max-w-md rounded-card border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-geo sm:p-7">
          <h1 className="text-2xl text-[var(--fg)]">{title}</h1>
          {subtitle && (
            <p className="mt-1 text-sm text-[var(--fg-muted)]">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
        </div>

        {footer && (
          <div className="mx-auto mt-4 w-full max-w-md text-center text-sm text-[var(--fg-muted)]">
            {footer}
          </div>
        )}

        <p className="mx-auto mt-8 max-w-md text-center text-xs text-[var(--fg-subtle)]">
          {siteConfig.contact.address} · {siteConfig.contact.phone}
        </p>
      </div>
    </main>
  );
}
