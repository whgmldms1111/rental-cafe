"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { List, Map as MapIcon, RotateCw, Search, SearchX, X } from "lucide-react";
import { manwon } from "@/lib/logic.ts";
import { boundsOf, DEFAULT_VIEW, findPlace, PLACES, type View } from "@/lib/places.ts";
import SketchMap from "@/components/SketchMap.tsx";

export type Pin = {
  id: string; name: string; area: string; price: number; lat: number; lng: number; photo: string;
  days: string; equip: string; note: string; demo: boolean;
};

/** Price pins + list for the cafes the server already filtered by day · equipment · search box (b). */
export default function MapSearch({ pins, q, view: initial, sel, clear }: {
  pins: Pin[]; q: string; view: { lat: number | null; lng: number | null; lv: number | null }; sel: string;
  clear: { label: string; href: string }[];
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>(
    initial.lat != null && initial.lng != null ? { lat: initial.lat, lng: initial.lng, lv: initial.lv ?? DEFAULT_VIEW.lv } : DEFAULT_VIEW,
  );
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [moved, setMoved] = useState(false);
  const [selId, setSelId] = useState(sel);
  const [hover, setHover] = useState("");
  const [listOnMobile, setListOnMobile] = useState(false);
  const [query, setQuery] = useState(q);
  const [miss, setMiss] = useState("");

  // Keep the visible range (and picked pin) in the URL without navigating, so "back" from a cafe reopens the same map.
  // Skipped once when we navigate ourselves: the pushed URL isn't committed yet and would be overwritten.
  const navigating = useRef(false);
  useEffect(() => {
    if (navigating.current) { navigating.current = false; return; }
    const p = new URLSearchParams(location.search);
    p.set("lat", view.lat.toFixed(5));
    p.set("lng", view.lng.toFixed(5));
    p.set("lv", String(view.lv));
    if (selId) p.set("sel", selId); else p.delete("sel");
    history.replaceState(null, "", `/map?${p}`);
  }, [view, selId]);

  const navigate = (v: View, extra: Record<string, string>, replace = false) => {
    const p = new URLSearchParams(location.search);
    p.set("lat", v.lat.toFixed(5));
    p.set("lng", v.lng.toFixed(5));
    p.set("lv", String(v.lv));
    p.set("b", boundsOf(v, size));
    for (const [k, x] of Object.entries(extra)) p.set(k, x);
    p.delete("sel");
    navigating.current = true;
    setMoved(false);
    setSelId("");
    router[replace ? "replace" : "push"](`/map?${p}`, { scroll: false });
  };

  function goTo(text: string, replace = false) {
    const place = findPlace(text);
    if (!place) { setMiss(`‘${text}’을(를) 찾지 못했어요. 목록의 역명이나 동네명으로 다시 검색해 보세요.`); return; }
    setMiss("");
    setQuery(place.name);
    const v = { lat: place.lat, lng: place.lng, lv: 4 };
    setView(v);
    navigate(v, { q: place.name }, replace);
  }

  // Came from the list with a 동네 and no map range yet → find it once the map has a size.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !size.w || !q || initial.lat != null) return;
    started.current = true;
    goTo(q, true);
  }, [size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  function select(id: string) {
    setSelId(id);
    if (id) document.getElementById(`map-row-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  const picked = pins.find((c) => c.id === selId);
  const empty = (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <SearchX className="size-10 text-muted" strokeWidth={1.5} />
      <p className="mt-3 font-semibold">이 범위에 조건에 맞는 카페가 없어요</p>
      <p className="mt-1 text-sm text-muted">조건을 풀거나 다른 지역을 찾아보세요.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {clear.map((c) => (
          <Link key={c.label} href={c.href} scroll={false} className="rounded-full border border-ink px-3 py-1.5 text-sm hover:bg-neutral-100">{c.label}</Link>
        ))}
        <button type="button" onClick={() => { setListOnMobile(false); input.current?.focus(); }} className="rounded-full border border-ink px-3 py-1.5 text-sm hover:bg-neutral-100">
          다른 지역 검색
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex gap-2 border-b border-line bg-white px-4 md:px-10 py-2.5">
        <form className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-neutral-300 px-4 focus-within:border-ink md:max-w-md"
          onSubmit={(e) => { e.preventDefault(); if (query.trim()) goTo(query.trim()); }}>
          <Search className="size-4 shrink-0 text-muted" />
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="지역 검색" list="places"
            placeholder="역명·동네 (예: 합정역, 성수동)" className="min-w-0 flex-1 bg-transparent py-2.5 outline-none" />
          <datalist id="places">{PLACES.map((p) => <option key={p.name} value={p.name}>{p.gu}</option>)}</datalist>
          <button className="shrink-0 text-sm font-semibold text-brand-600">검색</button>
        </form>
        <button type="button" onClick={() => setListOnMobile((v) => !v)}
          className="md:hidden flex shrink-0 items-center gap-1.5 rounded-full border border-ink px-3.5 text-sm font-semibold">
          {listOnMobile ? <><MapIcon className="size-4" /> 지도 보기</> : <><List className="size-4" /> 목록 보기 {pins.length}</>}
        </button>
      </div>
      {miss && <p role="alert" className="bg-amber-50 px-4 md:px-10 py-2 text-sm">{miss}</p>}

      <div className="relative flex min-h-0 flex-1">
        {/* List (PC left · mobile toggle) */}
        <aside className={`${listOnMobile ? "flex" : "hidden"} md:flex w-full md:w-[400px] shrink-0 flex-col overflow-y-auto border-r border-line bg-white`}>
          <p className="px-5 pt-4 pb-2 text-sm font-semibold">{q ? `‘${q}’ 주변 ` : "지도 범위의 "}카페 {pins.length}곳</p>
          {pins.length === 0 ? empty : (
            <ul className="divide-y divide-line">
              {pins.map((c) => (
                <li key={c.id} id={`map-row-${c.id}`} onMouseEnter={() => setHover(c.id)} onMouseLeave={() => setHover("")}>
                  <Link href={`/cafes/${c.id}`} className={`flex gap-3 px-5 py-3 ${c.id === selId ? "bg-brand-50 ring-2 ring-inset ring-brand-500" : "hover:bg-neutral-50"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.photo} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 text-sm">
                      <p className="truncate text-[15px] font-semibold">{c.name}</p>
                      <p className="truncate text-muted">{c.area}{c.note && ` · ${c.note}`}</p>
                      <p className="mt-1"><span className="font-bold">{manwon(c.price)}</span> · 매주 {c.days}</p>
                      <p className="text-muted">{c.equip}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Map */}
        <div className={`${listOnMobile ? "hidden" : "block"} md:block relative min-w-0 flex-1`}>
          <div className="absolute inset-0">
          <SketchMap
            className="h-full"
            view={view}
            onView={(v, byUser) => { setView(v); if (byUser) setMoved(true); }}
            onSize={setSize}
            pins={pins.map((c) => ({ id: c.id, lat: c.lat, lng: c.lng, label: manwon(c.price), title: c.name, on: c.id === selId || c.id === hover }))}
            onPin={select}
          />
          </div>
          {moved && (
            <button type="button" onClick={() => navigate(view, {})}
              className="btn-brand absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-lg">
              <RotateCw className="size-4" /> 이 지역에서 다시 검색
            </button>
          )}
          {pins.some((p) => p.demo) && !moved && (
            <span className="absolute left-3 top-3 z-10 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold shadow">핀은 시연용 매장 위치예요</span>
          )}
          {pins.length === 0 && !picked && (
            <div className="absolute inset-x-3 bottom-14 z-20 rounded-2xl bg-white shadow-lg md:hidden">{empty}</div>
          )}
          {picked && (
            <div className="absolute inset-x-3 bottom-3 z-30 flex gap-3 rounded-2xl bg-white p-3 shadow-[0_6px_24px_rgba(0,0,0,0.2)] md:left-4 md:right-auto md:w-[400px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={picked.photo} alt="" className="size-24 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate pr-6 text-[15px] font-semibold">{picked.name}</p>
                <p><span className="font-bold text-brand-600">{manwon(picked.price)}</span> · 매주 {picked.days}</p>
                <p className="truncate text-muted">{picked.equip}{picked.demo ? " · 시연용 매장 위치" : ""}</p>
                <Link href={`/cafes/${picked.id}`} className="btn-brand mt-2 inline-block rounded-lg px-3.5 py-2 font-semibold text-white">카페 상세 보기</Link>
              </div>
              <button type="button" onClick={() => select("")} aria-label="카드 닫기" className="absolute right-2 top-2 grid size-8 place-items-center rounded-full hover:bg-neutral-100">
                <X className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
