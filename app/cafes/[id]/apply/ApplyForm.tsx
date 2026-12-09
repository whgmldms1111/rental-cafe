"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Info, X } from "lucide-react";
import { applyAction, type FormState } from "@/app/actions.ts";
import {
  DEPOSIT, discountFor, TERMS, FEE_RATE, fmtDate, fmtMonth, periodAll, periodDates, periodEnd, quote, WEEKDAYS, weekdayOf, won,
  type Mode,
} from "@/lib/logic.ts";
import MonthGrid from "@/components/MonthGrid.tsx";
import PriceBreakdown from "@/components/PriceBreakdown.tsx";

const RETURN_TERMS = TERMS.slice(2); // 청소·원상복구 · 50:50 · 파손 별도 합의

type Props = {
  cafe: {
    id: string; name: string; area: string; price: number; weekdays: number[]; open: string; close: string; equipment: string[];
    photo: string; singleDay: boolean; longDiscount: boolean; basis: string; locationNote: string;
  };
  blocked: Record<string, string>;
  confirmed: string[];
  today: string;
  months: string[];
  initial: { mode: Mode; month: string; start: string | null };
  user: { role: string; brand: string; menu: string };
};

export default function ApplyForm({ cafe, blocked, confirmed, today, months, initial, user }: Props) {
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [month, setMonth] = useState(initial.month);
  const [picked, setPicked] = useState<Set<string>>(new Set()); // 날짜 직접 선택
  const [start, setStart] = useState<string | null>(initial.start); // 정기 이용 첫 날
  const [period, setPeriod] = useState(1);
  const [sheet, setSheet] = useState(!!initial.start);
  const [priceOpen, setPriceOpen] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [state, action, pending] = useActionState<FormState, FormData>(applyAction, null);

  const confirmedSet = new Set(confirmed);
  const taken = [...Object.keys(blocked), ...confirmed];
  const reason = (d: string) => (d <= today ? "지난 날짜" : blocked[d] ?? (confirmedSet.has(d) ? "다른 예약 확정" : null));
  const isCafeDay = (d: string) => cafe.weekdays.includes(weekdayOf(d));

  // Derived selection. Fresh props (host blocks a day, someone confirms) shrink it automatically.
  const periodOf = (m: number) => (start ? periodDates(start, m, taken, confirmed).filter((d) => d > today) : []);
  const chosen = mode === "period" ? periodOf(period) : [...picked].filter((d) => !reason(d)).sort();
  const excluded = mode === "period" && start ? periodAll(start, period).filter((d) => !chosen.includes(d)) : [];
  const rate = mode === "period" ? discountFor("period", period, cafe.longDiscount) : 0;
  const q = quote({ price: cafe.price, count: chosen.length, discountRate: rate, deposit: DEPOSIT, feeRate: FEE_RATE });
  const wd = start ? WEEKDAYS[weekdayOf(start)] : "";
  const isRenter = user.role === "renter";
  const n = chosen.length;
  const cta = !n ? "날짜를 선택해 주세요"
    : mode === "period" ? `${wd}요일 ${n}회 신청하기`
    : n === 1 ? `${fmtDate(chosen[0], false)} 하루 신청하기` : `${n}일 신청하기`;

  const goMonth = (m: string) => {
    setMonth(m);
    history.replaceState(null, "", `?mode=${mode}&month=${m}`);
  };
  const switchMode = (m: Mode) => {
    setMode(m);
    setPicked(new Set());
    setStart(null);
    setSheet(false);
  };
  const clickDay = (d: string) => {
    if (mode === "period") {
      setStart(d);
      setPeriod(1);
      setSheet(true);
      return;
    }
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(d)) next.delete(d); else next.add(d);
      return next;
    });
  };
  const mi = months.indexOf(month);

  return (
    <div className="mx-auto max-w-[1180px] px-5 md:px-10 pt-6 md:pt-12 pb-40 md:pb-20">
      <Link href={`/cafes/${cafe.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> {cafe.name}
      </Link>
      <h1 className="text-[28px] md:text-[40px] font-bold tracking-tight">언제 영업할까요?</h1>
      <p className="mt-2 text-muted md:text-lg">하루만 시험해 보거나, 같은 요일을 몇 달 동안 이어서 빌릴 수 있어요.</p>

      <div className="mt-10 flex flex-col md:flex-row gap-12 lg:gap-20">
        <form id="apply-form" action={action} className="min-w-0 flex-1 space-y-12">
          <input type="hidden" name="cafeId" value={cafe.id} />
          <input type="hidden" name="requestKey" value={requestKey} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="dates" value={JSON.stringify(chosen)} />
          <input type="hidden" name="start" value={start ?? ""} />
          <input type="hidden" name="months" value={period} />

          {/* Mode tabs */}
          <section>
            <div role="tablist" className="grid grid-cols-2 rounded-2xl bg-neutral-100 p-1.5">
              {([["dates", "날짜 직접 선택", "하루 또는 원하는 날만"], ["period", "월 단위 정기 이용", "1·2·3개월 · 같은 요일"]] as const).map(([m, t, d]) => {
                const disabled = m === "dates" && !cafe.singleDay;
                return (
                  <button key={m} type="button" role="tab" aria-selected={mode === m} disabled={disabled} onClick={() => switchMode(m)}
                    className={`rounded-xl px-4 py-3 text-left transition disabled:opacity-40 ${mode === m ? "bg-white shadow-sm" : "hover:bg-white/60"}`}>
                    <span className="block font-semibold">{t}</span>
                    <span className="block text-xs text-muted">{disabled ? "이 매장은 정기 이용만 받아요" : d}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-4 text-sm text-muted">
              {mode === "dates"
                ? "달력에서 영업할 날을 눌러 고르세요. 처음 한 번만 판매해 보려면 하루만 골라도 돼요."
                : `첫 이용일을 누르면 기간을 고를 수 있어요.${cafe.longDiscount ? " 이 매장은 2개월 이상 연속 계약 시 5% 장기 할인이 있어요." : ""}`}
            </p>
          </section>

          {/* Calendar */}
          <section className="rounded-3xl border border-line p-4 md:p-7">
            <div className="mb-5 flex items-center justify-between">
              <button type="button" aria-label="이전 달" disabled={mi <= 0} onClick={() => goMonth(months[mi - 1])}
                className="grid size-10 place-items-center rounded-full hover:bg-neutral-100 disabled:opacity-30"><ChevronLeft className="size-5" /></button>
              <p className="text-lg font-semibold" aria-live="polite">{fmtMonth(month)}</p>
              <button type="button" aria-label="다음 달" disabled={mi >= months.length - 1} onClick={() => goMonth(months[mi + 1])}
                className="grid size-10 place-items-center rounded-full hover:bg-neutral-100 disabled:opacity-30"><ChevronRight className="size-5" /></button>
            </div>

            <MonthGrid
              month={month}
              renderDay={(d, day) => {
                if (!isCafeDay(d)) return <div className="py-3 text-sm text-neutral-300">{day}</div>;
                const why = reason(d);
                const inPeriod = mode === "period" && start && excluded.includes(d);
                if (why) {
                  const conf = why === "다른 예약 확정";
                  return (
                    <div className={`rounded-xl py-1.5 text-sm ${conf ? "bg-neutral-800 text-white" : "bg-[repeating-linear-gradient(135deg,#f3f3f3_0_6px,#e7e7e7_6px_12px)] text-muted"} ${inPeriod ? "ring-2 ring-brand-500/40" : ""}`}>
                      <span className="line-through">{day}</span>
                      <span className="block text-[10px] leading-tight">{conf ? "예약 확정" : why === "지난 날짜" ? "지남" : "대여 불가"}</span>
                    </div>
                  );
                }
                const isStart = mode === "period" && d === start;
                const on = mode === "period" ? chosen.includes(d) : picked.has(d);
                const label = isStart ? "시작" : on ? (mode === "period" ? "포함" : "선택됨") : "가능";
                return (
                  <button type="button" aria-pressed={on} onClick={() => clickDay(d)}
                    aria-label={`${fmtDate(d)} ${mode === "period" ? (isStart ? "첫 이용일" : "누르면 첫 이용일로 선택") : on ? "선택됨, 누르면 해제" : "누르면 선택"}`}
                    className={`w-full rounded-xl py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      isStart || (on && mode === "dates") ? "bg-brand-500 text-white hover:bg-brand-600"
                      : on ? "bg-brand-100 text-brand-700"
                      : "border border-neutral-300 hover:border-ink"}`}>
                    {day}
                    <span className="block text-[10px] font-normal leading-tight">{label}</span>
                  </button>
                );
              }}
            />
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-brand-500" /> {mode === "period" ? "첫 이용일" : "선택됨"}</span>
              {mode === "period" && <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-brand-100" /> 기간에 포함</span>}
              <span className="flex items-center gap-1.5"><i className="size-3 rounded border border-neutral-300" /> 선택 가능</span>
              <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-neutral-300" /> 대여 불가</span>
              <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-neutral-800" /> 예약 확정</span>
            </div>
          </section>

          {/* Period sheet: bottom sheet on mobile, inline on desktop */}
          {mode === "period" && start && (
            <>
              {sheet && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setSheet(false)} />}
              <section
                aria-label="기간 선택"
                className={`${sheet ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl" : "hidden"} md:static md:block md:max-h-none md:rounded-none md:p-0 md:shadow-none`}
              >
                <div className="mb-4 flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">기간 선택</h2>
                    <p className="text-sm text-muted">{fmtDate(start)} 시작 · 매주 {wd}요일</p>
                  </div>
                  <button type="button" aria-label="닫기" onClick={() => setSheet(false)} className="grid size-9 place-items-center rounded-full hover:bg-neutral-100 md:hidden"><X className="size-5" /></button>
                </div>
                <div role="radiogroup" className="grid grid-cols-3 gap-2 md:gap-3">
                  {[1, 2, 3].map((m) => {
                    const c = periodOf(m).length;
                    const dr = discountFor("period", m, cafe.longDiscount);
                    const sel = m === period;
                    return (
                      <button key={m} type="button" role="radio" aria-checked={sel} onClick={() => setPeriod(m)}
                        className={`relative rounded-2xl border-2 bg-white p-3 md:p-4 text-left transition ${sel ? "border-brand-500" : "border-line hover:border-neutral-400"}`}>
                        {sel && <Check className="absolute right-2.5 top-2.5 size-5 rounded-full bg-brand-500 p-0.5 text-white" strokeWidth={3} />}
                        <span className="block text-lg font-bold">{m}개월</span>
                        <span className="block text-xs text-muted">~ {fmtDate(periodEnd(start, m), false)}</span>
                        <span className="mt-2 block font-semibold">{c}회</span>
                        <span className={`mt-1 block text-xs ${dr ? "font-semibold text-brand-700" : "text-muted"}`}>{dr ? `장기 할인 ${dr * 100}%` : "할인 없음"}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5">
                  <p className="text-sm font-semibold">이용 날짜 {n}회</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {chosen.map((d) => <span key={d} className="rounded-lg bg-neutral-100 px-2.5 py-1 text-sm">{fmtDate(d, false)}</span>)}
                  </div>
                  {excluded.length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm">
                      {excluded.map((d) => (
                        <li key={d} className="flex justify-between border-b border-line py-1.5">
                          <span className="text-muted line-through">{fmtDate(d)}</span>
                          <span>{reason(d) ?? "제외"} · 횟수·요금에서 빠짐</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-4 rounded-2xl bg-neutral-50 p-4 md:hidden">
                  <PriceBreakdown q={q} price={cafe.price} count={n} discountRate={rate} viewer="renter" />
                </div>
                <button type="button" disabled={!n} onClick={() => setSheet(false)}
                  className="btn-brand mt-4 w-full rounded-xl py-3.5 font-semibold text-white disabled:bg-none disabled:bg-neutral-300 md:hidden">
                  {n ? `${wd}요일 ${n}회 일정 확인하기` : "이용 가능한 날짜가 없어요"}
                </button>
              </section>
            </>
          )}

          {mode === "dates" && n > 0 && (
            <section>
              <p className="text-sm font-semibold">고른 날짜 {n}일</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {chosen.map((d) => (
                  <button key={d} type="button" onClick={() => clickDay(d)} className="flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1 text-sm hover:bg-neutral-200">
                    {fmtDate(d)} <X className="size-3.5" aria-label="빼기" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Brand & menu */}
          <section className="border-t border-line pt-12">
            <h2 className="text-xl font-semibold">무엇을 판매하나요?</h2>
            <p className="mt-1 text-muted">점주가 승인하기 전에 확인하는 내용이에요.</p>
            <div className="mt-5 overflow-hidden rounded-xl border border-neutral-400">
              <label className="block border-b border-neutral-400 px-4 py-2.5">
                <span className="block text-xs font-bold">브랜드명</span>
                <input name="brand" required defaultValue={user.brand} className="w-full bg-transparent outline-none" />
              </label>
              <label className="block px-4 py-2.5">
                <span className="block text-xs font-bold">판매 메뉴</span>
                <input name="menu" required defaultValue={user.menu} placeholder="예: 흑임자 라테" className="w-full bg-transparent outline-none" />
              </label>
            </div>
            <fieldset className="mt-6">
              <legend className="mb-3 font-semibold">사용할 장비</legend>
              <div className="flex flex-wrap gap-2">
                {cafe.equipment.map((e) => (
                  <label key={e} className="cursor-pointer">
                    <input type="checkbox" name="equipment" value={e} defaultChecked className="peer sr-only" />
                    <span className="block rounded-full border border-line px-4 py-2 text-sm peer-checked:border-ink peer-checked:bg-neutral-100 peer-checked:font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-ink">{e}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-6 block">
              <span className="mb-2 block font-semibold">점주에게 남길 말 <span className="font-normal text-muted">(선택)</span></span>
              <textarea name="note" rows={3} placeholder="예: 원두와 우유는 직접 가져갈게요. 첫 회차 전에 머신 사용법을 안내받고 싶어요."
                className="w-full rounded-xl border border-neutral-400 p-3 outline-none focus:border-ink" />
            </label>
          </section>

          <section className="rounded-2xl bg-neutral-50 p-5 text-sm">
            <h2 className="font-semibold">반납 기준 · 신청 전에 확인해 주세요</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">{RETURN_TERMS.map((t) => <li key={t}>{t}</li>)}</ul>
          </section>

          {state?.error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {state.error}
              {state.conflicts?.length ? <p className="mt-1">해당 날짜: {state.conflicts.map((d) => fmtDate(d, false)).join(", ")}</p> : null}
            </div>
          )}
          {!isRenter && (
            <p className="flex items-center gap-2 rounded-xl bg-neutral-100 p-4 text-sm">
              <Info className="size-4 shrink-0" /> 지금은 점주 계정이에요. 오른쪽 위 메뉴에서 대여자 계정으로 바꾸면 신청할 수 있어요.
            </p>
          )}
        </form>

        {/* Summary (desktop) */}
        <aside className="hidden md:block w-[360px] lg:w-[400px] shrink-0">
          <div className="sticky top-28 rounded-3xl border border-line p-7">
            <div className="flex gap-4 border-b border-line pb-5">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-xl">
                <Image src={cafe.photo} alt="" fill sizes="80px" className="object-cover" />
              </div>
              <div className="text-sm">
                <p className="text-base font-semibold">{cafe.name}</p>
                <p className="text-muted">{cafe.area} · {cafe.open}–{cafe.close}</p>
                <p className="text-muted">{cafe.basis}</p>
                <p className="text-muted">{cafe.locationNote}</p>
                <p className="text-muted">{mode === "period" ? (start ? `${period}개월 · ${fmtDate(start, false)}~${fmtDate(periodEnd(start, period), false)}` : "정기 이용") : "날짜 직접 선택"}</p>
              </div>
            </div>
            <div className="border-b border-line py-5">
              <p className="font-semibold">이용 날짜 {n ? `${n}회` : ""}</p>
              <p className="mt-1 text-[15px] text-muted">{n ? chosen.map((d) => fmtDate(d, false)).join(" · ") : "달력에서 날짜를 골라 주세요"}</p>
            </div>
            <div className="py-5"><PriceBreakdown q={q} price={cafe.price} count={n} discountRate={rate} viewer="renter" /></div>
            <button form="apply-form" disabled={!n || pending || !isRenter}
              className="btn-brand w-full rounded-xl py-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-none disabled:bg-neutral-300">
              {pending ? "신청하는 중…" : cta}
            </button>
            <p className="mt-3 text-center text-sm text-muted">점주가 승인하면 결제할 수 있어요.</p>
          </div>
        </aside>
      </div>

      {/* Mobile: 요금 상세 + CTA */}
      {!sheet && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden">
          {priceOpen && (
            <div className="border-b border-line px-5 py-4">
              <PriceBreakdown q={q} price={cafe.price} count={n} discountRate={rate} viewer="renter" />
            </div>
          )}
          <div className="flex items-center justify-between gap-3 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => setPriceOpen((o) => !o)} aria-expanded={priceOpen} className="text-left">
              <span className="block font-semibold tabular-nums">{n}회 · {won(q.pay)}</span>
              <span className="flex items-center gap-0.5 text-xs text-muted underline">요금 상세 <ChevronDown className={`size-3.5 transition ${priceOpen ? "rotate-180" : ""}`} /></span>
            </button>
            <button form="apply-form" disabled={!n || pending || !isRenter}
              className="btn-brand rounded-xl px-5 py-3 font-semibold text-white disabled:bg-none disabled:bg-neutral-300">
              {pending ? "신청 중…" : n ? "신청하기" : "날짜 선택"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
