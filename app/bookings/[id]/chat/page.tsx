import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Lock } from "lucide-react";
import { getDb, getBooking, getCafe, getUser, chatRole, canChat, messagesOf, markRead } from "@/lib/db.ts";
import { fmtDate, todayKST } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";
import ChatRoom from "./ChatRoom.tsx";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const b = getBooking(db, Number(id));
  const me = await currentUser();
  // Only this booking's renter and host may even learn the room exists.
  if (!b || !chatRole(db, b.id, me.id)) notFound();
  const cafe = getCafe(db, b.cafe_id)!;
  const isRenter = me.id === b.renter_id;
  const other = isRenter ? getUser(db, cafe.host_id)! : getUser(db, b.renter_id)!;
  const next = b.dates.find((d) => d >= todayKST());

  const header = (
    <div className="flex items-center gap-4 border-b border-line pb-5">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-xl">
        <Image src={cafe.photos[0].src} alt="" fill sizes="56px" className="object-cover" />
      </div>
      <div className="min-w-0">
        <p className="text-lg font-semibold">{cafe.name}</p>
        <p className="text-sm text-muted">
          {next ? `다음 이용일 ${fmtDate(next)}` : "모든 회차 이용 완료"} · {isRenter ? `${other.name} 점주` : `${other.name} · ${b.brand}`}
        </p>
      </div>
    </div>
  );

  if (!canChat(db, b.id, me.id)) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-8 md:py-12">
        <Link href={`/bookings/${b.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"><ChevronLeft className="size-4" /> 예약 상세</Link>
        {header}
        <div className="py-20 text-center">
          <Lock className="mx-auto size-10 text-muted" strokeWidth={1.5} />
          <p className="mt-4 text-lg font-semibold">결제가 완료되면 채팅할 수 있어요</p>
          <p className="mt-1 text-muted">점주 승인 뒤 대여자가 결제해 예약이 확정되면 대화방이 열려요.</p>
        </div>
      </div>
    );
  }

  markRead(db, b.id, me.id);
  const msgs = messagesOf(db, b.id).map((m) => ({ id: m.id, mine: m.sender_id === me.id, body: m.body, at: m.created_at }));

  return (
    <div className="mx-auto flex max-w-2xl flex-col px-5 py-6 md:py-10">
      <Link href={isRenter ? "/bookings" : "/host"} className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> {isRenter ? "내 예약" : "예약 관리"}
      </Link>
      {header}
      <ChatRoom bookingId={b.id} messages={msgs} otherName={isRenter ? `${other.name} 점주` : other.name} />
    </div>
  );
}
