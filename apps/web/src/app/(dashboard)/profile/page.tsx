"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, MapPin, Phone, ShieldCheck, ShieldAlert, X } from "lucide-react";
import { accountApi } from "@/lib/api/account.api";
import { ApiError } from "@/lib/api/client";
import { roleLabel, type Role } from "@/lib/auth/permissions";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function ProfilePage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["account", "profile"],
    queryFn: async () => (await accountApi.profile()).profile,
  });

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillText, setSkillText] = useState("");

  useEffect(() => {
    if (!data) return;
    setFullName(data.fullName);
    setPhone(data.phone ?? "");
    setLocation(data.location ?? "");
    setBio(data.bio ?? "");
    setSkills(data.skills);
  }, [data]);

  const dirty =
    !!data &&
    (fullName.trim() !== data.fullName ||
      phone.trim() !== (data.phone ?? "") ||
      location.trim() !== (data.location ?? "") ||
      bio.trim() !== (data.bio ?? "") ||
      skills.join("|") !== data.skills.join("|"));

  const save = useMutation({
    mutationFn: () =>
      accountApi.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        location: location.trim(),
        bio: bio.trim(),
        skills,
      }),
    onSuccess: async () => {
      toast.success("Profile saved.");
      await qc.invalidateQueries({ queryKey: ["account", "profile"] });
      await qc.invalidateQueries({ queryKey: ["auth", "me"] }); // refresh name in the top bar
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not save your profile."),
  });

  const addSkill = () => {
    const s = skillText.trim().slice(0, 40);
    setSkillText("");
    if (s && !skills.some((x) => x.toLowerCase() === s.toLowerCase()) && skills.length < 12) {
      setSkills([...skills, s]);
    }
  };

  if (isLoading || !data) {
    return (
      <div className="container-mobile space-y-4 py-5 sm:py-8">
        <Skeleton className="h-28" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  return (
    <div className="container-mobile max-w-3xl py-5 sm:py-8">
      <h1 className="mb-4 text-[var(--fg)]">My profile</h1>

      <Card>
        <CardBody className="flex flex-wrap items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[var(--primary)] text-xl font-semibold text-[var(--primary-fg)]">
            {initials(data.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold text-[var(--fg)]">{data.fullName}</p>
            <p className="text-sm text-[var(--fg-muted)]">{roleLabel[data.role as Role] ?? data.role}</p>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--fg-subtle)]">
              <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden />{data.email}</span>
              {data.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{data.location}</span>}
              {data.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden />{data.phone}</span>}
            </p>
          </div>
          <Link
            href="/profile/security"
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium ${
              data.mfaEnabled
                ? "bg-[var(--primary)]/10 text-[var(--primary)]"
                : "bg-amber-500/15 text-amber-700"
            }`}
          >
            {data.mfaEnabled ? <ShieldCheck className="h-4 w-4" aria-hidden /> : <ShieldAlert className="h-4 w-4" aria-hidden />}
            {data.mfaEnabled ? "Two-factor on" : "Turn on two-factor"}
          </Link>
        </CardBody>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Your details</CardTitle></CardHeader>
        <CardBody>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (fullName.trim().length < 2) return toast.error("Enter your full name.");
              save.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
              <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="07xx xxx xxx" />
              <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Mosoriot town" />
              <div>
                <label className="mb-1 block text-sm font-medium text-[var(--fg)]">Email</label>
                <p className="flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-muted)] px-3 text-sm text-[var(--fg-muted)]">
                  {data.email}
                </p>
                <p className="mt-1 text-xs text-[var(--fg-subtle)]">To change your email, ask the ICT Manager (they do it from Admin → Users).</p>
              </div>
            </div>

            <div>
              <label htmlFor="bio" className="mb-1 block text-sm font-medium text-[var(--fg)]">About you</label>
              <textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 600))}
                rows={4}
                placeholder="A few lines about you and how you help the group."
                className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] p-3 text-[16px] text-[var(--fg)] focus-ring"
              />
              <p className="text-right text-xs text-[var(--fg-subtle)]">{bio.length}/600</p>
            </div>

            <div>
              <label htmlFor="skill" className="mb-1 block text-sm font-medium text-[var(--fg)]">Skills</label>
              <div className="flex gap-2">
                <input
                  id="skill"
                  value={skillText}
                  onChange={(e) => setSkillText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="e.g. Tree nursery, First aid"
                  className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-[16px] text-[var(--fg)] focus-ring"
                />
                <Button type="button" variant="outline" onClick={addSkill}>Add</Button>
              </div>
              {skills.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <li key={s} className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-muted)] py-1 pl-3 pr-1 text-sm text-[var(--fg)]">
                      {s}
                      <button
                        type="button"
                        aria-label={`Remove ${s}`}
                        onClick={() => setSkills(skills.filter((x) => x !== s))}
                        className="grid h-6 w-6 place-items-center rounded-full hover:bg-[var(--border)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Button type="submit" loading={save.isPending} disabled={!dirty || save.isPending}>Save changes</Button>
              {dirty && <span className="text-xs text-[var(--fg-muted)]">You have unsaved changes.</span>}
            </div>
          </form>
        </CardBody>
      </Card>

      <Card className="mt-4">
        <CardHeader><CardTitle>Account</CardTitle></CardHeader>
        <CardBody className="grid gap-3 text-sm sm:grid-cols-3">
          <div><p className="text-xs text-[var(--fg-subtle)]">Member since</p><p className="text-[var(--fg)]">{fmt(data.createdAt)}</p></div>
          <div><p className="text-xs text-[var(--fg-subtle)]">Last sign-in</p><p className="text-[var(--fg)]">{fmt(data.lastLoginAt)}</p></div>
          <div><p className="text-xs text-[var(--fg-subtle)]">Status</p><p className="capitalize text-[var(--fg)]">{data.status.toLowerCase()}</p></div>
        </CardBody>
      </Card>

      <div className="mt-4">
        <Link href="/profile/security">
          <Button variant="secondary" fullWidth>Security &amp; two-factor settings</Button>
        </Link>
      </div>
    </div>
  );
}
