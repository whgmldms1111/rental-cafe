"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { WEEKDAYS } from "@/lib/logic.ts";

/** 월~일 원형 버튼. 한 번에 한 요일, 다시 누르면 해제. 다른 검색 조건(지역·장비·지도 범위)은 URL에 그대로 둔다. */
export default function DayPicker() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const day = sp.get("day") ?? "";
  const go = (d: string) => {
    const p = new URLSearchParams(sp);
    if (d === day) p.delete("day");
    else p.set("day", d);
    p.delete("sel"); // 선택했던 핀은 새 결과에 없을 수 있다
    router.push(`${path}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  return (
    <div role="group" aria-label="무슨 요일" className="flex justify-between gap-1 sm:gap-2">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const on = day === String(d);
        return (
          <button key={d} type="button" onClick={() => go(String(d))} aria-pressed={on} aria-label={`${WEEKDAYS[d]}요일`}
            className={`grid size-10 sm:size-11 shrink-0 place-items-center rounded-full border text-[15px] transition ${
              on ? "border-brand-500 bg-brand-500 font-bold text-white" : "border-neutral-300 bg-white hover:border-ink"
            }`}>
            <span aria-hidden>{WEEKDAYS[d]}</span>
          </button>
        );
      })}
    </div>
  );
}
