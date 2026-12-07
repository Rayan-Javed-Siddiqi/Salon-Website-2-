import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

const services = [
  { name: "Haircuts", description: "A tidy-up, a fresh fade, or a change of shape. Talk through the look with your stylist before the cut." },
  { name: "Beard grooming", description: "Beard trims and shaping, from a light clean-up to a more defined outline." },
  { name: "Styling", description: "A finish that suits your haircut and how you like to wear it." },
];

const photos = [
  { file: "interior2", alt: "Side profile of a layered haircut with a tapered temple", width: 408, height: 500 },
  { file: "screenshot-2026-05-18-184151", alt: "Side-parted hairstyle with a clean fade", width: 366, height: 462 },
  { file: "interior3", alt: "Curly crop and shaped beard seen from the side", width: 405, height: 504 },
  { file: "screenshot-2026-05-18-184158", alt: "Close-up of a cropped haircut with a shaved line", width: 361, height: 263 },
  { file: "screenshot-2026-05-18-184219", alt: "Back view of a tapered haircut", width: 358, height: 258 },
  { file: "screenshot-2026-05-18-184232", alt: "Side profile of a short haircut and beard", width: 365, height: 362 },
];

const directions = "https://maps.app.goo.gl/VbVcrJQ132Wo4tNg8?g_st=ic";

export function HomepageSections() {
  return (
    <div className="home-sections">
      <section className="home-section service-section" id="services" aria-labelledby="services-heading">
        <div>
          <p className="section-label">Services</p>
          <h2 id="services-heading">The craft</h2>
        </div>
        <div className="service-list">
          {services.map(({ name, description }) => (
            <details key={name} name="salon-service">
              <summary>{name}<span className="service-toggle" aria-hidden="true" /></summary>
              <p>{description}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="home-section lab-section" id="style-lab" aria-labelledby="lab-heading">
        <div className="section-copy">
          <p className="section-label">Style Lab</p>
          <h2 id="lab-heading">Find your<br />next look</h2>
          <p>A hairstyle preview is coming.</p>
          <Link className="section-button" href="/style-lab">Explore Style Lab</Link>
        </div>
        <div className="lab-visual" aria-hidden="true">
          <div className="lab-orbit">
            {Array.from({ length: 22 }, (_, index) => (
              <span
                key={index}
                style={{
                  "--angle": `${-43 + index * 4}deg`,
                  "--tilt": `${25 + index * 2}deg`,
                  "--shift": `${index - 11}px`,
                } as CSSProperties}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="home-section gallery-section" id="gallery" aria-labelledby="gallery-heading">
        <p className="section-label">Gallery</p>
        <h2 id="gallery-heading">Real work</h2>
        <div className="salon-gallery">
          {photos.map(({ file, alt, width, height }) => (
            <figure key={file} className="gallery-frame">
              <Image src={`/salon/${file}.webp`} alt={alt} width={width} height={height} sizes="(max-width: 640px) 44vw, 320px" />
            </figure>
          ))}
        </div>
      </section>

      <section className="home-section visit-section" id="contact" aria-labelledby="visit-heading">
        <div className="section-copy">
          <p className="section-label">Visit &amp; Book</p>
          <h2 id="visit-heading">See you in the chair</h2>
          <address>
            <p>Street 102, I-8/4<br />Islamabad, Pakistan</p>
            <p>Mon–Sat 9 am–10 pm<br />Sun 10 am–8 pm</p>
            <p><a href="tel:+92512719405">+92 51 271 9405</a></p>
          </address>
          <div className="visit-actions">
            <Link className="section-button section-button-primary" href="/booking">Book Appointment</Link>
            <a className="section-button" href={directions}>Get Directions</a>
          </div>
        </div>
        <figure className="visit-photo">
          <Image src="/salon/interior1.webp" alt="Styling stations and chairs inside Global Hair Saloon" width={414} height={289} sizes="(max-width: 700px) 88vw, 380px" />
        </figure>
      </section>
    </div>
  );
}
