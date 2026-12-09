"use client";

import { useActionState } from "react";
import { updatePricingAction, type FormState } from "@/app/actions.ts";

const field = "w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-ink";

/** 좌석 수·입지 특성·1회 대여료 수정. 20석 이상은 200,000원부터(서버에서도 검사). */
export default function PricingForm({ cafeId, seats, price, locationNote }: { cafeId: string; seats: number; price: number; locationNote: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updatePricingAction, null);
  return (
    <form action={action} className="rounded-3xl border border-line p-6 text-sm">
      <input type="hidden" name="cafeId" value={cafeId} />
      <p className="font-semibold">좌석·입지·대여료</p>
      <p className="mt-1 text-muted">20석 이상 매장은 1회 200,000원부터예요. 인기 상권이면 최종 금액을 더 높게 정할 수 있어요.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <label><span className="mb-1 block text-xs text-muted">좌석 수</span>
          <input name="seats" type="number" min={0} inputMode="numeric" defaultValue={seats} required className={field} /></label>
        <label><span className="mb-1 block text-xs text-muted">1회 대여료 (원)</span>
          <input name="price" inputMode="numeric" defaultValue={price} required className={field} /></label>
        <label className="col-span-2"><span className="mb-1 block text-xs text-muted">입지 특성</span>
          <input name="locationNote" maxLength={40} defaultValue={locationNote} placeholder="예: 역세권 · 유동인구 많음" className={field} /></label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button disabled={pending} className="rounded-lg border border-ink px-4 py-2 font-semibold hover:bg-neutral-100 disabled:opacity-60">
          {pending ? "저장 중…" : "저장"}
        </button>
        {state?.ok && <span className="text-emerald-700">저장했어요. 이미 맺은 예약 금액은 그대로예요.</span>}
        {state?.error && <span role="alert" className="text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}
