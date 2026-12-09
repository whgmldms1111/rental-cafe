import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { currentUser } from "@/lib/session.ts";
import SwitchPrompt from "@/components/SwitchPrompt.tsx";
import RegisterForm from "./RegisterForm.tsx";

export default async function NewCafePage() {
  const me = await currentUser();
  if (me.role !== "host") {
    return <SwitchPrompt title="매장 등록은 사장님 모드에서 할 수 있어요." uid="host-new" label="신규 사장님으로 전환" next="/host/new" />;
  }
  return (
    <div className="mx-auto max-w-[880px] px-5 md:px-10 py-6 md:py-12">
      <Link href="/host" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> 매장 관리
      </Link>
      <h1 className="text-[28px] md:text-[40px] font-bold tracking-tight">내 카페 등록</h1>
      <p className="mt-2 text-muted md:text-lg">쉬는 날 내 카페를 다른 바리스타에게 빌려주세요. 여러 매장을 등록할 수 있고, 매장 관리에서 매장별로 예약을 관리해요.</p>
      <RegisterForm />
    </div>
  );
}
