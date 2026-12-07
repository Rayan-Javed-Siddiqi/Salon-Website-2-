"use client";

import Image from "next/image";
import { useRef } from "react";

const photos = [
  { file: "interior2", alt: "Layered haircut with a tapered temple" },
  { file: "screenshot-2026-05-18-184151", alt: "Side part with a clean fade" },
  { file: "interior3", alt: "Curly crop and shaped beard" },
  {
    file: "screenshot-2026-05-18-184158",
    alt: "Cropped haircut with a shaved line",
  },
  { file: "interior4", alt: "Swept-back haircut in the salon" },
  {
    file: "screenshot-2026-05-18-184219",
    alt: "Back view of a tapered haircut",
  },
  {
    file: "screenshot-2026-05-18-184232",
    alt: "Short haircut with a shaped beard",
  },
];

export function GalleryStrip() {
  const track = useRef<HTMLUListElement>(null);

  function move(direction: number) {
    const strip = track.current;
    const first = strip?.children[0] as HTMLElement | undefined;
    const second = strip?.children[1] as HTMLElement | undefined;
    if (!strip || !first || !second) return;
    const end = strip.scrollWidth - strip.clientWidth;
    if (end <= 0) return;
    const step = second.offsetLeft - first.offsetLeft;
    const atEnd = strip.scrollLeft >= end - 2;
    const atStart = strip.scrollLeft <= 2;
    const target =
      direction > 0 && atEnd
        ? 0
        : direction < 0 && atStart
          ? end
          : Math.max(0, Math.min(end, strip.scrollLeft + direction * step));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({ left: target, behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <div className="gallery-strip">
      <ul
        className="gallery-track"
        id="salon-photos"
        aria-label="Original salon photographs"
        ref={track}
      >
        {photos.map(({ file, alt }) => (
          <li key={file}>
            <Image
              src={`/salon/${file}.webp`}
              alt={alt}
              fill
              sizes="(max-width: 640px) 74vw, 300px"
            />
          </li>
        ))}
      </ul>
      <div className="gallery-controls">
        <button
          type="button"
          aria-label="Previous photo"
          aria-controls="salon-photos"
          onClick={() => move(-1)}
        >
          ←
        </button>
        <button
          type="button"
          aria-label="Next photo"
          aria-controls="salon-photos"
          onClick={() => move(1)}
        >
          →
        </button>
      </div>
    </div>
  );
}
