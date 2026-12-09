"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Search, Store, UserRound } from "lucide-react";
import { switchUser } from "@/app/actions.ts";

// Mobile-only bottom navigation. Hidden on cafe pages, which carry their own booking bar.
export default function TabBar({ role }: { role: string }) {
  const path = usePathname();
  if (path.startsWith("/cafes/")) return null;

  const item = (active: boolean) =>
    `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-medium ${active ? "text-brand-500" : "text-muted"}`;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <Link href="/" className={item(path === "/")}>
        <Search className="size-6" /> 찾기
      </Link>
      <Link href="/bookings" className={item(path.startsWith("/bookings"))}>
        <CalendarDays className="size-6" /> {role === "host" ? "예약 현황" : "내 예약"}
      </Link>
      {role === "host" ? (
        <>
          <Link href="/host" className={item(path.startsWith("/host"))}>
            <Store className="size-6" /> 매장 관리
          </Link>
          <form action={switchUser} className="flex flex-1">
            <input type="hidden" name="uid" value="jimin" />
            <input type="hidden" name="next" value="/bookings" />
            <button className={item(false)}>
              <UserRound className="size-6" /> 대여자 모드
            </button>
          </form>
        </>
      ) : (
        <form action={switchUser} className="flex flex-1">
          <input type="hidden" name="uid" value="host-hapjeong" />
          <input type="hidden" name="next" value="/host" />
          <button className={item(false)}>
            <Store className="size-6" /> 사장님 모드
          </button>
        </form>
      )}
    </nav>
  );
}
