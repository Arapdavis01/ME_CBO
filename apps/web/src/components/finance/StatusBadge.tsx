import { Badge } from "@/components/ui/Badge";

const map: Record<string, { tone: "neutral" | "success" | "warning" | "danger" | "primary"; label: string }> = {
  RECORDED: { tone: "success", label: "Recorded" },
  PENDING: { tone: "warning", label: "Waiting for approval" },
  APPROVED: { tone: "success", label: "Approved" },
  REJECTED: { tone: "danger", label: "Rejected" },
  VOIDED: { tone: "neutral", label: "Voided" },
};

export function StatusBadge({ status }: { status: string }) {
  const m = map[status] ?? { tone: "neutral" as const, label: status };
  return <Badge tone={m.tone}>{m.label}</Badge>;
}
