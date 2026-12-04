"use client";

import { confirmDialog } from "@/components/ui/dialogs";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock, RotateCcw, Save, ShieldAlert } from "lucide-react";
import { adminApi, type RoleInfo } from "@/lib/api/admin.api";
import { ApiError } from "@/lib/api/client";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

export default function RolesPage() {
  const { can } = usePermissions();
  const qc = useQueryClient();
  const allowed = can("admin:roles:manage");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: adminApi.roles,
    enabled: allowed,
  });

  const [selected, setSelected] = useState<string>("");
  const [draft, setDraft] = useState<Set<string>>(new Set());

  const current: RoleInfo | undefined = useMemo(
    () => data?.roles.find((r) => r.role === selected) ?? data?.roles[0],
    [data, selected],
  );

  // Load the chosen role's permissions into the editor.
  useEffect(() => {
    if (current) setDraft(new Set(current.permissions));
  }, [current?.role, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = useMemo(() => {
    if (!current) return false;
    const a = [...draft].sort().join("|");
    const b = [...current.permissions].sort().join("|");
    return a !== b;
  }, [draft, current]);

  const onDone = async () => {
    await qc.invalidateQueries({ queryKey: ["admin", "roles"] });
    await qc.invalidateQueries({ queryKey: ["access"] });
  };

  const save = useMutation({
    mutationFn: () => adminApi.setRole(current!.role, [...draft]),
    onSuccess: async () => {
      toast.success(`Permissions saved for ${current?.label}.`);
      await onDone();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not save."),
  });
  const reset = useMutation({
    mutationFn: () => adminApi.resetRole(current!.role),
    onSuccess: async () => {
      toast.success(`${current?.label} is back to the built-in permissions.`);
      await onDone();
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not reset."),
  });

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--fg-subtle)]" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">Not allowed</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Only the ICT Manager can change roles and permissions.
        </p>
      </div>
    );
  }

  const toggle = (key: string) =>
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="container-mobile py-5 sm:py-8">
      <h1 className="text-[var(--fg)]">Roles &amp; permissions</h1>
      <p className="mt-1 text-sm text-[var(--fg-muted)]">
        Choose what each role can see and do. Changes apply to everyone who holds that role.
        People may need to refresh their page to see the new menus.
      </p>

      {isLoading || !data || !current ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <>
          <div className="-mx-4 mt-4 overflow-x-auto px-4 scrollbar-none">
            <div className="flex gap-2">
              {data.roles.map((r) => (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => setSelected(r.role)}
                  className={cn(
                    "min-h-[40px] shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium focus-ring",
                    r.role === current.role
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--fg-muted)]",
                  )}
                >
                  {r.label}
                  {r.customised ? " •" : ""}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--fg-subtle)]">
            A dot • means this role has been changed from the built-in settings.
          </p>

          <div className="mt-4 space-y-4">
            {data.catalogue.map((g) => (
              <fieldset key={g.group} className="rounded-xl border border-[var(--border)] p-4">
                <legend className="px-1 text-sm font-semibold text-[var(--fg)]">{g.group}</legend>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {g.items.map((it) => {
                    const locked = current.locked.includes(it.key);
                    const checked = draft.has(it.key) || locked;
                    const isDefault = current.defaults.includes(it.key);
                    return (
                      <li key={it.key}>
                        <label
                          className={cn(
                            "flex min-h-[44px] items-start gap-2 rounded-lg px-2 py-2 text-sm",
                            locked ? "opacity-70" : "cursor-pointer hover:bg-[var(--bg-muted)]",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4"
                            checked={checked}
                            disabled={locked}
                            onChange={() => toggle(it.key)}
                          />
                          <span className="min-w-0">
                            <span className="block text-[var(--fg)]">
                              {it.label}
                              {locked && (
                                <Lock className="ml-1 inline h-3 w-3 text-[var(--fg-subtle)]" aria-label="Always on" />
                              )}
                            </span>
                            {checked !== isDefault && !locked && (
                              <span className="text-[11px] text-[var(--primary)]">
                                {checked ? "Added to this role" : "Removed from this role"}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ))}
          </div>

          <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)] py-3">
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty || save.isPending}>
              <Save className="h-4 w-4" /> Save changes
            </Button>
            <Button
              variant="outline"
              disabled={!dirty}
              onClick={() => setDraft(new Set(current.permissions))}
            >
              Undo
            </Button>
            <Button
              variant="outline"
              loading={reset.isPending}
              disabled={!current.customised || reset.isPending}
              onClick={async () => {
                if (await confirmDialog(`Reset ${current.label} to the built-in permissions?`, { confirmLabel: "Reset" })) reset.mutate();
              }}
            >
              <RotateCcw className="h-4 w-4" /> Reset to built-in
            </Button>
            {dirty && <span className="text-xs text-[var(--fg-muted)]">You have unsaved changes.</span>}
          </div>
        </>
      )}
    </div>
  );
}
