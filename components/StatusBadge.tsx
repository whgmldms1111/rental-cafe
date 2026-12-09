import { STATUS_LABEL, type Status } from "@/lib/logic.ts";

const TONE: Record<Status, string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-sky-100 text-sky-900",
  confirmed: "bg-emerald-100 text-emerald-900",
  rejected: "bg-neutral-200 text-neutral-700",
  needs_reselect: "bg-red-100 text-red-800",
};

export default function StatusBadge({ status }: { status: Status }) {
  return <span className={`inline-block shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}
