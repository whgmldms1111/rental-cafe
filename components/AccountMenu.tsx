"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Check, Menu, RotateCcw } from "lucide-react";
import { resetAction, switchUser } from "@/app/actions.ts";

type Account = { id: string; label: string; role: string };

export default function AccountMenu({ me, accounts }: { me: { id: string; name: string; role: string }; accounts: Account[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  useEffect(() => setOpen(false), [path, me.id]);

  // Where to land after switching: hosts → their dashboard, renters stay unless the page is someone else's.
  const nextFor = (a: Account) =>
    a.role === "host" ? "/host" : path.startsWith("/host") || path.startsWith("/bookings/") ? "/bookings" : path;

  const group = (role: string, title: string) => (
    <div className="py-2">
      <p className="px-4 pb-1 text-xs font-semibold text-muted">{title}</p>
      {accounts.filter((a) => a.role === role).map((a) => (
        <form key={a.id} action={switchUser} onSubmit={() => setOpen(false)}>
          <input type="hidden" name="uid" value={a.id} />
          <input type="hidden" name="next" value={nextFor(a)} />
          <button className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm hover:bg-neutral-100">
            <span className={a.id === me.id ? "font-semibold" : ""}>{a.label}</span>
            {a.id === me.id && <Check className="size-4 text-brand-500" />}
          </button>
        </form>
      ))}
    </div>
  );

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`계정 메뉴 · ${me.role === "host" ? "사장님" : me.name}`}
        className="flex items-center gap-2.5 rounded-full border border-line py-1.5 pl-3.5 pr-1.5 hover:shadow-md transition-shadow"
      >
        <Menu className="size-4" />
        <span className="hidden sm:inline text-sm font-medium">{me.role === "host" ? "사장님" : me.name}</span>
        <span className={`grid size-8 place-items-center rounded-full text-sm font-bold text-white ${me.role === "host" ? "bg-neutral-800" : "bg-brand-500"}`}>
          {me.name.slice(0, 1)}
        </span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-72 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white shadow-[0_8px_28px_rgba(0,0,0,0.18)]">
          <p className="border-b border-line px-4 py-3 text-xs text-muted">시연 계정 전환 · 로그인 없이 역할을 바꿔요</p>
          {group("renter", "대여자")}
          <div className="border-t border-line" />
          {group("host", "카페 사장님")}
          <div className="border-t border-line" />
          <form
            action={resetAction}
            onSubmit={(e) => {
              if (!confirm("모든 신청·예약을 처음 상태로 되돌릴까요?")) e.preventDefault();
              else setOpen(false);
            }}
          >
            <button className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-muted hover:bg-neutral-100">
              <RotateCcw className="size-4" /> 시연 데이터 초기화
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
