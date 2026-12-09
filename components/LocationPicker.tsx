"use client";

import { useState } from "react";
import { MapPin, Search } from "lucide-react";
import { findPlace, PLACES, type View } from "@/lib/places.ts";
import SketchMap from "@/components/SketchMap.tsx";

const field = "w-full rounded-xl border border-neutral-400 px-4 py-3 outline-none focus:border-ink";
type Point = { lat: number; lng: number };

/** 등록 폼의 매장 위치: 가까운 역·동네로 이동 → 약도를 눌러 출입구에 핀 → 이 위치로 선택. 확정값은 hidden lat/lng로 제출. */
export default function LocationPicker() {
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<View | null>(null); // 지도에서 고르는 중
  const [pin, setPin] = useState<Point | null>(null);
  const [chosen, setChosen] = useState<Point | null>(null);

  function search() {
    const p = findPlace(q);
    if (!p) { setMsg("목록에 없는 곳이에요. 가까운 역이나 동네 이름으로 찾아 주세요. 입력한 매장 정보는 그대로 있어요."); return; }
    setMsg("");
    setQ(p.name);
    setView({ lat: p.lat, lng: p.lng, lv: 5 });
    setPin({ lat: p.lat, lng: p.lng }); // 다시 찾으면 핀도 새 위치로
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="lat" value={chosen?.lat.toFixed(6) ?? ""} />
      <input type="hidden" name="lng" value={chosen?.lng.toFixed(6) ?? ""} />

      {chosen && !view ? (
        <div className="overflow-hidden rounded-2xl border border-line">
          <SketchMap className="h-40" view={{ ...chosen, lv: 5 }} marker={chosen} interactive={false} />
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="flex items-center gap-2 text-sm"><MapPin className="size-5 shrink-0 text-brand-500" /> 위치를 선택했어요 · {q} 근처</p>
            <button type="button" onClick={() => setView({ ...chosen, lv: 5 })} className="rounded-lg border border-ink px-3 py-2 text-sm font-semibold hover:bg-neutral-100">
              위치 다시 선택
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="가까운 역·동네" list="register-places"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} // Enter must not submit the whole form
              placeholder="가까운 역·동네 (예: 망원역, 성수동)" className={field} />
            <datalist id="register-places">{PLACES.map((p) => <option key={p.name} value={p.name}>{p.gu}</option>)}</datalist>
            <button type="button" onClick={search} className="flex shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 font-semibold text-white">
              <Search className="size-4" /> 찾기
            </button>
          </div>
          {view && (
            <div className="overflow-hidden rounded-2xl border border-line">
              <SketchMap className="h-72" view={view} onView={setView} marker={pin} onPick={setPin} />
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm text-muted">약도를 눌러 실제 출입구 위치에 핀을 놓으세요.</p>
                <button type="button" disabled={!pin} onClick={() => { setChosen(pin); setView(null); }}
                  className="btn-brand rounded-xl px-4 py-2.5 font-semibold text-white disabled:opacity-50">
                  이 위치로 선택
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <label className="block"><span className="mb-1.5 block text-sm font-semibold">도로명주소</span>
          <input name="address" maxLength={60} placeholder="예: 서울 마포구 망원로 52" className={field} /></label>
        <label className="block"><span className="mb-1.5 block text-sm font-semibold">층·호수 (선택)</span>
          <input name="addressDetail" maxLength={30} placeholder="예: 1층 102호" className={field} /></label>
      </div>
    </div>
  );
}
