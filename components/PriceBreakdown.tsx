import { won, type Quote } from "@/lib/logic.ts";

type Props = {
  q: Quote;
  price: number;
  count: number;
  discountRate: number;
  viewer: "renter" | "host";
  payLabel?: string; // "결제 예정액" | "지금 결제할 금액" | "결제한 금액"
};

// One breakdown for apply summary, host review, booking detail and payment.
// Every number is labelled and right-aligned, so meaning never depends on color.
export default function PriceBreakdown({ q, price, count, discountRate, viewer, payLabel = "결제 예정액" }: Props) {
  const legacy = q.deposit === 0 && q.fee === 0 && q.base > 0;
  const Row = ({ label, value, strong, sub }: { label: string; value: string; strong?: boolean; sub?: boolean }) => (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "border-t border-line pt-3 font-semibold" : ""} ${sub ? "text-muted" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums text-right">{value}</dd>
    </div>
  );

  return (
    <div className="text-[15px]">
      <dl className="space-y-2.5">
        <Row label={`기본 대여료 · ${won(price)} × ${count}회`} value={won(q.base)} />
        {q.discount > 0 && (
          <>
            <Row label={`장기 할인 · ${Math.round(discountRate * 100)}%`} value={`−${won(q.discount)}`} />
            <Row label="할인 후 대여료" value={won(q.rental)} strong />
          </>
        )}
        {viewer === "renter" ? (
          <>
            {q.deposit > 0 && <Row label="반환 예정 보증금 · 계약당 1회" value={`+${won(q.deposit)}`} />}
            <Row label={payLabel} value={won(q.pay)} strong />
          </>
        ) : (
          <>
            {q.fee > 0 && <Row label={`점주 부담 수수료 · 할인 후 대여료의 ${Math.round((q.fee / q.rental) * 100)}%`} value={`−${won(q.fee)}`} />}
            <Row label="점주 정산 예정액" value={won(q.payout)} strong />
          </>
        )}
      </dl>
      {legacy ? (
        <p className="mt-3 text-xs text-muted">이전 요금 기준으로 맺은 계약이라 보증금·수수료가 붙지 않아요.</p>
      ) : viewer === "renter" && q.deposit > 0 ? (
        <p className="mt-3 text-xs text-muted">보증금은 마지막 반납 확인 뒤 돌려받아요. 영업일의 음료 판매 대금은 별도예요.</p>
      ) : null}
    </div>
  );
}
