import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban, CalendarDays, Check, ChevronLeft, Clock, MapPin, ShieldCheck, Users, Utensils } from "lucide-react";
import { getDb, getCafe, getUser } from "@/lib/db.ts";
import { currentUser } from "@/lib/session.ts";
import { DEPOSIT, equipShort, LONG_DISCOUNT, pyeong, TERMS, WEEKDAYS, won } from "@/lib/logic.ts";
import PhotoGallery from "@/components/PhotoGallery.tsx";
import EquipIcon from "@/components/EquipIcon.tsx";
import ExampleBadge from "@/components/ExampleBadge.tsx";

export default async function CafePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const cafe = getCafe(db, id);
  if (!cafe) notFound();
  const mine = (await currentUser()).id === cafe.host_id;
  if (!cafe.verified && !mine) notFound(); // 확인 중 cafes are visible to their owner only
  const host = getUser(db, cafe.host_id)!;
  const days = cafe.weekdays.map((d) => WEEKDAYS[d] + "요일").join(" · ");
  // "에스프레소 머신·그라인더 제공 / 오븐 사용 제한 / 원두·우유 직접 준비"
  const glance = [
    cafe.equipment_ok.length ? `${cafe.equipment_ok.slice(0, 2).join("·")} 제공` : "장비 제공 없음",
    cafe.equipment_no.length ? `${cafe.equipment_no[0]} 사용 제한` : "",
    cafe.bring.length ? `${cafe.bring.slice(0, 2).join("·")} 직접 준비` : "",
  ].filter(Boolean).join(" / ");

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t border-line py-8">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );

  return (
    <div className="mx-auto max-w-[1120px] px-5 md:px-10 pb-28 md:pb-16">
      <div className="pt-4 md:pt-8">
        <Link href="/" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ChevronLeft className="size-4" /> 카페 찾기
        </Link>
        <h1 className="text-2xl md:text-[28px] font-semibold">{cafe.name}</h1>
        <div className="mt-1 mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
          <span className="flex items-center gap-1"><MapPin className="size-4" /> {cafe.area} · 서울 {cafe.district}</span>
          {cafe.verified ? (
            <span className="flex items-center gap-1 font-medium"><ShieldCheck className="size-4 text-emerald-600" /> 플랫폼 공개 확인 완료</span>
          ) : (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-semibold text-amber-900">확인 중 · 나에게만 보이는 미리 보기</span>
          )}
        </div>
      </div>

      <PhotoGallery photos={cafe.photos} name={cafe.name} />

      <div className="mt-8 flex flex-col md:flex-row gap-12 lg:gap-20">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between pb-8">
            <div>
              <h2 className="text-xl font-semibold">{cafe.tagline}</h2>
              <p className="mt-1 text-muted">매주 {days}{cafe.seats ? ` · 좌석 ${cafe.seats}석` : ""}</p>
            </div>
            <div className="grid size-14 shrink-0 place-items-center rounded-full bg-neutral-800 text-lg font-bold text-white">{host.name.slice(0, 1)}</div>
          </div>

          {/* 한눈 요약 */}
          <div className="mb-10 rounded-3xl bg-neutral-50 p-6 md:p-8">
            <p className="text-lg md:text-xl font-semibold leading-relaxed">{glance}</p>
            <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5 text-sm">
              {[
                ["면적", cafe.area_m2 ? `${cafe.area_m2}㎡ (약 ${pyeong(cafe.area_m2)}평)` : "—"],
                ["좌석", cafe.seats ? `${cafe.seats}석` : "—"],
                ["이용 시간", `${cafe.open}–${cafe.close}`],
                ["취식 · 포장", [cafe.dine_in && "매장 취식", cafe.takeout && "포장"].filter(Boolean).join(" · ") || "협의"],
              ].map(([k, v]) => (
                <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 text-base font-semibold">{v}</dd></div>
              ))}
              <div className="col-span-2 sm:col-span-4"><dt className="text-muted">입지 특성</dt><dd className="mt-0.5 font-medium">{cafe.location_note || "—"}</dd></div>
              <div className="col-span-2"><dt className="text-muted">판매 가능 메뉴</dt><dd className="mt-0.5 font-medium">{cafe.allowed_menu}</dd></div>
              <div className="col-span-2"><dt className="text-muted">대여자가 준비할 재료</dt><dd className="mt-0.5 font-medium">{cafe.bring.join(", ")}</dd></div>
            </dl>
          </div>

          <div className="space-y-6 border-t border-line py-8">
            {[
              { icon: CalendarDays, t: `매주 ${days} 대여`, d: "사장님이 등록한 정기휴무일입니다. 날짜별로 한 팀만 확정됩니다." },
              { icon: Clock, t: `${cafe.open}–${cafe.close} 전체 이용`, d: "입실 준비와 마감 청소 시간이 포함되어 있어요." },
              { icon: Users, t: `호스트 ${host.name} 사장님`, d: host.intro },
            ].map(({ icon: I, t, d }) => (
              <div key={t} className="flex gap-5">
                <I className="mt-0.5 size-6 shrink-0" strokeWidth={1.5} />
                <div><p className="font-semibold">{t}</p><p className="text-muted text-[15px]">{d}</p></div>
              </div>
            ))}
          </div>

          <Section title="공간 소개"><p className="leading-7">{cafe.description}</p></Section>

          <Section title="사용할 수 있는 장비">
            <div className="grid gap-4 sm:grid-cols-2">
              {cafe.equipment_ok.map((e) => (
                <div key={e} className="flex items-center gap-4">
                  <EquipIcon name={e} className="size-6" />
                  <span>{e}</span>
                  <span className="ml-auto flex items-center gap-1 text-sm text-emerald-700"><Check className="size-4" /> 사용 가능</span>
                </div>
              ))}
              {cafe.equipment_no.map((e) => (
                <div key={e} className="flex items-center gap-4 text-muted">
                  <EquipIcon name={e} className="size-6" />
                  <span className="line-through">{e}</span>
                  <span className="ml-auto flex items-center gap-1 text-sm"><Ban className="size-4" /> 사용 제한</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="판매할 수 있는 메뉴">
            <p className="flex items-start gap-3"><Utensils className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} /> {cafe.allowed_menu}</p>
          </Section>

          <Section title="이용 규칙">
            <ul className="list-disc space-y-2 pl-5 leading-7">{cafe.rules.map((r) => <li key={r}>{r}</li>)}</ul>
          </Section>

          <Section title="취소 · 반납 · 파손 기준">
            <ul className="list-disc space-y-2 pl-5 leading-7 text-[15px]">{TERMS.map((r) => <li key={r}>{r}</li>)}</ul>
          </Section>

          <Section title="사전 방문 문의">
            <div className="rounded-2xl border border-line p-5">
              <div className="mb-4 flex items-center gap-2">
                <ExampleBadge />
                <span className="text-sm text-muted">계약 전에 매장을 직접 보고 장비를 확인할 수 있어요.</span>
              </div>
              <fieldset disabled className="grid gap-3 sm:grid-cols-2 opacity-70">
                <label className="text-sm">
                  <span className="mb-1 block font-medium">희망 방문 일시</span>
                  <input className="w-full rounded-lg border border-line px-3 py-2" defaultValue="다음 주 월요일 오후 3시" />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">확인할 장비</span>
                  <input className="w-full rounded-lg border border-line px-3 py-2" defaultValue={cafe.equipment_ok.slice(0, 2).join(", ")} />
                </label>
                <button className="sm:col-span-2 rounded-lg border border-ink px-4 py-2.5 text-sm font-semibold">문의 보내기 (시연 범위 밖)</button>
              </fieldset>
            </div>
          </Section>
        </div>

        {/* Booking card */}
        <aside className="hidden md:block w-[340px] lg:w-[372px] shrink-0">
          <div className="sticky top-28 rounded-2xl border border-line p-6 shadow-[0_6px_16px_rgba(0,0,0,0.12)]">
            <p><span className="text-[24px] font-bold">{won(cafe.price)}</span> <span className="text-muted">/ 1회</span></p>
            <dl className="mt-5 space-y-2.5 text-[15px]">
              <div className="flex justify-between"><dt className="text-muted">대여 요일</dt><dd>매주 {cafe.weekdays.map((d) => WEEKDAYS[d]).join("·")}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">이용 시간</dt><dd>{cafe.open}–{cafe.close}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">가격 근거</dt><dd className="text-right">약 {pyeong(cafe.area_m2)}평 · 좌석 {cafe.seats}석 · {equipShort(cafe.equipment_ok) || "장비 없음"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">입지 특성</dt><dd className="text-right">{cafe.location_note || "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">1회 대여료</dt><dd className="tabular-nums">{won(cafe.price)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">반환 예정 보증금 · 계약당 1회</dt><dd className="tabular-nums">{won(DEPOSIT)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2.5 font-semibold">
                <dt>하루 이용 시 결제 예정액</dt><dd className="tabular-nums">{won(cafe.price + DEPOSIT)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-muted">
              {cafe.long_discount ? `같은 요일로 2개월 이상 정기 계약하면 대여료 ${LONG_DISCOUNT * 100}% 장기 할인이 적용돼요.` : "이 매장은 장기 할인을 적용하지 않아요."}
            </p>
            <Link href={mine ? "/host" : `/cafes/${cafe.id}/apply`} className="btn-brand mt-5 block rounded-xl py-4 text-center font-semibold text-white">
              {mine ? "매장 관리" : cafe.single_day ? "날짜 고르기" : "정기 일정 고르기"}
            </Link>
            <p className="mt-3 text-center text-sm text-muted">아직 결제되지 않아요. 점주 승인 후 결제합니다.</p>
          </div>
        </aside>
      </div>

      {/* Mobile bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <div>
          <p><span className="font-semibold">{won(cafe.price)}</span> <span className="text-sm text-muted">/ 1회</span></p>
          <p className="text-sm text-muted">보증금 {won(DEPOSIT)} 별도 · 반환 예정</p>
        </div>
        <Link href={mine ? "/host" : `/cafes/${cafe.id}/apply`} className="btn-brand rounded-xl px-6 py-3 font-semibold text-white">{mine ? "매장 관리" : cafe.single_day ? "날짜 고르기" : "정기 일정 고르기"}</Link>
      </div>
    </div>
  );
}
