"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { mountHeroScene } from "./hero-scene";

export function HomepageBackdrop() {
  const isAdmin = usePathname() === "/admin";
  const stage = useRef<HTMLDivElement>(null);
  const lightning = useRef<HTMLCanvasElement>(null);
  const tools = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isAdmin && stage.current && lightning.current && tools.current) {
      return mountHeroScene(stage.current, lightning.current, tools.current);
    }
  }, [isAdmin]);

  if (isAdmin) return null;

  return (
    <div className="homepage-backdrop" aria-hidden="true" ref={stage}>
      <canvas className="lightning" width={1672} height={941} ref={lightning} />
      <canvas ref={tools} />
    </div>
  );
}
