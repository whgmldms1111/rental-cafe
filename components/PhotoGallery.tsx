import Image from "next/image";
import type { Photo } from "@/lib/db.ts";

// Desktop: 1 large + rest mosaic. Mobile: swipeable strip. Captions always visible (장비명 · 사용 가능).
export default function PhotoGallery({ photos, name }: { photos: Photo[]; name: string }) {
  const rest = photos.slice(1, 5);
  const span = rest.length === 4 ? "" : rest.length === 1 ? "col-span-2 row-span-2" : "col-span-2";
  const Caption = ({ text }: { text: string }) => (
    <span className="absolute bottom-3 left-3 rounded-md bg-black/60 px-2 py-1 text-xs font-medium text-white">{text}</span>
  );

  return (
    <>
      <div className="hidden md:grid h-[440px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-2xl">
        <figure className="relative col-span-2 row-span-2">
          <Image src={photos[0].src} alt={`${name} ${photos[0].caption}`} fill priority sizes="50vw" className="object-cover" />
          <Caption text={photos[0].caption} />
        </figure>
        {rest.map((p) => (
          <figure key={p.src + p.caption} className={`relative ${span}`}>
            <Image src={p.src} alt={p.caption} fill sizes="25vw" className="object-cover" />
            <Caption text={p.caption} />
          </figure>
        ))}
      </div>

      <div className="md:hidden -mx-5 flex snap-x snap-mandatory overflow-x-auto no-scrollbar">
        {photos.map((p, i) => (
          <figure key={p.src + p.caption} className="relative aspect-[4/3] w-full shrink-0 snap-center">
            <Image src={p.src} alt={p.caption} fill priority={i === 0} sizes="100vw" className="object-cover" />
            <Caption text={p.caption} />
            <span className="absolute bottom-3 right-3 rounded-md bg-black/60 px-2 py-1 text-xs text-white">{i + 1} / {photos.length}</span>
          </figure>
        ))}
      </div>
    </>
  );
}
