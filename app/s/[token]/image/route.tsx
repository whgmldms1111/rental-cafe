import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getDb, publicShare } from "@/lib/db.ts";
import { fmtDate } from "@/lib/logic.ts";

const fontDir = join(process.cwd(), "node_modules/pretendard/dist/public/static");
const fonts = Promise.all([
  readFile(join(fontDir, "Pretendard-Regular.otf")),
  readFile(join(fontDir, "Pretendard-Bold.otf")),
]);

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const s = publicShare(getDb(), (await params).token);
  if (!s) return new Response("Not found", { status: 404 });
  // Satori can't fetch relative URLs; inline sample photos as data URLs.
  const photo = s.photo.startsWith("data:")
    ? s.photo
    : `data:image/jpeg;base64,${(await readFile(join(process.cwd(), "public", s.photo))).toString("base64")}`;
  const [regular, bold] = await fonts;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#171717", color: "white", fontFamily: "Pretendard" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" width={1080} height={1190} style={{ width: 1080, height: 1190, objectFit: "cover" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, padding: "0 80px" }}>
          <div style={{ fontSize: 36, color: "#ffd9bf" }}>{`${s.brand} 하루 영업`}</div>
          <div style={{ fontSize: 104, fontWeight: 700, lineHeight: 1.1, marginTop: 16 }}>{s.menu}</div>
          <div style={{ fontSize: 48, fontWeight: 700, marginTop: 48 }}>{`${fmtDate(s.date)} · ${s.open}–${s.close}`}</div>
          <div style={{ fontSize: 40, marginTop: 12, opacity: 0.85 }}>{s.cafe}</div>
          <div style={{ fontSize: 32, marginTop: 4, opacity: 0.6 }}>{s.location}</div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: [
        { name: "Pretendard", data: regular, weight: 400, style: "normal" },
        { name: "Pretendard", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
