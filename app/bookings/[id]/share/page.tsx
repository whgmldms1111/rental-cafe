import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getDb, getBooking, getCafe, sharesOf } from "@/lib/db.ts";
import { fmtDate, todayKST } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import ShareForm from "./ShareForm.tsx";

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const b = getBooking(db, Number(id));
  const me = await currentUser();
  if (!b || b.status !== "confirmed" || b.renter_id !== me.id) notFound();
  const cafe = getCafe(db, b.cafe_id)!;
  const today = todayKST();
  const upcoming = b.dates.filter((d) => d >= today);
  const shares = sharesOf(db, b.id);

  return (
    <div className="mx-auto max-w-[1080px] px-5 md:px-10 py-6 md:py-12">
      <Link href={`/bookings/${b.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> 예약 상세
      </Link>
      <h1 className="text-[28px] md:text-[40px] font-bold tracking-tight">영업일 공유 카드</h1>
      <p className="mt-2 text-muted md:text-lg">손님에게 보낼 세로 카드를 만들어요. 날짜·시간·카페명·공개 위치만 담기고, 금액이나 채팅은 들어가지 않아요.</p>

      <div className="mt-10">
        <ShareForm
          id={b.id}
          dates={(upcoming.length ? upcoming : b.dates).map((d) => ({ value: d, label: fmtDate(d) }))}
          menu={b.menu}
          meta={{ cafe: cafe.name, location: cafe.public_location, time: `${b.open}–${b.close}` }}
        />
      </div>

      {shares.length > 0 && (
        <section className="mt-14 border-t border-line pt-8">
          <h2 className="mb-3 text-lg font-semibold">만든 카드</h2>
          <ul className="space-y-2 text-[15px]">
            {shares.map((s) => (
              <li key={s.token}><Link href={`/s/${s.token}`} className="underline underline-offset-4">{fmtDate(s.date)} · {s.menu}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
