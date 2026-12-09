import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb, publicShare } from "@/lib/db.ts";
import { fmtDate } from "@/lib/logic.ts";
import ShareActions from "./ShareActions.tsx";

type P = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = publicShare(getDb(), (await params).token);
  return s ? { title: `${s.menu} · ${fmtDate(s.date)} · ${s.cafe}` } : {};
}

// Public, customer-facing: menu, date, time, cafe, public location. Nothing else.
// ponytail: fixed full-screen layer hides the site chrome instead of a separate root layout.
export default async function PublicShare({ params }: P) {
  const s = publicShare(getDb(), (await params).token);
  if (!s) notFound();
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-neutral-100">
      <div className="mx-auto flex min-h-full max-w-[440px] flex-col items-center justify-center gap-5 p-5">
        <article className="relative aspect-[9/16] w-full overflow-hidden rounded-[28px] bg-neutral-900 text-white shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.photo} alt={`${s.menu} 사진`} className="absolute inset-0 h-[62%] w-full object-cover" />
          <div className="absolute inset-x-0 top-[55%] h-[10%] bg-gradient-to-b from-transparent to-neutral-900" />
          <div className="absolute inset-x-0 bottom-0 p-7">
            <p className="text-sm font-semibold text-brand-100">{s.brand} 하루 영업</p>
            <h1 className="mt-2 text-[40px] font-bold leading-[1.1] tracking-tight">{s.menu}</h1>
            <p className="mt-5 text-lg font-semibold">{fmtDate(s.date)} · {s.open}–{s.close}</p>
            <p className="mt-1 text-white/85">{s.cafe}</p>
            <p className="text-sm text-white/60">{s.location}</p>
          </div>
        </article>
        <ShareActions token={s.token} />
      </div>
    </div>
  );
}
