"use client";

import { startTransition, useActionState, useState } from "react";
import { ImagePlus } from "lucide-react";
import { registerCafeAction, type FormState } from "@/app/actions.ts";
import { EQUIPMENT, WEEKDAYS } from "@/lib/logic.ts";
import { toJpeg } from "@/components/toJpeg.ts";
import LocationPicker from "@/components/LocationPicker.tsx";

const SAMPLES = ["/photos/sunny-window.jpg", "/photos/wood-counter-brew.jpg", "/photos/storefront-plants.jpg"];
const DISTRICTS = ["마포구", "서대문구", "용산구", "성동구", "광진구", "중구", "종로구", "영등포구", "강남구", "송파구", "관악구", "기타"];
const field = "w-full rounded-xl border border-neutral-400 px-4 py-3 outline-none focus:border-ink";
const chip = "block rounded-full border border-line px-4 py-2 text-sm peer-checked:border-ink peer-checked:bg-neutral-100 peer-checked:font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-ink";

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-10">
      <h2 className="text-xl font-semibold">{title}</h2>
      {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}
const Label = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <label className="block"><span className="mb-1.5 block text-sm font-semibold">{t}</span>{children}</label>
);

export default function RegisterForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(registerCafeAction, null);
  const [photo, setPhoto] = useState(SAMPLES[0]);
  const [upload, setUpload] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [requestKey] = useState(() => crypto.randomUUID()); // 같은 제출을 연타해도 매장은 한 곳만

  return (
    <form
      // Not action={action}: React resets the form after an action, which would wipe a long form on a validation error.
      onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => action(f)); }}
      className="mt-10 space-y-10">
      <input type="hidden" name="photo" value={photo} />
      <input type="hidden" name="requestKey" value={requestKey} />

      <Section title="카페 정보">
        <Label t="카페 이름"><input name="name" required maxLength={30} placeholder="예: 망원 새벽카페" className={field} /></Label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Label t="동네"><input name="area" required maxLength={12} placeholder="예: 망원" className={field} /></Label>
          <Label t="구">
            <select name="district" className={field}>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select>
          </Label>
        </div>
        <Label t="공개용 위치 설명"><input name="publicLocation" maxLength={40} placeholder="예: 망원역 2번 출구 도보 5분" className={field} /></Label>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">매장 위치</legend>
          <LocationPicker />
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label t="면적 (㎡)"><input name="areaM2" type="number" min={1} required inputMode="numeric" placeholder="예: 33" className={field} /></Label>
          <Label t="이용 가능한 좌석 수"><input name="seats" type="number" min={0} required inputMode="numeric" placeholder="예: 12" className={field} /></Label>
          <Label t="입지 특성"><input name="locationNote" maxLength={40} placeholder="예: 역세권 · 유동인구 많음" className={field} /></Label>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">대표 사진</legend>
          <div className="grid grid-cols-4 gap-2">
            <label className={`grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-xl border-2 text-sm text-muted ${upload && photo === upload ? "border-brand-500" : "border-dashed border-neutral-300"}`}>
              {upload
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={upload} alt="올린 사진" className="size-full object-cover" />
                : <span className="flex flex-col items-center gap-1 text-center"><ImagePlus className="size-6" /> 직접 올리기</span>}
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const url = await toJpeg(f);
                  setUpload(url); setPhoto(url); setErr("");
                } catch { setErr("사진을 읽지 못했어요. 다른 사진을 골라 주세요."); }
              }} />
            </label>
            {SAMPLES.map((s, i) => (
              <button key={s} type="button" onClick={() => setPhoto(s)} aria-pressed={photo === s}
                className={`aspect-square overflow-hidden rounded-xl border-2 ${photo === s ? "border-brand-500" : "border-transparent"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s} alt={`샘플 사진 ${i + 1}`} className="size-full object-cover" />
              </button>
            ))}
          </div>
          {err && <p role="alert" className="mt-2 text-sm text-red-700">{err}</p>}
        </fieldset>
      </Section>

      <Section title="빌려줄 날과 시간" desc="정기휴무일마다 한 팀에게 빌려줘요. 시간에는 준비·마감 청소가 포함돼요.">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">정기휴무일</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((w, i) => (
              <label key={w} className="cursor-pointer">
                <input type="checkbox" name="weekdays" value={i} className="peer sr-only" />
                <span className={chip}>{w}요일</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Label t="시작"><input type="time" name="open" defaultValue="09:00" required className={field} /></Label>
          <Label t="종료"><input type="time" name="close" defaultValue="18:00" required className={field} /></Label>
        </div>
      </Section>

      <Section title="장비와 메뉴">
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">사용할 수 있는 장비</legend>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <label key={e} className="cursor-pointer">
                <input type="checkbox" name="equipment" value={e} className="peer sr-only" />
                <span className={chip}>{e}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Label t="판매 가능한 메뉴"><input name="menu" required maxLength={60} placeholder="예: 커피·음료, 구움과자(포장 반입)" className={field} /></Label>
      </Section>

      <Section title="요금과 규칙">
        <Label t="1회 대여료 (원)">
          <input name="price" required inputMode="numeric" pattern="[0-9,]+" placeholder="예: 90000" className={field} />
          <span className="mt-1.5 block text-xs text-muted">
            기준: 약 10평 80,000원 · 약 20평 150,000원 · 30평 이상 250,000원. 20석 이상 매장은 200,000원부터예요. 인기 상권이면 더 높게 정할 수 있어요.
          </span>
        </Label>
        <Label t="이용 규칙 (한 줄에 하나)">
          <textarea name="rules" rows={4} placeholder={"마감 후 머신 백플러싱\n바닥 청소 후 퇴실\n주방 화구 사용 불가"} className={field} />
        </Label>
      </Section>

      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{state.error}</p>}
      <div className="border-t border-line pt-8">
        <button disabled={pending} className="btn-brand w-full rounded-xl py-4 font-semibold text-white disabled:opacity-60 sm:w-auto sm:px-10">
          {pending ? "신청하는 중…" : "등록 신청하기"}
        </button>
        <p className="mt-3 text-sm text-muted">플랫폼이 영업 신고·장비 상태를 확인한 뒤 공개해요. 확인 중에는 검색에 나오지 않아요.</p>
      </div>
    </form>
  );
}
