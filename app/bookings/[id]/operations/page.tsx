import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, ChevronLeft, CircleCheck, Repeat, Star, TriangleExclamationPoint } from "lucide-react";
import {
  getDb, getBooking, getCafe, getUser, opLogsOf, blockedMap, confirmedMap, salesOf, depositOf, quoteOf, checkoutsOf,
} from "@/lib/db.ts";
import { addMonths, DEPOSIT, FEE_RATE, fmtDate, fmtMonth, periodDates, quote, todayKST, WEEKDAYS, weekdayOf, won } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import ExampleBadge from "@/components/ExampleBadge.tsx";
import DepositTimeline from "@/components/DepositTimeline.tsx";
import { CheckoutForm, ReturnForm, SalesForm, SettleForm } from "./Forms.tsx";

export default async function OperationsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const b = getBooking(db, Number(id));
  if (!b || b.status !== "confirmed") notFound();
  const cafe = getCafe(db, b.cafe_id)!;
  const me = await currentUser();
  if (me.id !== b.renter_id && me.id !== cafe.host_id) notFound();
  const isHost = me.id === cafe.host_id;
  const renter = getUser(db, b.renter_id)!;
  const logs = new Map(opLogsOf(db, b.id).map((l) => [l.date, l]));
  const sales = new Map(salesOf(db, b.id).map((s) => [s.date, s]));
  const deposit = depositOf(db, b.id);
  const checkouts = new Map(checkoutsOf(db, b.id).map((c) => [c.date, c]));
  const allChecked = (k: "cleaned" | "restored") => b.dates.every((d) => checkouts.get(d)?.[k]);
  const today = todayKST();
  const ended = b.dates.at(-1)! < today;
  const q = quoteOf(b);

  // 재계약: same weekday, first free date of the month after the last round, 1-month period.
  const wd = weekdayOf(b.dates[0]);
  const nextMonth = addMonths(b.dates.at(-1)!.slice(0, 7), 1);
  const blocked = [...blockedMap(db, cafe.id).keys()];
  const confirmed = [...confirmedMap(db, cafe.id).keys()];
  // Same numbers the apply sheet shows for "start = first free day, 1개월".
  const firstSameDay = Array.from({ length: 7 }, (_, i) => `${nextMonth}-0${i + 1}`).find((d) => weekdayOf(d) === wd)!;
  const renewStart = periodDates(firstSameDay, 1, blocked, confirmed).find((d) => d > today);
  const renewDates = renewStart ? periodDates(renewStart, 1, blocked, confirmed) : [];
  const renewQ = quote({ price: cafe.price, count: renewDates.length, discountRate: 0, deposit: DEPOSIT, feeRate: FEE_RATE });

  return (
    <div className="mx-auto max-w-[1180px] px-5 md:px-10 py-6 md:py-12">
      <Link href={`/bookings/${b.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> 예약 상세
      </Link>
      <h1 className="text-[28px] md:text-[40px] font-bold tracking-tight">이용·판매 기록</h1>
      <p className="mt-2 text-muted md:text-lg">
        {cafe.name} · {b.brand}({renter.name}) · 매주 {WEEKDAYS[wd]}요일 {b.count}회.{" "}
        {isHost ? "회차마다 입실·마감 상태와 판매 기록을 확인하고, 마지막에 반납을 확인해요." : "회차마다 판매 수량과 손님 반응을 남겨 두세요."}
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <section className="space-y-5">
          {b.dates.map((d, i) => {
            const log = logs.get(d);
            const sale = sales.get(d);
            const past = d < today;
            return (
              <article key={d} className="rounded-3xl border border-line p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-lg font-semibold">{i + 1}회차 · {fmtDate(d)}</p>
                  {log?.issue ? (
                    <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900"><TriangleExclamationPoint className="size-3.5" /> 이상 신고 · 처리 완료</span>
                  ) : past ? (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900"><CircleCheck className="size-3.5" /> 영업 완료</span>
                  ) : (
                    <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-muted">예정</span>
                  )}
                </div>

                {log ? (
                  <div className="mt-4 flex flex-col sm:flex-row gap-4">
                    <figure className="relative h-40 sm:h-28 sm:w-40 shrink-0 overflow-hidden rounded-xl">
                      <Image src={log.photo} alt={`${fmtDate(d)} 마감 사진`} fill sizes="160px" className="object-cover" />
                      <figcaption className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">마감 사진</figcaption>
                    </figure>
                    <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[72px_1fr]">
                      <dt className="text-muted">입실 상태</dt><dd>{log.checkin}</dd>
                      <dt className="text-muted">마감</dt><dd>{log.checkout}</dd>
                      {log.note && (<><dt className="text-muted">메모</dt><dd className={log.issue ? "text-amber-900" : ""}>{log.note}</dd></>)}
                    </dl>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button disabled className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-muted"><Camera className="size-4" /> 입실·마감 사진</button>
                    <ExampleBadge />
                    <span className="text-xs text-muted">사진 등록은 이용일에 열려요</span>
                  </div>
                )}

                {/* 마감 확인: 대여자가 직접, 점주는 사진과 비교 */}
                <div className="mt-5 border-t border-line pt-4">
                  <p className="mb-2 text-sm font-semibold">마감 확인</p>
                  {!isHost && d <= today ? (
                    <CheckoutForm id={b.id} date={d} cleaned={!!checkouts.get(d)?.cleaned} restored={!!checkouts.get(d)?.restored} />
                  ) : d <= today ? (
                    <p className="flex flex-wrap gap-2 text-sm">
                      {([["cleaned", "직접 청소"], ["restored", "물품 제자리 복귀"]] as const).map(([k, t]) => (
                        <span key={k} className={`rounded-full px-2.5 py-1 font-semibold ${checkouts.get(d)?.[k] ? "bg-emerald-100 text-emerald-900" : "bg-neutral-100 text-muted"}`}>
                          {t} {checkouts.get(d)?.[k] ? "완료" : "미확인"}
                        </span>
                      ))}
                    </p>
                  ) : (
                    <p className="text-sm text-muted">영업을 마친 뒤 직접 청소 완료와 모든 물품 제자리 복귀를 확인해요.</p>
                  )}
                </div>

                {/* 판매 기록 */}
                <div className="mt-5 border-t border-line pt-4">
                  <p className="mb-2 text-sm font-semibold">판매 기록</p>
                  {!isHost && past ? (
                    <SalesForm id={b.id} date={d} initial={{ menu: sale?.menu ?? b.menu, prepared: sale?.prepared ?? "", sold: sale?.sold ?? "", comment: sale?.comment ?? "" }} />
                  ) : sale ? (
                    <p className="text-[15px]">
                      <span className="font-semibold">{sale.menu}</span> {sale.prepared}잔 준비, <span className="font-semibold">{sale.sold}잔 판매</span>
                      {sale.comment && <span className="text-muted"> · {sale.comment}</span>}
                    </p>
                  ) : (
                    <p className="text-sm text-muted">{past ? "아직 기록이 없어요." : "영업을 마친 뒤 기록할 수 있어요."}</p>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        <aside className="space-y-6">
          <div className="rounded-3xl border border-line p-6">
            <p className="mb-4 font-semibold">{isHost ? "정산 내역" : "결제 내역"}</p>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt>기본 대여료 · {won(b.price)} × {b.count}회</dt><dd className="tabular-nums">{won(q.base)}</dd></div>
              {q.discount > 0 && <div className="flex justify-between"><dt>장기 할인</dt><dd className="tabular-nums">−{won(q.discount)}</dd></div>}
              {isHost ? (
                <>
                  {q.fee > 0 && <div className="flex justify-between"><dt>점주 부담 수수료</dt><dd className="tabular-nums">−{won(q.fee)}</dd></div>}
                  <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>점주 정산 예정액</dt><dd className="tabular-nums">{won(q.payout)}</dd></div>
                </>
              ) : (
                <>
                  {q.deposit > 0 && <div className="flex justify-between"><dt>반환 예정 보증금</dt><dd className="tabular-nums">+{won(q.deposit)}</dd></div>}
                  <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>결제한 금액</dt><dd className="tabular-nums">{won(q.pay)}</dd></div>
                </>
              )}
            </dl>
          </div>

          <div className="rounded-3xl border border-line p-6">
            <p className="mb-4 font-semibold">반납 · 보증금</p>
            <DepositTimeline d={deposit} lastDate={b.dates.at(-1)!} />
            {isHost && deposit?.status === "held" && ended && (
              <div className="mt-5 border-t border-line pt-5"><ReturnForm id={b.id} cleanedAll={allChecked("cleaned")} restoredAll={allChecked("restored")} /></div>
            )}
            {isHost && deposit?.status === "held" && !ended && <p className="mt-4 text-sm text-muted">마지막 이용일이 지나면 반납을 확인할 수 있어요.</p>}
            {(deposit?.status === "return_due" || deposit?.status === "inspecting") && (
              <div className="mt-5 border-t border-line pt-5"><SettleForm id={b.id} damage={deposit.status === "inspecting"} /></div>
            )}
          </div>

          {ended && (
            <div className="rounded-3xl border border-line p-6">
              <p className="mb-1 flex items-center gap-2 font-semibold"><Repeat className="size-5" /> 같은 카페로 이어서 영업하기</p>
              {renewDates.length ? (
                <>
                  <p className="text-sm text-muted">{fmtDate(renewStart!, false)}부터 1개월, 이용할 수 있는 {WEEKDAYS[wd]}요일이에요.</p>
                  <p className="mt-3 text-sm">{renewDates.map((d) => fmtDate(d, false)).join(" · ")}</p>
                  <p className="mt-1 font-semibold tabular-nums">{renewDates.length}회 · 결제 예정 {won(renewQ.pay)}</p>
                  <p className="text-xs text-muted">2개월 이상으로 늘리면 매장 설정에 따라 장기 할인이 붙어요.</p>
                  {!isHost && (
                    <Link href={`/cafes/${cafe.id}/apply?mode=period&start=${renewStart}`} className="btn-brand mt-4 block rounded-xl py-3.5 text-center font-semibold text-white">
                      같은 카페로 재계약 신청
                    </Link>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted">{fmtMonth(nextMonth)}에는 남은 {WEEKDAYS[wd]}요일이 없어요.</p>
              )}
              <div className="mt-5 border-t border-line pt-5">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">상호 후기 <ExampleBadge /></p>
                <div className="flex gap-1 text-neutral-300">{Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-6" />)}</div>
                <textarea disabled rows={2} placeholder={isHost ? "대여자는 어땠나요?" : "매장과 점주는 어땠나요?"} className="mt-2 w-full rounded-lg border border-line p-2 text-sm" />
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
