"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { mountHeroScene } from "./hero-scene";

export function Hero() {
  const stage = useRef<HTMLElement>(null);
  const lightning = useRef<HTMLCanvasElement>(null);
  const tools = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (stage.current && lightning.current && tools.current) {
      return mountHeroScene(stage.current, lightning.current, tools.current);
    }
  }, []);

  return (
    <section className="hero" aria-labelledby="salon-name" ref={stage}>
      <canvas
        className="lightning"
        width={1672}
        height={941}
        aria-hidden="true"
        ref={lightning}
      />
      <canvas className="tools" aria-hidden="true" ref={tools} />
      <header className="hero-header">
        <h1 className="brand" id="salon-name">
          <span className="gem" aria-hidden="true" />
          Global Hair Saloon
        </h1>
        <nav className="hero-nav" aria-label="Main navigation">
          <Link href="#services">Services</Link>
          <Link href="#gallery">Gallery</Link>
          <Link href="#contact">Contact</Link>
        </nav>
      </header>
      <div className="actions">
        <Link href="/booking">Book Appointment</Link>
        <Link href="#style-lab">Explore Style Lab</Link>
      </div>
    </section>
  );
}
