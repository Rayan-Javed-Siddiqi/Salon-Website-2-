"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const photos = [
  { file: "interior2", alt: "Layered haircut with a tapered temple" },
  { file: "screenshot-2026-05-18-184151", alt: "Side part with a clean fade" },
  { file: "interior3", alt: "Curly crop and shaped beard" },
  { file: "screenshot-2026-05-18-184158", alt: "Cropped haircut with a shaved line" },
  { file: "interior4", alt: "Swept-back haircut in the salon" },
  { file: "screenshot-2026-05-18-184219", alt: "Back view of a tapered haircut" },
  { file: "screenshot-2026-05-18-184232", alt: "Short haircut with a shaped beard" },
];

export function GalleryStrip() {
  const gallery = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  const move = useCallback((direction: number) => {
    const strip = track.current;
    const first = strip?.children[0] as HTMLElement | undefined;
    const second = strip?.children[1] as HTMLElement | undefined;
    if (!strip || !first || !second) return;
    const end = strip.scrollWidth - strip.clientWidth;
    if (end <= 0) return;
    const step = second.offsetLeft - first.offsetLeft;
    const atEnd = strip.scrollLeft >= end - 2;
    const atStart = strip.scrollLeft <= 2;
    const target = direction > 0 && atEnd ? 0
      : direction < 0 && atStart ? end
      : Math.max(0, Math.min(end, strip.scrollLeft + direction * step));
    strip.scrollTo({ left: target, behavior: reduced ? "instant" : "smooth" });
  }, [reduced]);

  useEffect(() => {
    const region = gallery.current;
    if (!region || paused || reduced) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(region);
    const timer = window.setInterval(() => {
      if (visible && !document.hidden && !region.matches(":hover, :focus-within")) move(1);
    }, 4300);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [move, paused, reduced]);

  return (
    <div className="gallery-strip" ref={gallery}>
      <ul className="gallery-track" id="salon-photos" aria-label="Original salon photographs" ref={track}>
        {photos.map(({ file, alt }) => (
          <li key={file}>
            <Image src={`/salon/${file}.webp`} alt={alt} fill sizes="(max-width: 640px) 74vw, 300px" />
          </li>
        ))}
      </ul>
      <div className="gallery-controls">
        <button type="button" aria-controls="salon-photos" onClick={() => move(-1)}>← <span>Previous</span></button>
        {!reduced && <button type="button" aria-controls="salon-photos" onClick={() => setPaused((value) => !value)}>{paused ? "Play" : "Pause"}</button>}
        <button type="button" aria-controls="salon-photos" onClick={() => move(1)}><span>Next</span> →</button>
      </div>
    </div>
  );
}
