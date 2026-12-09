import Link from "next/link";
import { List } from "lucide-react";
import { getDb, listCafes } from "@/lib/db.ts";
import { EQUIPMENT, equipShort, hasEquip, inBox, parseBox, WEEKDAYS } from "@/lib/logic.ts";
import EquipIcon from "@/components/EquipIcon.tsx";
import DayPicker from "@/components/DayPicker.tsx";
import MapSearch, { type Pin } from "@/components/MapSearch.tsx";

type Q = { q?: string; lat?: string; lng?: string; lv?: string; b?: string; day?: string; eq?: string | string[]; sel?: string };

/** 지도에서 카페 찾기. 검색 상태는 전부 URL에 있어 상세에서 뒤로 오면 같은 범위·필터가 복원된다. */
export default async function MapPage({ searchParams }: { searchParams: Promise<Q> }) {
  const sp = await searchParams;
  const day = sp.day ?? "";
  const eq = [sp.eq ?? []].flat();
  const box = parseBox(sp.b);

  const pins: Pin[] = listCafes(getDb())
    .filter((c) => c.lat != null && (day === "" || c.weekdays.includes(Number(day))) && eq.every((e) => hasEquip(c.equipment_ok, e)) && (!box || inBox(c, box)))
    .map((c) => ({
      id: c.id, name: c.name, area: c.area, price: c.price, lat: c.lat!, lng: c.lng!, photo: c.photos[0].src,
      days: c.weekdays.map((d) => WEEKDAYS[d]).join("·"), equip: equipShort(c.equipment_ok) || "장비 없음",
      note: c.location_note, demo: !c.address,
    }));

  // 조건 하나만 바꾸고 나머지(지역·지도 범위·다른 필터)는 유지. 선택했던 핀은 새 결과에 없을 수 있어 뺀다.
  const link = (ch: Partial<Record<keyof Q, string | string[] | null>>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, sel: null, ...ch })) for (const x of [v ?? []].flat()) if (x) p.append(k, x);
    return `/map?${p}`;
  };
  const listHref = `/?${new URLSearchParams([...(day ? [["day", day]] : []), ...eq.map((e) => ["eq", e])])}`;

  return (
    <div className="-mb-24 md:mb-0 flex h-[calc(100dvh-64px-68px)] md:h-[calc(100dvh-80px)] flex-col">
      <div className="border-b border-line bg-white px-4 md:px-10 py-3 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="md:w-[340px]"><DayPicker /></div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {EQUIPMENT.map((e) => {
              const on = eq.includes(e);
              return (
                <Link key={e} href={link({ eq: on ? eq.filter((x) => x !== e) : [...eq, e] })} aria-pressed={on} scroll={false}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${on ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
                  <EquipIcon name={e} className="size-4" /> {e}
                </Link>
              );
            })}
            <Link href={listHref} className="hidden md:flex shrink-0 items-center gap-1.5 rounded-full border border-ink px-4 py-1.5 text-sm font-semibold hover:bg-neutral-100">
              <List className="size-4" /> 목록 보기
            </Link>
          </div>
        </div>
      </div>
      <MapSearch
        pins={pins}
        q={sp.q ?? ""}
        view={{ lat: Number(sp.lat) || null, lng: Number(sp.lng) || null, lv: Number(sp.lv) || null }}
        sel={sp.sel ?? ""}
        clear={[
          ...(day ? [{ label: `${WEEKDAYS[Number(day)]}요일 해제`, href: link({ day: null }) }] : []),
          ...eq.map((e) => ({ label: `${e} 해제`, href: link({ eq: eq.filter((x) => x !== e) }) })),
        ]}
      />
    </div>
  );
}
