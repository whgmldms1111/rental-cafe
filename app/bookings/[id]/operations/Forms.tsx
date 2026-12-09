"use client";

import { useActionState, useState } from "react";
import { completeDepositAction, confirmReturnAction, saveCheckoutAction, saveSalesAction, type FormState } from "@/app/actions.ts";

const input = "w-full rounded-lg border border-neutral-300 px-3 py-2 outline-none focus:border-ink";

/** 바리스타의 회차별 판매 기록. */
export function SalesForm({ id, date, initial }: {
  id: number; date: string; initial: { menu: string; prepared: number | ""; sold: number | ""; comment: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSalesAction, null);
  return (
    <form action={action} className="grid gap-2 text-sm sm:grid-cols-[1fr_88px_88px]">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="date" value={date} />
      <label><span className="mb-1 block text-xs text-muted">메뉴</span><input name="menu" defaultValue={initial.menu} className={input} /></label>
      <label><span className="mb-1 block text-xs text-muted">준비 수량</span><input name="prepared" type="number" min={0} inputMode="numeric" defaultValue={initial.prepared} required className={input} /></label>
      <label><span className="mb-1 block text-xs text-muted">판매 수량</span><input name="sold" type="number" min={0} inputMode="numeric" defaultValue={initial.sold} required className={input} /></label>
      <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">손님 반응 한 줄</span>
        <input name="comment" maxLength={200} defaultValue={initial.comment} placeholder="예: 다음 주에는 덜 단 버전도 준비" className={input} /></label>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button disabled={pending} className="rounded-lg border border-ink px-4 py-2 font-semibold hover:bg-neutral-100 disabled:opacity-60">
          {pending ? "저장 중…" : "판매 기록 저장"}
        </button>
        {state?.ok && <span className="text-emerald-700">저장했어요</span>}
        {state?.error && <span role="alert" className="text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}

/** 대여자의 회차별 마감 확인. */
export function CheckoutForm({ id, date, cleaned, restored }: { id: number; date: string; cleaned: boolean; restored: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCheckoutAction, null);
  const box = "size-4 accent-[var(--color-ink)]";
  return (
    <form action={action} className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="date" value={date} />
      <label className="flex items-center gap-2"><input type="checkbox" name="cleaned" defaultChecked={cleaned} className={box} /> 직접 청소 완료</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="restored" defaultChecked={restored} className={box} /> 모든 물품 제자리 복귀</label>
      <button disabled={pending} className="rounded-lg border border-ink px-3 py-1.5 font-semibold hover:bg-neutral-100 disabled:opacity-60">
        {pending ? "저장 중…" : "마감 확인 저장"}
      </button>
      {state?.ok && <span className="text-emerald-700">저장했어요</span>}
      {state?.error && <span role="alert" className="text-red-700">{state.error}</span>}
    </form>
  );
}

/** 운영자 처리(시연): 보증금 정산 완료. 파손 건은 합의한 배상액을 함께 적는다. */
export function SettleForm({ id, damage }: { id: number; damage: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(completeDepositAction, null);
  return (
    <form action={action} className="space-y-2 text-sm">
      <input type="hidden" name="id" value={id} />
      {damage && (
        <label className="block"><span className="mb-1 block text-xs text-muted">합의한 파손 배상액 (원) · 보증금과 별도</span>
          <input name="damageAmount" inputMode="numeric" required placeholder="예: 80000" className={input} /></label>
      )}
      <button disabled={pending} className="w-full rounded-xl border border-ink py-3 font-semibold hover:bg-neutral-100 disabled:opacity-60">
        {pending ? "처리 중…" : "보증금 정산 완료 처리 (운영자 · 시연)"}
      </button>
      {state?.error && <p role="alert" className="text-red-700">{state.error}</p>}
    </form>
  );
}

const ISSUE_PHOTOS = ["/photos/machine-black.jpg", "/photos/paper-cups.jpg", "/photos/rustic-walls.jpg"];

/** 점주의 마지막 반납 확인: 청소·원상복구 미이행(보증금 50:50)과 파손(별도 합의)을 구분. */
export function ReturnForm({ id, cleanedAll, restoredAll }: { id: number; cleanedAll: boolean; restoredAll: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(confirmReturnAction, null);
  const [cleanFail, setCleanFail] = useState(!cleanedAll);
  const [restoreFail, setRestoreFail] = useState(!restoredAll);
  const [damage, setDamage] = useState(false);
  const toggle = (on: boolean, set: (v: boolean) => void, label: string) => (
    <button type="button" role="checkbox" aria-checked={on} onClick={() => set(!on)}
      className={`rounded-xl border-2 px-3 py-2.5 text-left font-semibold ${on ? "border-ink" : "border-line text-muted"}`}>
      {on ? "☑" : "☐"} {label}
    </button>
  );
  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="cleanFail" value={cleanFail ? "1" : "0"} />
      <input type="hidden" name="restoreFail" value={restoreFail ? "1" : "0"} />
      <input type="hidden" name="damage" value={damage ? "1" : "0"} />
      <p className="text-muted">입실·마감 사진과 대여자의 마감 확인을 비교해 해당하는 항목만 표시하세요.</p>
      <div className="grid gap-2">
        {toggle(cleanFail, setCleanFail, "청소 미완료")}
        {toggle(restoreFail, setRestoreFail, "원상복구 미완료")}
        {toggle(damage, setDamage, "장비·비품 파손")}
      </div>
      <p className="rounded-lg bg-neutral-50 p-3">
        {cleanFail || restoreFail ? "보증금의 50%는 점주에게, 50%는 대여자에게 돌아가요(한 번만 적용)." : "청소·원상복구가 끝났다면 보증금은 대여자에게 전액 반환돼요."}
        {damage && " 파손은 사진·내용을 확인한 뒤 배상액을 별도로 합의해요."}
      </p>
      {damage && (
        <>
          <textarea name="damageNote" rows={2} required placeholder="예: 그라인더 호퍼에 금이 갔어요" className={input} />
          <fieldset>
            <legend className="mb-1 text-xs text-muted">파손 사진 (시연용 예시 중 선택)</legend>
            <div className="flex gap-2">
              {ISSUE_PHOTOS.map((p, i) => (
                <label key={p} className="cursor-pointer">
                  <input type="radio" name="photo" value={p} defaultChecked={i === 0} className="peer sr-only" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p} alt={`파손 사진 예시 ${i + 1}`} className="size-16 rounded-lg object-cover ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink" />
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      <button disabled={pending} className="w-full rounded-xl bg-ink py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "확인 중…" : "반납 확인 완료"}
      </button>
      {state?.error && <p role="alert" className="text-red-700">{state.error}</p>}
    </form>
  );
}
