"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import { sendMessageAction, type FormState } from "@/app/actions.ts";

type Msg = { id: number; mine: boolean; body: string; at: string };

export default function ChatRoom({ bookingId, messages, otherName }: { bookingId: number; messages: Msg[]; otherName: string }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(sendMessageAction, null);

  // ponytail: 4s polling; swap for SSE/WebSocket if this ever leaves the demo laptop.
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [router]);
  // Braces matter: newer Chrome returns a Promise from scrollIntoView, which React would call as cleanup.
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length]);
  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <>
      <ol className="flex-1 space-y-3 py-6" aria-live="polite">
        {messages.length === 0 && <li className="py-10 text-center text-muted">첫 메시지를 보내 보세요.</li>}
        {messages.map((m) => (
          <li key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
            {!m.mine && <span className="mb-1 text-xs text-muted">{otherName}</span>}
            <p className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${m.mine ? "rounded-br-md bg-brand-50" : "rounded-bl-md bg-neutral-100"}`}>
              {m.body}
            </p>
            <span className="mt-1 text-[11px] text-muted">{m.at.slice(5, 16).replace("-", "/")}</span>
          </li>
        ))}
      </ol>
      <div ref={end} />

      <form ref={form} action={action} className="sticky bottom-20 md:bottom-4 flex items-end gap-2 rounded-2xl border border-line bg-white p-2 shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
        <input type="hidden" name="id" value={bookingId} />
        <label className="sr-only" htmlFor="body">메시지</label>
        <textarea id="body" name="body" rows={2} required maxLength={1000}
          placeholder="월요일 9시에 머신 사용법을 잠깐 알려주실 수 있을까요? 원두와 우유는 제가 가져갈게요."
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
          className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 outline-none" />
        <button disabled={pending} aria-label="보내기" className="btn-brand grid size-11 shrink-0 place-items-center rounded-xl text-white disabled:opacity-60">
          <SendHorizontal className="size-5" />
        </button>
      </form>
      {state?.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
    </>
  );
}
