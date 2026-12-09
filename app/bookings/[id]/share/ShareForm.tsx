"use client";

import { useActionState, useState } from "react";
import { ImagePlus } from "lucide-react";
import { createShareAction, type FormState } from "@/app/actions.ts";
import { toJpeg } from "@/components/toJpeg.ts";

const SAMPLES = [
  { src: "/photos/latte-machine.jpg", label: "라테" },
  { src: "/photos/espresso-pour.jpg", label: "에스프레소" },
  { src: "/photos/coldbrew-cans.jpg", label: "콜드브루" },
];


export default function ShareForm({ id, dates, menu, meta }: {
  id: number; dates: { value: string; label: string }[]; menu: string; meta: { cafe: string; location: string; time: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createShareAction, null);
  const [photo, setPhoto] = useState(SAMPLES[0].src);
  const [upload, setUpload] = useState<string | null>(null);
  const [name, setName] = useState(menu);
  const [date, setDate] = useState(dates[0].value);
  const [err, setErr] = useState("");

  return (
    <form action={action} className="flex flex-col md:flex-row gap-10 lg:gap-16">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="photo" value={photo} />

      <div className="min-w-0 flex-1 space-y-8">
        <label className="block">
          <span className="mb-2 block font-semibold">영업일</span>
          <select name="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-neutral-400 px-4 py-3">
            {dates.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block font-semibold">대표 메뉴</span>
          <input name="menu" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required className="w-full rounded-xl border border-neutral-400 px-4 py-3" />
        </label>
        <fieldset>
          <legend className="mb-2 font-semibold">메뉴 사진</legend>
          <div className="grid grid-cols-4 gap-2">
            <label className={`grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-xl border-2 text-sm text-muted ${upload && photo === upload ? "border-brand-500" : "border-dashed border-neutral-300"}`}>
              {upload
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={upload} alt="올린 사진" className="size-full object-cover" />
                : <span className="flex flex-col items-center gap-1"><ImagePlus className="size-6" /> 직접 올리기</span>}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const url = await toJpeg(f);
                  setUpload(url); setPhoto(url); setErr("");
                } catch { setErr("사진을 읽지 못했어요. 다른 사진을 골라 주세요."); }
              }} />
            </label>
            {SAMPLES.map((s) => (
              <button key={s.src} type="button" onClick={() => setPhoto(s.src)} aria-pressed={photo === s.src}
                className={`relative aspect-square overflow-hidden rounded-xl border-2 ${photo === s.src ? "border-brand-500" : "border-transparent"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.src} alt={`샘플 사진 · ${s.label}`} className="size-full object-cover" />
              </button>
            ))}
          </div>
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
        </fieldset>
        {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
        <button disabled={pending} className="btn-brand w-full rounded-xl py-4 font-semibold text-white disabled:opacity-60">
          {pending ? "만드는 중…" : "공유 카드 만들기"}
        </button>
      </div>

      {/* Live preview — same layout as /s/[token] */}
      <div className="mx-auto w-[280px] shrink-0">
        <p className="mb-2 text-sm text-muted">미리 보기</p>
        <div className="relative aspect-[9/16] overflow-hidden rounded-3xl bg-neutral-900 text-white shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="absolute inset-0 h-[62%] w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 p-5">
            <p className="text-[26px] font-bold leading-tight">{name || "메뉴명"}</p>
            <p className="mt-3 text-sm">{dates.find((d) => d.value === date)?.label} · {meta.time}</p>
            <p className="mt-1 text-sm text-white/80">{meta.cafe}</p>
            <p className="text-xs text-white/60">{meta.location}</p>
          </div>
        </div>
      </div>
    </form>
  );
}
