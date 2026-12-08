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
      <div className="hero-intro section-copy" id="intro">
        <p className="section-label">Our approach</p>
        <h2>The art of hair</h2>
        <p>
          It starts with how you want to look and how you wear your hair every
          day. We shape the cut, texture, and finish around that.
        </p>
        <div className="actions">
          <a href="#booking">Book Appointment</a>
          <Link href="/style-lab">Explore Style Lab</Link>
        </div>
      </div>
    </section>
  );
}
