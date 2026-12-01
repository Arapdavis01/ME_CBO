"use client";

import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api/client";
import { permissionsFor, type Permission, type Role } from "@/lib/auth/permissions";

/**
 * What the signed-in person may do.
 *
 * The built-in defaults are used instantly; the live list (which reflects any
 * changes the ICT Manager made in "Roles & permissions") replaces them as soon
 * as it arrives from the API.
 */
export function usePermissions() {
  const { user, isAuthenticated } = useAuth();
  const role = (user?.role ?? null) as Role | null;

  const fallback = useMemo(() => permissionsFor(role), [role]);

  const { data } = useQuery({
    queryKey: ["access", "me", role],
    queryFn: async () =>
      (await api.get<{ role: string; permissions: Permission[] }>("/access/me")).permissions,
    enabled: isAuthenticated && !!role,
    staleTime: 60_000,
  });

  const held = data ?? fallback;

  const can = useCallback((p: Permission) => held.includes(p), [held]);
  const canAny = useCallback(
    (list: Permission[]) => list.some((p) => held.includes(p)),
    [held],
  );
  const canAll = useCallback(
    (list: Permission[]) => list.every((p) => held.includes(p)),
    [held],
  );

  return { role, permissions: held, can, canAny, canAll };
}
