"use client";

import { useActionState } from "react";
import { CreditCard } from "lucide-react";
import { payAction, type FormState } from "@/app/actions.ts";
import { won } from "@/lib/logic.ts";

export default function PayForm({ id, pay }: { id: number; pay: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(payAction, null);
  const card = (value: string, title: string, desc: string, checked = false) => (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-4 has-[:checked]:border-ink has-[:checked]:bg-neutral-50">
      <input type="radio" name="card" value={value} defaultChecked={checked} className="size-4 accent-[var(--color-ink)]" />
      <CreditCard className="size-5" strokeWidth={1.5} />
      <span className="text-sm"><span className="block font-semibold">{title}</span><span className="text-muted">{desc}</span></span>
    </label>
  );

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted">테스트 결제라 실제로 돈이 나가지 않아요. 결제 직전에 모든 날짜가 아직 비어 있는지 다시 확인해요.</p>
      {card("ok", "테스트 카드 ···· 4242", "테스트 결제 성공", true)}
      {card("fail", "테스트 카드 ···· 0002", "잔액 부족으로 실패하는 카드")}
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button disabled={pending} className="btn-brand w-full rounded-xl py-4 font-semibold text-white disabled:opacity-60">
        {pending ? "결제하는 중…" : `테스트 결제하기 · ${won(pay)}`}
      </button>
    </form>
  );
}
