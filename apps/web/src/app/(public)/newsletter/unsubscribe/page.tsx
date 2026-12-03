// apps/web/src/app/(public)/newsletter/unsubscribe/page.tsx
import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { UnsubscribeButton } from "@/components/public/UnsubscribeButton";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

export default function UnsubscribePage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? "";
  return (
    <>
      <SiteHeader />
      <main className="container-mobile mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-3xl font-bold text-[var(--fg)]">Unsubscribe from story emails</h1>
        {token ? (
          <UnsubscribeButton token={token} />
        ) : (
          <p className="mt-4 text-[var(--fg-muted)]">This link is not complete. Please use the link in the email.</p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
