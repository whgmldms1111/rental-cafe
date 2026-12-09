import Image from "next/image";
import { Check } from "lucide-react";
import type { Deposit } from "@/lib/db.ts";
import { fmtDate, won } from "@/lib/logic.ts";

// Same deposit row → same picture for renter and host.
export default function DepositTimeline({ d, lastDate }: { d: Deposit | undefined; lastDate: string }) {
  if (!d) return <p className="text-sm text-muted">이전 요금 기준으로 맺은 계약이라 보증금이 없어요.</p>;
  const checked = d.status !== "held";
  const damage = !!d.issue_reason;
  const done = d.status === "returned";
  const steps = [
    { t: "보증금 보관", s: `${won(d.amount)} · 결제 시 함께 받음`, done: true },
    { t: "반납 확인", s: checked ? "점주가 입실·마감 사진을 비교해 확인했어요" : `${fmtDate(lastDate, false)} 마지막 이용 후 점주가 확인해요`, done: checked },
    damage
      ? { t: "파손 합의", s: done ? `합의 완료 · ${won(d.damage_amount ?? 0)}` : "사진·내용을 확인하고 배상액을 합의하고 있어요", done }
      : { t: "반환 예정일", s: d.due_date ? fmtDate(d.due_date) : "반납 확인 뒤 정해져요", done: checked },
    { t: "정산 완료", s: d.returned_at ? fmtDate(d.returned_at, false) : "-", done },
  ];
  const row = (k: string, v: string, strong = false) => (
    <div className={`flex justify-between gap-3 ${strong ? "font-semibold" : ""}`}><dt>{k}</dt><dd className="tabular-nums text-right">{v}</dd></div>
  );
  return (
    <div>
      <ol className="space-y-4">
        {steps.map((s) => (
          <li key={s.t} className="flex gap-3">
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${s.done ? "bg-ink text-white" : "border-2 border-neutral-300"}`}>
              {s.done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <div>
              <p className={s.done ? "font-semibold" : "text-muted"}>{s.t}</p>
              <p className="text-sm text-muted">{s.s}</p>
            </div>
          </li>
        ))}
      </ol>

      {checked && (
        <dl className="mt-5 space-y-2 rounded-xl bg-neutral-50 p-4 text-sm">
          <p className="mb-1 text-xs font-semibold text-muted">보증금 정산 내역</p>
          {row("계약 보증금", won(d.amount))}
          {row("직접 청소", d.clean_fail ? "미완료" : "완료")}
          {row("모든 물품 제자리 복귀", d.restore_fail ? "미완료" : "완료")}
          <div className="border-t border-line pt-2" />
          {row(`점주 지급${d.host_share ? " · 청소·원상복구 미이행 50%" : ""}`, won(d.host_share))}
          {row("대여자 반환", won(d.amount - d.host_share), true)}
          {damage && (
            <>
              <div className="border-t border-line pt-2" />
              {row("파손 합의금 · 보증금과 별도 정산", d.damage_amount == null ? "합의 중" : won(d.damage_amount))}
            </>
          )}
        </dl>
      )}

      {damage && (
        <div className="mt-4 flex gap-3 rounded-xl bg-amber-50 p-3 text-sm">
          {d.issue_photo && (
            <div className="relative size-16 shrink-0 overflow-hidden rounded-lg">
              <Image src={d.issue_photo} alt="파손 사진" fill sizes="64px" className="object-cover" />
            </div>
          )}
          <p><span className="font-semibold">파손 내용</span><br />{d.issue_reason}</p>
        </div>
      )}
    </div>
  );
}
