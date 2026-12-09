import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Lock, MessageCircle } from "lucide-react";
import { getDb, bookingsOfRenter, bookingsOfCafe, cafesOfHost, getCafe, getUser, quoteOf, unreadCount } from "@/lib/db.ts";
import { fmtDate, won } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import StatusBadge from "@/components/StatusBadge.tsx";

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ cafe?: string }> }) {
  const me = await currentUser();
  const db = getDb();
  const isHost = me.role === "host";
  const mine = isHost ? cafesOfHost(db, me.id) : [];
  const sel = (await searchParams).cafe;
  const pick = mine.find((c) => c.id === sel); // undefined → all my cafes
  const list = isHost
    ? (pick ? [pick] : mine).flatMap((c) => bookingsOfCafe(db, c.id)).sort((a, b) => b.id - a.id)
    : bookingsOfRenter(db, me.id);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

  return (
    <div className="mx-auto max-w-[1120px] px-5 md:px-10 py-8 md:py-12">
      <h1 className="text-2xl md:text-[32px] font-semibold">{isHost ? `${pick?.name ?? "전체 매장"} 예약 현황` : "내 예약"}</h1>
      <p className="mt-1 text-muted">{isHost ? "신청부터 확정까지 모든 대여 건이에요." : `${me.name}님의 신청과 확정된 대여 일정이에요.`}</p>
      {mine.length > 1 && (
        <nav aria-label="매장 선택" className="mt-5 flex gap-2 overflow-x-auto no-scrollbar">
          {[{ id: "", name: "전체" }, ...mine].map((c) => (
            <Link key={c.id} href={c.id ? `/bookings?cafe=${c.id}` : "/bookings"} aria-current={(pick?.id ?? "") === c.id ? "page" : undefined}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm ${(pick?.id ?? "") === c.id ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {list.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-line p-10 text-center">
          <CalendarDays className="mx-auto size-10 text-muted" strokeWidth={1.5} />
          <p className="mt-4 text-lg font-semibold">아직 예약이 없어요</p>
          <Link href="/" className="mt-5 inline-block rounded-xl bg-ink px-5 py-3 font-semibold text-white">카페 찾아보기</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {list.map((b) => {
            const cafe = getCafe(db, b.cafe_id)!;
            const next = b.status === "confirmed" ? b.dates.find((d) => d >= today) : undefined;
            const who = isHost ? `${cafe.name} · ${b.brand} · ${getUser(db, b.renter_id)?.name}` : cafe.area;
            const unread = b.status === "confirmed" ? unreadCount(db, b.id, me.id) : 0;
            return (
              <div key={b.id} className="overflow-hidden rounded-2xl border border-line transition hover:shadow-[0_6px_16px_rgba(0,0,0,0.12)]">
              <Link href={`/bookings/${b.id}`} className="flex gap-4 p-4">
                <div className="relative size-24 md:size-28 shrink-0 overflow-hidden rounded-xl">
                  <Image src={cafe.photos[0].src} alt="" fill sizes="112px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{cafe.name}</p>
                    <StatusBadge status={b.status} />
                  </div>
                  <p className="text-sm text-muted">{who}</p>
                  <p className="mt-2 text-sm">
                    {next ? <><span className="font-semibold">다음 이용일</span> {fmtDate(next)}</>
                      : b.status === "confirmed" ? <span className="text-muted">모든 회차 이용 완료</span>
                      : <span className="text-muted">{fmtDate(b.dates[0], false)} 시작</span>}
                  </p>
                  <p className="mt-1 line-clamp-1 text-sm text-muted">{b.dates.map((d) => fmtDate(d, false)).join(" · ")}</p>
                  <p className="mt-1 text-sm font-semibold tabular-nums">
                    {b.count}회 · {isHost ? `정산 예정 ${won(quoteOf(b).payout)}` : `결제 ${won(quoteOf(b).pay)}`}
                  </p>
                </div>
              </Link>
              <div className="flex items-center justify-between gap-3 border-t border-line bg-neutral-50 px-4 py-2.5 text-sm">
                {b.status === "confirmed" ? (
                  <>
                    <span className={unread ? "font-semibold text-brand-700" : "text-muted"}>{unread ? `새 메시지 ${unread}` : "대화방 열림"}</span>
                    <Link href={`/bookings/${b.id}/chat`} className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
                      <MessageCircle className="size-4" /> {isHost ? "대여자와 채팅" : "점주와 채팅"}
                    </Link>
                  </>
                ) : (
                  <span className="flex items-center gap-1.5 text-muted"><Lock className="size-3.5" /> 결제가 완료되면 채팅할 수 있어요</span>
                )}
              </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
