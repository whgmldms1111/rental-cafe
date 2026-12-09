import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleCheck, Clock, MessageCircle, Store, TriangleExclamationPoint } from "lucide-react";
import {
  getDb, cafesOfHost, bookingsOfCafe, blockedMap, confirmedMap, getUser, staleDates, getBooking, nextRental, quoteOf, unreadCount,
  type Booking,
} from "@/lib/db.ts";
import { addMonths, fmtDate, fmtMonth, hasEquip, LONG_DISCOUNT, todayKST, WEEKDAYS, won } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import { approveCafeAction, decideAction, toggleBlockedAction, toggleDiscountAction } from "@/app/actions.ts";
import PricingForm from "./PricingForm.tsx";
import PriceBreakdown from "@/components/PriceBreakdown.tsx";
import MonthGrid from "@/components/MonthGrid.tsx";
import StatusBadge from "@/components/StatusBadge.tsx";
import SubmitButton from "@/components/SubmitButton.tsx";
import SwitchPrompt from "@/components/SwitchPrompt.tsx";

export default async function HostPage({ searchParams }: { searchParams: Promise<{ month?: string; registered?: string; cafe?: string }> }) {
  const me = await currentUser();
  const db = getDb();
  if (me.role !== "host") return <SwitchPrompt title="사장님 모드에서 볼 수 있는 화면이에요." uid="host-hapjeong" label="합정 골목카페 사장님으로 전환" next="/host" />;
  const sp = await searchParams;
  const mine = cafesOfHost(db, me.id);
  const cafe = mine.find((c) => c.id === sp.cafe) ?? mine[0]; // someone else's or bad id → my first cafe
  const q = (month: string) => `/host?cafe=${cafe!.id}&month=${month}`;
  // 매장 관리에 들어오자마자 보이는 등록 버튼(PC·모바일)
  const topBar = (
    <div className="mb-6 flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-muted">{me.name.replace(/ 사장님$/, "")} 사장님</p>
        <h1 className="text-xl md:text-2xl font-semibold">매장 관리</h1>
      </div>
      <Link href="/host/new" className="btn-brand shrink-0 rounded-xl px-5 py-3 font-semibold text-white">
        {mine.length ? "+ 카페 추가 등록" : "내 카페 등록"}
      </Link>
    </div>
  );
  const registeredBanner = sp.registered === "1" && (
    <div role="status" className="mb-8 flex gap-3 rounded-2xl bg-emerald-50 p-5">
      <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" />
      <div>
        <p className="font-semibold">카페 등록을 신청했어요</p>
        <p className="mt-1 text-sm text-muted">플랫폼이 확인하는 동안 ‘확인 중’으로 보여요. 공개되면 대여자의 카페 검색 결과에 나와요.</p>
      </div>
    </div>
  );

  if (!cafe) {
    return (
      <div className="mx-auto max-w-[1280px] px-5 md:px-10 py-8 md:py-12">
        {topBar}
        <div className="mt-10 rounded-3xl bg-neutral-50 p-8 md:p-12">
          <Store className="size-10 text-muted" strokeWidth={1.5} />
          <p className="mt-4 text-2xl font-semibold">아직 등록한 매장이 없어요</p>
          <p className="mt-2 max-w-xl text-muted">정기휴무일·대여 시간·장비·메뉴·대여료를 입력해 신청하면, 플랫폼이 영업 신고와 장비 상태를 확인한 뒤 공개해요.</p>
          <ol className="mt-6 space-y-2 text-[15px]">
            {["매장 정보 입력", "플랫폼 확인 중", "공개 중 · 대여자 검색에 노출"].map((t, i) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-6 place-items-center rounded-full bg-neutral-200 text-xs font-bold">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  const today = todayKST();
  const bookings = bookingsOfCafe(db, cafe.id);
  const next = nextRental(db, cafe.id, today);
  const awaitingPay = bookings.filter((b) => b.status === "approved");
  // ponytail: fixed prep rule; let hosts write their own line if they ask for it.
  const prepFor = (b: Booking, date: string) =>
    date === b.dates[0] && hasEquip(b.equipment, "에스프레소 머신") ? "머신 사용법 안내" : "장비·재고 상태 확인";
  const shortEquip = (b: Booking) => b.equipment.map((e) => e.replace("에스프레소 ", "")).join("·") || "장비 없음";
  const pending = bookings.filter((b) => b.status === "pending");
  const blocked = blockedMap(db, cafe.id);
  const confirmed = confirmedMap(db, cafe.id);
  // Default calendar month: the newest pending request's month, so the host sees what they're deciding on.
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month! : (pending[0]?.dates[0] ?? today).slice(0, 7);

  const requestsOn = (d: string) => bookings.filter((b) => (b.status === "pending" || b.status === "approved") && b.dates.includes(d)).length;
  const sorted = [...pending, ...bookings.filter((b) => b.status !== "pending")];

  return (
    <div className="mx-auto max-w-[1280px] px-5 md:px-10 py-8 md:py-12">
      {topBar}
      {registeredBanner}
      {mine.length > 1 && (
        <nav aria-label="내 매장" className="mb-8">
          <p className="mb-2 text-sm font-semibold">내 매장 {mine.length}곳</p>
          <ul className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {mine.map((c) => (
              <li key={c.id} className="shrink-0">
                <Link href={`/host?cafe=${c.id}`} aria-current={c.id === cafe.id ? "page" : undefined}
                  className={`block rounded-2xl border-2 px-4 py-2.5 text-sm ${c.id === cafe.id ? "border-brand-500 bg-brand-50" : "border-line hover:border-ink"}`}>
                  <span className="block font-semibold">{c.name}</span>
                  <span className="text-muted">{c.area} · {c.verified ? "공개 중" : "확인 중"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="flex items-center gap-4">
        <div className="relative size-16 md:size-20 shrink-0 overflow-hidden rounded-2xl">
          <Image src={cafe.photos[0].src} alt="" fill sizes="80px" className="object-cover" />
        </div>
        <div>
          <p className="text-sm text-muted">현재 매장</p>
          <h2 className="text-2xl md:text-3xl font-semibold">{cafe.name}</h2>
          <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cafe.verified ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
            {cafe.verified ? <CircleCheck className="size-3.5" /> : <Clock className="size-3.5" />} {cafe.verified ? "공개 중" : "확인 중"}
          </span>
          <p className="text-sm text-muted">매주 {cafe.weekdays.map((d) => WEEKDAYS[d]).join("·")} · {cafe.open}–{cafe.close} · 1회 {won(cafe.price)}</p>
        </div>
        <Link href={`/cafes/${cafe.id}`} className="ml-auto hidden sm:block rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold hover:bg-neutral-100">
          {cafe.verified ? "공개 페이지 보기" : "미리 보기"}
        </Link>
      </div>

      {!cafe.verified && (
        <div className="mt-8 flex flex-col gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold">확인 중 · 플랫폼이 영업 신고·장비 상태·보험 범위를 확인하고 있어요</p>
            <p className="mt-1 text-sm text-muted">공개 전에는 대여자 검색에 나오지 않고 신청도 받지 않아요.</p>
          </div>
          <form action={approveCafeAction}>
            <input type="hidden" name="cafeId" value={cafe.id} />
            <SubmitButton pendingText="승인하는 중…" className="shrink-0 rounded-xl border border-ink bg-white px-5 py-3 text-sm font-semibold hover:bg-neutral-100">
              공개 승인 (운영자 · 시연)
            </SubmitButton>
          </form>
        </div>
      )}

      {/* 다음 대여일 — 날짜와 할 일을 먼저 읽게 */}
      <section className="mt-10 grid gap-4 lg:grid-cols-[1fr_440px]">
        {next ? (
          <div className="rounded-3xl bg-neutral-900 p-7 md:p-9 text-white">
            <p className="text-sm font-semibold text-brand-100">다음 대여일</p>
            <p className="mt-2 text-3xl md:text-[44px] font-bold leading-tight tracking-tight">{fmtDate(next.date)}</p>
            <p className="mt-3 text-lg">
              {getUser(db, next.booking.renter_id)?.name} · {next.booking.brand} · {shortEquip(next.booking)} 사용
            </p>
            <p className="mt-5 inline-block rounded-xl bg-white/10 px-4 py-2.5 text-lg">
              준비할 일: <span className="font-semibold">{prepFor(next.booking, next.date)}</span>
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href={`/bookings/${next.booking.id}/chat`} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-ink">
                <MessageCircle className="size-5" /> 대여자와 채팅
                {unreadCount(db, next.booking.id, me.id) > 0 && <span className="rounded-full bg-brand-500 px-2 text-xs text-white">새 메시지 {unreadCount(db, next.booking.id, me.id)}</span>}
              </Link>
              <Link href={`/bookings/${next.booking.id}`} className="inline-flex items-center rounded-xl border border-white/40 px-5 py-3 font-semibold">예약 상세</Link>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-neutral-100 p-8">
            <p className="text-sm font-semibold text-muted">다음 대여일</p>
            <p className="mt-2 text-2xl font-semibold">아직 확정된 영업일이 없어요</p>
          </div>
        )}
        <div className="space-y-4">
          <div className="rounded-3xl border border-line p-6">
            <p className="font-semibold">결제 대기 {awaitingPay.length}건</p>
            <p className="mt-1 text-sm text-muted">승인했지만 대여자가 아직 결제하지 않은 신청이에요. 날짜는 결제 후에 확정돼요.</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {awaitingPay.map((b) => (
                <li key={b.id}><Link href={`/bookings/${b.id}`} className="underline underline-offset-4">{b.brand} · {fmtDate(b.dates[0], false)}부터 {b.count}회</Link></li>
              ))}
            </ul>
          </div>
          <form action={toggleDiscountAction} className="flex items-center justify-between gap-4 rounded-3xl border border-line p-6">
            <input type="hidden" name="on" value={cafe.long_discount ? "0" : "1"} />
            <input type="hidden" name="cafeId" value={cafe.id} />
            <div>
              <p className="font-semibold">장기 할인 {LONG_DISCOUNT * 100}% {cafe.long_discount ? "적용 중" : "꺼짐"}</p>
              <p className="mt-1 text-sm text-muted">같은 요일로 2개월 이상 정기 계약할 때 할인해요. 이미 들어온 신청에는 영향이 없어요.</p>
            </div>
            <SubmitButton role="switch" aria-checked={!!cafe.long_discount} aria-label="장기 할인"
              className={`relative h-8 w-14 shrink-0 rounded-full transition ${cafe.long_discount ? "bg-ink" : "bg-neutral-300"}`}>
              <span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${cafe.long_discount ? "left-7" : "left-1"}`} />
            </SubmitButton>
          </form>
          <PricingForm key={cafe.id} cafeId={cafe.id} seats={cafe.seats} price={cafe.price} locationNote={cafe.location_note ?? ""} />
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_440px]">
        {/* Requests */}
        <section>
          <h2 className="text-xl font-semibold">
            대여 신청 {pending.length > 0 && <span className="ml-1 rounded-full bg-brand-500 px-2 py-0.5 text-sm text-white">{pending.length}</span>}
          </h2>
          <p className="mt-1 text-sm text-muted">브랜드·메뉴·장비를 확인하고 승인하세요. 승인만으로는 날짜가 잠기지 않고, 대여자가 결제하면 확정돼요.</p>

          <div className="mt-5 space-y-4">
            {sorted.length === 0 && <p className="rounded-2xl bg-neutral-100 p-6 text-center text-muted">아직 들어온 신청이 없어요.</p>}
            {sorted.map((b) => {
              const renter = getUser(db, b.renter_id)!;
              const stale = staleDates(db, b);
              return (
                <article key={b.id} className={`rounded-2xl border p-5 ${b.status === "pending" ? "border-ink shadow-sm" : "border-line"}`}>
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-500 font-bold text-white">{renter.name.slice(0, 1)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{b.brand} <span className="font-normal text-muted">· {renter.name}</span></p>
                      <p className="text-sm text-muted">{renter.intro}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>

                  <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
                    <dt className="text-muted">판매 메뉴</dt><dd className="font-medium">{b.menu}</dd>
                    <dt className="text-muted">사용 장비</dt><dd>{b.equipment.length ? b.equipment.join(", ") : "없음"}</dd>
                    <dt className="text-muted">희망 날짜</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {b.dates.map((d) => (
                        <span key={d} className={`rounded-md px-2 py-0.5 ${stale.includes(d) ? "bg-red-100 text-red-800 line-through" : "bg-neutral-100"}`}>{fmtDate(d)}</span>
                      ))}
                    </dd>
                    <dt className="text-muted">이용 조건</dt><dd>{b.open}–{b.close} · 준비·청소 포함 · 취소·파손 조건 동의</dd>
                    <dt className="text-muted">이용 방식</dt><dd>{b.mode === "period" ? `월 단위 정기 ${b.months}개월` : "날짜 직접 선택"} · {b.count}회</dd>
                    {b.note && (<><dt className="text-muted">남긴 말</dt><dd>{b.note}</dd></>)}
                  </dl>

                  <div className="mt-4 rounded-xl bg-neutral-50 p-4">
                    <p className="mb-2 text-xs font-semibold text-muted">{b.status === "pending" ? "승인 전 확인 · 정산 예정" : "정산 내역"}</p>
                    <PriceBreakdown q={quoteOf(b)} price={b.price} count={b.count} discountRate={b.discount_rate} viewer="host" />
                  </div>

                  {stale.length > 0 && (
                    <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                      <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0" />
                      {stale.map((d) => fmtDate(d, false)).join(", ")}은(는) 이제 대여할 수 없어요. 결제 단계에서 대여자에게 날짜를 다시 고르도록 안내돼요.
                    </p>
                  )}

                  <div className="mt-5 flex items-center gap-2">
                    <Link href={`/bookings/${b.id}`} className="text-sm font-semibold underline underline-offset-4">상세 보기</Link>
                    {b.status === "confirmed" && (
                      <>
                        <Link href={`/bookings/${b.id}/operations`} className="text-sm font-semibold underline underline-offset-4 ml-3">이용 기록</Link>
                        <Link href={`/bookings/${b.id}/chat`} className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-ink px-4 py-2 text-sm font-semibold hover:bg-neutral-100">
                          <MessageCircle className="size-4" /> 대여자와 채팅
                          {unreadCount(db, b.id, me.id) > 0 && <span className="rounded-full bg-brand-500 px-2 text-xs text-white">새 메시지 {unreadCount(db, b.id, me.id)}</span>}
                        </Link>
                      </>
                    )}
                    {b.status === "approved" && <span className="ml-auto text-sm text-muted">결제가 완료되면 채팅할 수 있어요</span>}
                    {b.status === "pending" && (
                      <div className="ml-auto flex gap-2">
                        <form action={decideAction}>
                          <input type="hidden" name="id" value={b.id} />
                          <input type="hidden" name="approve" value="0" />
                          <SubmitButton className="rounded-xl border border-ink px-5 py-2.5 text-sm font-semibold hover:bg-neutral-100">거절</SubmitButton>
                        </form>
                        <form action={decideAction}>
                          <input type="hidden" name="id" value={b.id} />
                          <input type="hidden" name="approve" value="1" />
                          <SubmitButton pendingText="승인 중…" className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-black">승인하기</SubmitButton>
                        </form>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Calendar */}
        <section>
          <div className="lg:sticky lg:top-28 rounded-2xl border border-line p-5 md:p-6">
            <h2 className="text-xl font-semibold">월간 대여 일정</h2>
            <p className="mt-1 text-sm text-muted">휴무 요일을 눌러 대여 불가일을 지정하거나 해제하세요. 확정된 날짜는 바꿀 수 없어요.</p>

            <div className="my-4 flex items-center justify-between">
              <Link href={q(addMonths(month, -1))} scroll={false} aria-label="이전 달" className="grid size-9 place-items-center rounded-full hover:bg-neutral-100"><ChevronLeft className="size-5" /></Link>
              <p className="font-semibold">{fmtMonth(month)}</p>
              <Link href={q(addMonths(month, 1))} scroll={false} aria-label="다음 달" className="grid size-9 place-items-center rounded-full hover:bg-neutral-100"><ChevronRight className="size-5" /></Link>
            </div>

            <MonthGrid
              month={month}
              renderDay={(d, day) => {
                const wd = new Date(d + "T00:00:00Z").getUTCDay();
                if (!cafe.weekdays.includes(wd)) return <div className="py-3 text-sm text-neutral-400">{day}</div>;
                const bid = confirmed.get(d);
                if (bid) {
                  const b = getBooking(db, bid);
                  return (
                    <Link href={`/bookings/${bid}`} className="block rounded-xl bg-neutral-800 py-1.5 text-sm text-white">
                      {day}<span className="block truncate px-0.5 text-[10px] leading-tight">확정 · {b?.brand}</span>
                    </Link>
                  );
                }
                if (d <= today) return <div className="py-3 text-sm text-neutral-300">{day}</div>;
                const reason = blocked.get(d);
                const n = requestsOn(d);
                return (
                  <form action={toggleBlockedAction}>
                    <input type="hidden" name="date" value={d} />
                    <input type="hidden" name="cafeId" value={cafe.id} />
                    <SubmitButton
                      aria-label={`${fmtDate(d)} ${reason ? `대여 불가(${reason}), 누르면 해제` : "대여 가능, 누르면 대여 불가로 지정"}`}
                      className={`w-full rounded-xl py-1.5 text-sm font-semibold ${reason
                        ? "bg-[repeating-linear-gradient(135deg,#f3f3f3_0_6px,#e7e7e7_6px_12px)] text-muted"
                        : "border border-emerald-600 text-emerald-800 hover:bg-emerald-50"}`}
                    >
                      <span className={reason ? "line-through" : ""}>{day}</span>
                      <span className="block text-[10px] font-normal leading-tight">{reason ? reason : n ? `신청 ${n}건` : "대여 가능"}</span>
                    </SubmitButton>
                  </form>
                );
              }}
            />
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="size-3 rounded border border-emerald-600" /> 대여 가능</span>
              <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-neutral-300" /> 대여 불가</span>
              <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-neutral-800" /> 예약 확정</span>
            </div>
          </div>
        </section>
      </div>

    </div>
  );
}
