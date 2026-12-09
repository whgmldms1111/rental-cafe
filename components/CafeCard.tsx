import Image from "next/image";
import Link from "next/link";
import type { Cafe } from "@/lib/db.ts";
import { equipShort, pyeong, WEEKDAYS, won } from "@/lib/logic.ts";

export default function CafeCard({ cafe }: { cafe: Cafe }) {
  const [first, second] = cafe.photos;
  const sizes = "(min-width:1280px) 25vw, (min-width:768px) 33vw, 100vw";
  return (
    <Link href={`/cafes/${cafe.id}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-100">
        <Image src={first.src} alt={`${cafe.name} ${first.caption}`} fill sizes={sizes} className="object-cover transition duration-500 group-hover:scale-[1.03]" />
        {second && <Image src={second.src} alt="" fill sizes={sizes} className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />}
        {cafe.single_day ? (
          <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-sm">하루 대여 가능</span>
        ) : (
          <span className="absolute left-3 top-3 rounded-full bg-neutral-900/80 px-3 py-1 text-xs font-semibold text-white">월 단위 정기만</span>
        )}
      </div>
      <div className="mt-3.5">
        <p className="text-[17px] font-semibold">{cafe.name}</p>
        <p className="text-sm text-muted">{cafe.area} · 서울 {cafe.district}{cafe.location_note && ` · ${cafe.location_note}`}</p>
        {/* 가격이 왜 다른지: 평수 · 좌석 · 포함 장비를 대여료 옆에 */}
        <p className="mt-2 text-[15px]">
          <span className="font-semibold">{won(cafe.price)}</span><span className="text-muted"> / 1회 · 매주 {cafe.weekdays.map((d) => WEEKDAYS[d]).join("·")}</span>
        </p>
        <p className="text-sm text-muted">
          약 {pyeong(cafe.area_m2)}평 · 좌석 {cafe.seats}석 · {cafe.equipment_ok.length ? `${equipShort(cafe.equipment_ok)} 포함` : "장비 없음"}
        </p>
      </div>
    </Link>
  );
}
