"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Minus, Plus } from "lucide-react";
import { AREA, PLACES, project, unproject, WORLD, ZOOMS, type View } from "@/lib/places.ts";

export type MapPinItem = { id: string; lat: number; lng: number; label: string; title: string; on?: boolean };
type Size = { w: number; h: number };

// 한강(대략): 서→동. 약도라 실제 물길과 조금 다르다.
const RIVER = [
  [37.585, 126.86], [37.575, 126.872], [37.566, 126.885], [37.556, 126.897], [37.546, 126.906], [37.538, 126.918],
  [37.532, 126.932], [37.526, 126.945], [37.518, 126.958], [37.512, 126.975], [37.511, 126.99], [37.517, 127.005],
  [37.527, 127.015], [37.535, 127.025], [37.538, 127.04], [37.533, 127.058], [37.526, 127.072], [37.521, 127.088],
  [37.527, 127.103], [37.538, 127.113], [37.548, 127.122], [37.556, 127.13],
].map(([la, ln]) => project(la, ln));
const PARKS = [[37.5512, 126.9882, 110], [37.5444, 127.0374, 55], [37.5257, 126.9227, 35], [37.5207, 127.1215, 60], [37.5796, 126.977, 45]];
const PIN = "absolute whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] font-bold shadow-md -translate-x-1/2 -translate-y-full";
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** 시연용 약도: 끌어서 이동, +/−·휠로 확대. 핀·라벨은 화면 좌표로 그려 확대해도 글자 크기가 그대로. */
export default function SketchMap({ view, onView, onSize, pins = [], onPin, marker, onPick, interactive = true, className = "" }: {
  view: View; onView?: (v: View, byUser: boolean) => void; onSize?: (s: Size) => void;
  pins?: MapPinItem[]; onPin?: (id: string) => void;
  marker?: { lat: number; lng: number } | null; onPick?: (p: { lat: number; lng: number }) => void;
  interactive?: boolean; className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const latest = useRef(view);
  latest.current = view;
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);

  const s = ZOOMS[view.lv], c = project(view.lat, view.lng);
  const toScreen = (lat: number, lng: number) => { const p = project(lat, lng); return { x: (p.x - c.x) * s + size.w / 2, y: (p.y - c.y) * s + size.h / 2 }; };
  const set = (x: number, y: number, lv: number) => {
    const p = unproject(x, y);
    onView?.({ lat: clamp(p.lat, AREA.south, AREA.north), lng: clamp(p.lng, AREA.west, AREA.east), lv }, true);
  };
  // Zoom keeping the point under (mx,my) still; default = centre.
  const zoom = (d: number, mx = size.w / 2, my = size.h / 2) => {
    const v = latest.current, lv = clamp(v.lv + d, 0, ZOOMS.length - 1);
    if (lv === v.lv) return;
    const s0 = ZOOMS[v.lv], s1 = ZOOMS[lv], c0 = project(v.lat, v.lng);
    const px = c0.x + (mx - size.w / 2) / s0, py = c0.y + (my - size.h / 2) / s0;
    set(px - (mx - size.w / 2) / s1, py - (my - size.h / 2) / s1, lv);
  };

  useEffect(() => {
    const node = el.current!;
    const ro = new ResizeObserver(([e]) => {
      const next = { w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) };
      setSize(next);
      if (next.w) onSize?.(next);
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Wheel zoom needs a non-passive listener to stop the page from scrolling.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    if (!interactive) return;
    const node = el.current!;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (Date.now() - last < 250) return; // trackpads fire many events per gesture
      last = Date.now();
      const r = node.getBoundingClientRect();
      zoomRef.current(e.deltaY < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [interactive]);

  return (
    <div ref={el} className={`relative select-none overflow-hidden bg-[#f3f0e8] ${interactive ? "cursor-grab touch-none active:cursor-grabbing" : ""} ${className}`}
      onPointerDown={(e) => {
        if (!interactive || (e.target as Element).closest("[data-pin],[data-ui]")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        if (d.moved) set(d.cx - dx / s, d.cy - dy / s, view.lv);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d || d.moved || !onPick) return;
        const r = e.currentTarget.getBoundingClientRect();
        onPick(unproject(c.x + (e.clientX - r.left - size.w / 2) / s, c.y + (e.clientY - r.top - size.h / 2) / s));
      }}
    >
      {size.w > 0 && (
        <>
          <svg width={WORLD.w} height={WORLD.h} aria-hidden className="absolute left-0 top-0 origin-top-left"
            style={{ transform: `translate(${size.w / 2 - c.x * s}px, ${size.h / 2 - c.y * s}px) scale(${s})` }}>
            <defs>
              <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
                <path d="M100 0H0V100" fill="none" stroke="#e4dfd3" strokeWidth="1.5" />
              </pattern>
            </defs>
            <rect width={WORLD.w} height={WORLD.h} fill="url(#grid)" />
            {PARKS.map(([la, ln, r]) => { const p = project(la, ln); return <circle key={`${la}`} cx={p.x} cy={p.y} r={r} fill="#d9ead3" />; })}
            <polyline points={RIVER.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#bcd7ef" strokeWidth={80} strokeLinejoin="round" strokeLinecap="round" />
          </svg>

          {PLACES.filter((p) => p.major || view.lv >= 3).map((p) => {
            const q = toScreen(p.lat, p.lng);
            return (
              <span key={p.name} className="pointer-events-none absolute -translate-x-1/2 text-[11px] font-medium text-neutral-500" style={{ left: q.x, top: q.y + 4 }}>
                <i className="mx-auto mb-0.5 block size-1.5 rounded-full bg-neutral-400" />{p.name}
              </span>
            );
          })}

          {pins.map((p) => {
            const q = toScreen(p.lat, p.lng);
            if (q.x < -60 || q.y < -20 || q.x > size.w + 60 || q.y > size.h + 40) return null;
            return (
              <button key={p.id} type="button" data-pin aria-label={`${p.title} ${p.label}`} aria-pressed={!!p.on} onClick={() => onPin?.(p.id)}
                className={`${PIN} ${p.on ? "z-10 scale-110 border-brand-500 bg-brand-500 text-white" : "border-neutral-300 bg-white text-neutral-900 hover:border-ink"}`}
                style={{ left: q.x, top: q.y }}>
                {p.label}
              </button>
            );
          })}

          {marker && (() => {
            const q = toScreen(marker.lat, marker.lng);
            return <MapPin aria-label="선택한 위치" className="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-full fill-brand-500 text-white drop-shadow" style={{ left: q.x, top: q.y }} />;
          })()}
        </>
      )}

      {interactive && (
        <div data-ui className="absolute bottom-3 right-3 z-10 flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow">
          <button type="button" onClick={() => zoom(1)} aria-label="확대" className="grid size-10 place-items-center hover:bg-neutral-100"><Plus className="size-4" /></button>
          <button type="button" onClick={() => zoom(-1)} aria-label="축소" className="grid size-10 place-items-center border-t border-line hover:bg-neutral-100"><Minus className="size-4" /></button>
        </div>
      )}
      <span data-ui className="absolute bottom-2 left-3 z-10 rounded bg-white/80 px-1.5 text-[10px] text-muted">시연용 약도 · 실제 위치와 다를 수 있어요</span>
    </div>
  );
}
