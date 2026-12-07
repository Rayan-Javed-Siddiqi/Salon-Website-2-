import Link from "next/link";

export function Hero() {
  return (
    <section className="hero" aria-labelledby="salon-name">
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
