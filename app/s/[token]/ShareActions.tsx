"use client";

import { useState } from "react";
import { Download, Link2 } from "lucide-react";

export default function ShareActions({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid w-full grid-cols-2 gap-2">
      <button type="button" onClick={async () => {
        await navigator.clipboard.writeText(location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }} className="btn-brand flex items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-white">
        <Link2 className="size-5" /> {copied ? "복사했어요" : "링크 복사"}
      </button>
      <a href={`/s/${token}/image`} download={`영업일-${token}.png`}
        className="flex items-center justify-center gap-2 rounded-xl border border-ink bg-white py-3.5 font-semibold">
        <Download className="size-5" /> 이미지 저장
      </a>
    </div>
  );
}
