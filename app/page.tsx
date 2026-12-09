import Link from "next/link";
import Form from "next/form";
import { Map, Search, SearchX, X } from "lucide-react";
import { getDb, listCafes } from "@/lib/db.ts";
import { EQUIPMENT, hasEquip, WEEKDAYS } from "@/lib/logic.ts";
import CafeCard from "@/components/CafeCard.tsx";
import EquipIcon from "@/components/EquipIcon.tsx";
import DayPicker from "@/components/DayPicker.tsx";

type Q = { area?: string; day?: string; eq?: string | string[] };

function href(q: { area?: string; day?: string; eq: string[] }) {
  const p = new URLSearchParams();
  if (q.area) p.set("area", q.area);
  if (q.day) p.set("day", q.day);
  q.eq.forEach((e) => p.append("eq", e));
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

export default async function Home({ searchParams }: { searchParams: Promise<Q> }) {
  const sp = await searchParams;
  const area = sp.area || "";
  const day = sp.day ?? "";
  const eq = [sp.eq ?? []].flat();

  const all = listCafes(getDb());
  const areas = [...new Set(all.map((c) => c.area))];
  const cafes = all.filter(
    (c) =>
      (!area || c.area === area) &&
      (day === "" || c.weekdays.includes(Number(day))) &&
      eq.every((e) => hasEquip(c.equipment_ok, e)),
  );

  const active = [
    area && { label: area, href: href({ day, eq }) },
    day !== "" && { label: `${WEEKDAYS[Number(day)]}요일`, href: href({ area, eq }) },
    ...eq.map((e) => ({ label: e, href: href({ area, day, eq: eq.filter((x) => x !== e) }) })),
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div>
      {/* Search */}
      <section className="mx-auto max-w-[1280px] px-5 md:px-10 pt-8 md:pt-12 pb-6 text-center">
        <h1 className="text-2xl md:text-4xl font-bold tracking-tight">어느 동네에서, 무슨 요일에 영업하고 싶나요?</h1>
        <p className="mt-3 text-muted md:text-lg">쉬는 카페에서, 내 브랜드로 영업. 카페 정기휴무일을 한 달 단위로 빌려요.</p>

        <Form action="/" className="mx-auto mt-8 flex max-w-3xl flex-col md:flex-row md:items-center rounded-3xl md:rounded-full border border-line bg-white shadow-[0_3px_12px_rgba(0,0,0,0.08)] p-2 text-left">
          {eq.map((e) => <input key={e} type="hidden" name="eq" value={e} />)}
          {day !== "" && <input type="hidden" name="day" value={day} />}
          <label className="flex-1 rounded-full px-6 py-2.5 hover:bg-neutral-100 cursor-pointer">
            <span className="block text-xs font-bold">어디서</span>
            <select name="area" defaultValue={area} className="w-full appearance-none bg-transparent text-[15px] text-muted outline-none cursor-pointer">
              <option value="">모든 동네</option>
              {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          <span className="hidden md:block h-8 w-px bg-line" />
          <div className="px-4 md:px-5 py-2.5">
            <span className="mb-1.5 block text-xs font-bold">무슨 요일</span>
            <DayPicker />
          </div>
          <button className="btn-brand mt-2 md:mt-0 flex items-center justify-center gap-2 rounded-full px-6 py-3.5 font-semibold text-white">
            <Search className="size-5" strokeWidth={2.5} />
            <span>검색</span>
          </button>
        </Form>
      </section>

      {/* Equipment chips */}
      <section className="sticky top-16 md:top-20 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] gap-2 overflow-x-auto no-scrollbar px-5 md:px-10 py-3">
          <span className="shrink-0 self-center pr-2 text-sm font-semibold text-muted">필수 장비</span>
          {EQUIPMENT.map((e) => {
            const on = eq.includes(e);
            return (
              <Link
                key={e}
                href={href({ area, day, eq: on ? eq.filter((x) => x !== e) : [...eq, e] })}
                aria-pressed={on}
                scroll={false}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                  on ? "border-ink bg-ink text-white" : "border-line hover:border-ink"
                }`}
              >
                <EquipIcon name={e} className="size-4" /> {e}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Results */}
      <section className="mx-auto max-w-[1280px] px-5 md:px-10 py-6">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Link href={`/map?${new URLSearchParams([...(area ? [["q", area]] : []), ...(day ? [["day", day]] : []), ...eq.map((e) => ["eq", e])])}`}
            className="order-last ml-auto flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-sm font-semibold hover:bg-neutral-100">
            <Map className="size-4" /> 지도 보기
          </Link>
          <p className="mr-2 font-semibold">
            {active.length ? "조건에 맞는 카페" : "공개 확인을 마친 카페"} {cafes.length}곳
          </p>
          {active.map((a) => (
            <Link key={a.label} href={a.href} scroll={false} className="flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-sm hover:bg-neutral-200">
              {a.label} <X className="size-3.5" aria-label="조건 해제" />
            </Link>
          ))}
          {active.length > 1 && (
            <Link href="/" scroll={false} className="text-sm font-semibold underline underline-offset-4">전체 해제</Link>
          )}
        </div>

        {cafes.length ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {cafes.map((c) => <CafeCard key={c.id} cafe={c} />)}
          </div>
        ) : (
          <div className="flex flex-col items-center py-20 text-center">
            <SearchX className="size-12 text-muted" strokeWidth={1.5} />
            <p className="mt-4 text-lg font-semibold">조건에 맞는 카페가 없어요</p>
            <p className="mt-1 text-muted">조건을 하나씩 풀어 보세요.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {active.map((a) => (
                <Link key={a.label} href={a.href} className="rounded-full border border-ink px-4 py-2 text-sm font-medium hover:bg-neutral-100">
                  ‘{a.label}’ 해제
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

    </div>
  );
}
