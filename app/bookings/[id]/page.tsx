import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarCheck, Check, ChevronLeft, Clock, Info, Lock, MessageCircle, Receipt, TriangleExclamationPoint } from "lucide-react";
import { getDb, getBooking, getCafe, getUser, paymentsOf, staleDates, quoteOf, unreadCount, depositOf } from "@/lib/db.ts";
import { fmtDate, periodEnd, WEEKDAYS, weekdayOf, won } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import { decideAction } from "@/app/actions.ts";
import StatusBadge from "@/components/StatusBadge.tsx";
import SubmitButton from "@/components/SubmitButton.tsx";
import SwitchPrompt from "@/components/SwitchPrompt.tsx";
import PriceBreakdown from "@/components/PriceBreakdown.tsx";
import DepositTimeline from "@/components/DepositTimeline.tsx";
import PayForm from "./PayForm.tsx";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const b = getBooking(db, Number(id));
  if (!b) notFound();
  const cafe = getCafe(db, b.cafe_id)!;
  const me = await currentUser();
  const isRenter = me.id === b.renter_id;
  const isHost = me.id === cafe.host_id;
  const renter = getUser(db, b.renter_id)!;
  if (!isRenter && !isHost) {
    return <SwitchPrompt title="이 예약의 대여자나 점주만 볼 수 있어요." uid={renter.id} label={`${renter.name} 계정으로 보기`} next={`/bookings/${b.id}`} />;
  }
  const q = quoteOf(b);
  const payments = paymentsOf(db, b.id);
  const lastFailed = b.status === "approved" && payments.at(-1)?.status === "failed";
  const stale = staleDates(db, b);
  const reselect = `/cafes/${cafe.id}/apply?mode=${b.mode}&month=${b.dates[0].slice(0, 7)}`;
  const bad = b.status === "needs_reselect" ? b.conflict_dates : stale;
  const unread = b.status === "confirmed" ? unreadCount(db, b.id, me.id) : 0;
  const plan = b.mode === "period"
    ? `월 단위 정기 ${b.months}개월 · ${fmtDate(b.dates[0], false)}~${fmtDate(periodEnd(b.dates[0], b.months), false)} · 매주 ${WEEKDAYS[weekdayOf(b.dates[0])]}요일`
    : "날짜 직접 선택";

  const steps = [
    { t: "신청", done: true },
    { t: "점주 승인", done: ["approved", "confirmed"].includes(b.status), fail: b.status === "rejected" },
    { t: "결제", done: b.status === "confirmed", fail: b.status === "needs_reselect" || lastFailed },
    { t: "예약 확정 · 채팅", done: b.status === "confirmed" },
  ];

  const message = {
    pending: { icon: Clock, tone: "bg-amber-50", t: isHost ? "신청 내용과 정산 예정액을 확인하고 승인하거나 거절해 주세요." : "점주가 신청 내용을 확인하고 있어요.", d: "승인되면 이 화면에서 결제할 수 있어요. 아직 날짜는 잠기지 않았어요." },
    approved: lastFailed
      ? { icon: TriangleExclamationPoint, tone: "bg-red-50", t: isHost ? "대여자의 결제가 실패해 다시 시도를 기다리고 있어요." : "최근 결제가 승인되지 않았어요. 다시 시도해 주세요.", d: "날짜는 잠기지 않았고 채팅도 아직 열리지 않아요." }
      : { icon: Check, tone: "bg-sky-50", t: isHost ? "승인했어요. 대여자의 결제를 기다리고 있어요." : "점주가 승인했어요. 조건과 금액을 확인하고 결제해 주세요.", d: "결제가 끝나야 날짜가 확정되고 채팅이 열려요. 그 전에 다른 예약이 먼저 확정되면 날짜를 다시 골라야 해요." },
    confirmed: { icon: CalendarCheck, tone: "bg-emerald-50", t: "예약이 확정됐어요.", d: "대여자와 점주 달력에 같은 날짜로 표시되고, 이 예약 전용 채팅이 열렸어요." },
    rejected: { icon: Info, tone: "bg-neutral-100", t: "점주가 이번 신청을 거절했어요.", d: "결제는 진행되지 않아요. 다른 일정이나 카페를 찾아보세요." },
    needs_reselect: { icon: TriangleExclamationPoint, tone: "bg-red-50", t: "일정을 다시 선택해야 해요.", d: "그 사이 다른 예약이 확정되었거나 점주 일정이 생겼어요. 어떤 날짜도 확정·청구되지 않았어요." },
  }[b.status];

  return (
    <div className="mx-auto max-w-[1180px] px-5 md:px-10 py-6 md:py-12">
      <Link href={isHost ? "/host" : "/bookings"} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> {isHost ? "매장 관리" : "내 예약"}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] md:text-[40px] font-bold tracking-tight">계약·예약 상세</h1>
        <StatusBadge status={b.status} />
      </div>

      <ol className="mt-8 flex items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s.t} className="flex flex-1 items-center gap-2">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
              s.fail ? "bg-red-500 text-white" : s.done ? "bg-ink text-white" : "bg-neutral-200 text-muted"}`}>
              {s.done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`hidden sm:inline ${s.done ? "font-semibold" : "text-muted"}`}>{s.t}</span>
            {i < steps.length - 1 && <span className={`h-px flex-1 ${s.done ? "bg-ink" : "bg-line"}`} />}
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-col md:flex-row gap-10 lg:gap-16">
        <div className="min-w-0 flex-1 space-y-10">
          <div className={`flex gap-3 rounded-2xl p-5 ${message.tone}`}>
            <message.icon className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-semibold">{message.t}</p>
              <p className="mt-1 text-sm text-muted">{message.d}</p>
              {bad.length > 0 && <p className="mt-2 text-sm font-medium text-red-800">이용할 수 없게 된 날짜: {bad.map((d) => fmtDate(d)).join(", ")}</p>}
              {isRenter && (b.status === "needs_reselect" || b.status === "rejected") && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={reselect} className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white">날짜 다시 선택하기</Link>
                  <Link href="/" className="rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold">다른 카페 찾기</Link>
                </div>
              )}
            </div>
          </div>

          {/* 1:1 채팅 — 결제 성공(예약 확정) 후에만 */}
          <section className="flex items-center gap-4 rounded-2xl border border-line p-5">
            {b.status === "confirmed" ? (
              <>
                <MessageCircle className="size-6 shrink-0" strokeWidth={1.5} />
                <div className="flex-1">
                  <p className="font-semibold">{isRenter ? `${cafe.name} 점주와 대화` : `${renter.name}님과 대화`}</p>
                  <p className="text-sm text-muted">이 계약의 모든 회차, 반납과 보증금 문의까지 한 대화방에서 이어져요.</p>
                </div>
                <Link href={`/bookings/${b.id}/chat`} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white">
                  {isRenter ? "점주와 채팅" : "대여자와 채팅"}
                  {unread > 0 && <span className="rounded-full bg-brand-500 px-1.5 text-xs">{unread}</span>}
                </Link>
              </>
            ) : (
              <>
                <Lock className="size-6 shrink-0 text-muted" strokeWidth={1.5} />
                <div>
                  <p className="font-semibold text-muted">결제가 완료되면 채팅할 수 있어요</p>
                  <p className="text-sm text-muted">점주 승인과 결제가 모두 끝나 예약이 확정되면 1:1 대화방이 열려요.</p>
                </div>
              </>
            )}
          </section>

          <section>
            <h2 className="mb-1 text-lg font-semibold">이용 날짜 · {b.count}회</h2>
            <p className="mb-3 text-sm text-muted">{plan}</p>
            <div className="flex flex-wrap gap-2">
              {b.dates.map((d) => (
                <span key={d} className={`rounded-xl border px-3 py-2 text-sm ${
                  bad.includes(d) ? "border-red-300 bg-red-50 text-red-800 line-through"
                  : b.status === "confirmed" ? "border-neutral-800 bg-neutral-800 text-white" : "border-line"}`}>
                  {fmtDate(d)}
                </span>
              ))}
            </div>
            {b.status === "confirmed" && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/bookings/${b.id}/operations`} className="rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold">회차별 이용·판매 기록</Link>
                {isRenter && <Link href={`/bookings/${b.id}/share`} className="rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold">영업일 공유 카드 만들기</Link>}
              </div>
            )}
          </section>

          <section className="border-t border-line pt-10">
            <h2 className="mb-4 text-lg font-semibold">양쪽이 합의하는 조건</h2>
            <dl className="grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-[120px_1fr]">
              <dt className="text-muted">대여자</dt><dd>{renter.name} · {b.brand}</dd>
              <dt className="text-muted">판매 메뉴</dt><dd>{b.menu}</dd>
              <dt className="text-muted">이용 시간</dt><dd>{b.open}–{b.close} (준비·청소 포함)</dd>
              <dt className="text-muted">사용 장비</dt><dd>{b.equipment.join(", ") || "없음"}</dd>
              {b.note && (<><dt className="text-muted">남긴 말</dt><dd>{b.note}</dd></>)}
              <dt className="text-muted">이용·취소·파손</dt>
              <dd><ul className="list-disc space-y-1.5 pl-5">{b.terms.map((t) => <li key={t}>{t}</li>)}</ul></dd>
            </dl>
            <p className="mt-4 text-xs text-muted">신청 시점의 조건과 금액으로 보관돼요. 이후 매장 가격이나 할인 설정이 바뀌어도 이 예약의 금액은 그대로예요.</p>
          </section>

          {isHost && b.status === "pending" && (
            <div className="flex gap-2 border-t border-line pt-8">
              <form action={decideAction}>
                <input type="hidden" name="id" value={b.id} /><input type="hidden" name="approve" value="0" />
                <SubmitButton className="rounded-xl border border-ink px-6 py-3 font-semibold">거절</SubmitButton>
              </form>
              <form action={decideAction}>
                <input type="hidden" name="id" value={b.id} /><input type="hidden" name="approve" value="1" />
                <SubmitButton pendingText="승인 중…" className="rounded-xl bg-ink px-6 py-3 font-semibold text-white">승인하기</SubmitButton>
              </form>
            </div>
          )}

          {b.status === "confirmed" && (
            <section className="border-t border-line pt-10">
              <h2 className="mb-4 text-lg font-semibold">보증금</h2>
              <DepositTimeline d={depositOf(db, b.id)} lastDate={b.dates.at(-1)!} />
            </section>
          )}

          {payments.length > 0 && (
            <section className="border-t border-line pt-10">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Receipt className="size-5" /> 결제 내역</h2>
              <ul className="divide-y divide-line text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between py-3">
                    <span>{p.created_at.slice(0, 16)} · 테스트 결제 {p.status === "success" ? "성공" : <span className="text-red-700">실패</span>}</span>
                    <span className={`tabular-nums ${p.status === "success" ? "font-semibold" : "text-muted line-through"}`}>{won(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="w-full md:w-[380px] lg:w-[420px] shrink-0">
          <div className="md:sticky md:top-28 rounded-3xl border border-line p-7">
            <div className="flex gap-4 border-b border-line pb-5">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-xl">
                <Image src={cafe.photos[0].src} alt="" fill sizes="80px" className="object-cover" />
              </div>
              <div className="text-sm">
                <Link href={`/cafes/${cafe.id}`} className="text-base font-semibold hover:underline">{cafe.name}</Link>
                <p className="text-muted">{cafe.area} · 서울 {cafe.district}</p>
              </div>
            </div>
            <div className="py-5">
              <p className="mb-3 font-semibold">{isHost ? "정산 예정 내역" : "요금 상세"}</p>
              <PriceBreakdown q={q} price={b.price} count={b.count} discountRate={b.discount_rate} viewer={isHost ? "host" : "renter"}
                payLabel={b.status === "confirmed" ? "결제한 금액" : b.status === "approved" ? "지금 결제할 금액" : "결제 예정액"} />
            </div>
            {isRenter && b.status === "approved" && <PayForm id={b.id} pay={q.pay} />}
            {isHost && b.status === "approved" && <p className="rounded-xl bg-sky-50 p-3 text-sm font-medium text-sky-900">결제 대기 중 · 대여자가 결제하면 확정돼요</p>}
            {b.status === "confirmed" && (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900"><Check className="size-4" /> 결제 완료 · 예약 확정</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
