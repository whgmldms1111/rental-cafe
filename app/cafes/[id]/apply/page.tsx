import { notFound, redirect } from "next/navigation";
import { getDb, getCafe, blockedMap, confirmedMap } from "@/lib/db.ts";
import { addMonths, equipShort, pyeong, todayKST } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import ApplyForm from "./ApplyForm.tsx";

export default async function ApplyPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string; mode?: string; start?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const db = getDb();
  const cafe = getCafe(db, id);
  if (!cafe) notFound();
  const me = await currentUser();
  if (cafe.host_id === me.id) redirect("/host"); // 내 카페는 빌릴 수 없어요
  if (!cafe.verified) notFound();

  const today = todayKST();
  const months = Array.from({ length: 12 }, (_, i) => addMonths(today.slice(0, 7), i));
  const mode = !cafe.single_day || sp.mode === "period" ? "period" : "dates";
  const start = /^\d{4}-\d{2}-\d{2}$/.test(sp.start ?? "") ? sp.start! : null;
  const month = start?.slice(0, 7) ?? (months.includes(sp.month ?? "") ? sp.month! : months[1]);

  return (
    <ApplyForm
      cafe={{
        id: cafe.id, name: cafe.name, area: cafe.area, price: cafe.price, weekdays: cafe.weekdays, open: cafe.open, close: cafe.close,
        equipment: cafe.equipment_ok, photo: cafe.photos[0].src, singleDay: !!cafe.single_day, longDiscount: !!cafe.long_discount,
        basis: `약 ${pyeong(cafe.area_m2)}평 · 좌석 ${cafe.seats}석 · ${equipShort(cafe.equipment_ok) || "장비 없음"}`, locationNote: cafe.location_note,
      }}
      blocked={Object.fromEntries(blockedMap(db, cafe.id))}
      confirmed={[...confirmedMap(db, cafe.id).keys()]}
      today={today}
      months={months}
      initial={{ mode, month, start }}
      user={{ role: me.role, brand: me.brand, menu: me.default_menu }}
    />
  );
}
