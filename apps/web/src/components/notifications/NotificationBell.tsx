"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, BookOpen, CalendarDays, CheckCheck, Megaphone, UserPlus } from "lucide-react";
import { notificationsApi, type NotificationItem } from "@/lib/api/notifications.api";
import { cn } from "@/lib/utils";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  BLOG: BookOpen,
  EVENT: CalendarDays,
  NOTICE: Megaphone,
  MEMBER: UserPlus,
};

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
}

export function NotificationBell() {
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  // a light check every minute for the red number
  const count = useQuery({
    queryKey: ["notifications", "count"],
    queryFn: notificationsApi.count,
    refetchInterval: 5_000, // near-instant: a new notice shows within seconds
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const list = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: notificationsApi.list,
    enabled: open,
    retry: false,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["notifications"] });
  };
  const markOne = useMutation({ mutationFn: (id: string) => notificationsApi.read(id), onSuccess: refresh });
  const markAll = useMutation({ mutationFn: notificationsApi.readAll, onSuccess: refresh });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = count.data?.unread ?? 0;

  // When the number goes up, refresh the open list and tell the person.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (count.data === undefined) return;
    const prev = last.current;
    last.current = count.data.unread;
    if (prev !== null && count.data.unread > prev) {
      void qc.invalidateQueries({ queryKey: ["notifications", "list"] });
      toast.info("You have a new notification");
    }
  }, [count.data, qc]);
  const items: NotificationItem[] = list.data?.items ?? [];

  const openItem = (n: NotificationItem) => {
    if (!n.read) markOne.mutate(n.id);
    setOpen(false);
    if (n.href) router.push(n.href);
  };

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative touch-target inline-flex rounded-md text-[var(--fg)] focus-ring"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[calc(var(--header-h)+6px)] z-50 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] shadow-geo sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
            <p className="text-sm font-semibold text-[var(--fg)]">Notifications</p>
            <button
              type="button"
              disabled={unread === 0 || markAll.isPending}
              onClick={() => markAll.mutate()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] disabled:opacity-40"
            >
              <CheckCheck className="h-4 w-4" aria-hidden /> Mark all read
            </button>
          </div>

          <div className="max-h-[70vh] overflow-y-auto sm:max-h-[26rem]">
            {list.isLoading ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--fg-muted)]">Loading…</p>
            ) : list.isError ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--fg-muted)]">Could not load notifications. Try again.</p>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-8 w-8 text-[var(--fg-subtle)]" aria-hidden />
                <p className="mt-2 text-sm font-medium text-[var(--fg)]">You are all caught up</p>
                <p className="text-xs text-[var(--fg-muted)]">New stories, events and notices will show here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border)]">
                {items.map((n) => {
                  const Icon = ICONS[n.kind] ?? Bell;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={cn(
                          "flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--bg-muted)]",
                          !n.read && "bg-[var(--primary)]/5",
                        )}
                      >
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--bg-muted)] text-[var(--primary)]">
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-sm text-[var(--fg)]", !n.read && "font-semibold")}>{n.title}</span>
                          {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--fg-muted)]">{n.body}</span>}
                          <span className="mt-1 block text-[11px] text-[var(--fg-subtle)]">{ago(n.createdAt)}</span>
                        </span>
                        {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
