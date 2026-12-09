import type { Metadata } from "next";
import Link from "next/link";
import { Coffee } from "lucide-react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { currentUser } from "@/lib/session.ts";
import { getDb, listUsers, cafesOfHost } from "@/lib/db.ts";
import { switchUser } from "./actions.ts";
import AccountMenu from "@/components/AccountMenu.tsx";
import TabBar from "@/components/TabBar.tsx";

export const metadata: Metadata = {
  title: "쉬는날 카페 — 쉬는 카페에서, 내 브랜드로 영업",
  description: "카페 정기휴무일을 대여하는 플랫폼 시연",
};

// "합정 골목카페 사장님" / "합정 골목카페 외 1곳 사장님" / "신규 사장님 · 매장 없음"
const hostLabel = (names: string[], name: string) =>
  names.length ? `${names[0]}${names.length > 1 ? ` 외 ${names.length - 1}곳` : ""} 사장님` : `${name} · 매장 없음`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const me = await currentUser();
  const db = getDb();
  // Account switcher: renters + the demo host first, then other hosts.
  const accounts = listUsers(db).map((u) => ({
    id: u.id,
    label: u.role === "host" ? hostLabel(cafesOfHost(db, u.id).map((c) => c.name), u.name) : `${u.name} · ${u.brand}`,
    role: u.role,
  }));

  return (
    <html lang="ko">
      <body className="min-h-dvh flex flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 md:h-20 max-w-[1280px] items-center justify-between gap-4 px-5 md:px-10">
            <Link href="/" className="flex items-center gap-2 text-brand-500">
              <Coffee className="size-7" strokeWidth={2.4} />
              <span className="text-xl font-extrabold tracking-tight">쉬는날 카페</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 text-[15px] font-medium">
              <Link href="/" className="rounded-full px-4 py-2.5 hover:bg-neutral-100">카페 찾기</Link>
              <Link href="/bookings" className="rounded-full px-4 py-2.5 hover:bg-neutral-100">
                {me.role === "host" ? "예약 현황" : "내 예약"}
              </Link>
              {me.role === "host" ? (
                <>
                  <Link href="/host" className="rounded-full px-4 py-2.5 hover:bg-neutral-100">매장 관리</Link>
                  <form action={switchUser}>
                    <input type="hidden" name="uid" value="jimin" />
                    <input type="hidden" name="next" value="/bookings" />
                    <button className="rounded-full px-4 py-2.5 hover:bg-neutral-100">대여자 모드로 전환</button>
                  </form>
                </>
              ) : (
                <form action={switchUser}>
                  <input type="hidden" name="uid" value="host-hapjeong" />
                  <input type="hidden" name="next" value="/host" />
                  <button className="rounded-full px-4 py-2.5 hover:bg-neutral-100">사장님 모드</button>
                </form>
              )}
            </nav>

            <AccountMenu me={{ id: me.id, name: me.name, role: me.role }} accounts={accounts} />
          </div>
        </header>

        <main className="flex-1 pb-24 md:pb-0">{children}</main>

        <footer className="hidden md:block border-t border-line bg-neutral-50">
          <div className="mx-auto max-w-[1280px] px-10 py-8 text-sm text-muted flex justify-between">
            <span>© 쉬는날 카페 · 개인 창업 과제 시연용. 매장·인물·가격·날짜는 모두 가상 예시입니다.</span>
            <span>사진: Unsplash</span>
          </div>
        </footer>

        <TabBar role={me.role} />
      </body>
    </html>
  );
}
