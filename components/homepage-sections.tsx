import Image from "next/image";
import Link from "next/link";
import { BookingScreen } from "./booking-screen";
import { GalleryStrip } from "./gallery-strip";

const services = [
  {
    id: "haircut",
    name: "Haircuts",
    description:
      "A tidy-up, a fresh fade, or a change of shape. Talk through the look with your stylist before the cut.",
  },
  {
    id: "beard",
    name: "Beard grooming",
    description:
      "Beard trims and shaping, from a light clean-up to a more defined outline.",
  },
  {
    id: "styling",
    name: "Styling",
    description:
      "A finish that suits your haircut and how you like to wear it.",
  },
];

const reviews = [
  {
    name: "Qasim Masood",
    excerpt:
      "The staff is very good specially their behaviour and safder bhai is very competent a do their work with dedication",
  },
  {
    name: "H M SALEEM ASLAM",
    excerpt:
      "Masha Allah very nice, it is a very best salon, Sawdar Bhai's, he does cutting in a good manner",
  },
  {
    name: "Sajjad Ullah",
    excerpt:
      "I had an amazing experience with global's staff and there service as well higenic and friendly environment",
  },
];

const directions = "https://maps.app.goo.gl/VbVcrJQ132Wo4tNg8?g_st=ic";

export function HomepageSections({
  bookingService,
  hairstyleReference,
}: {
  bookingService?: string | string[];
  hairstyleReference?: string;
}) {
  return (
    <div className="home-sections">
      <section
        className="home-band intro-band"
        id="intro"
        aria-labelledby="intro-heading"
      >
        <div className="home-section section-copy">
          <p className="section-label">Our approach</p>
          <h2 id="intro-heading">The art of hair</h2>
          <p>
            It starts with how you want to look and how you wear your hair every
            day. We shape the cut, texture, and finish around that.
          </p>
        </div>
      </section>

      <section
        className="home-band services-band"
        id="services"
        aria-labelledby="services-heading"
      >
        <div className="home-section">
          <div className="section-copy">
            <p className="section-label">Services</p>
            <h2 id="services-heading">The craft</h2>
            <div className="service-list">
              {services.map(({ id, name, description }) => (
                <div className="service-entry" key={id}>
                  <details name="salon-service">
                    <summary>
                      {name}
                      <span className="service-toggle" aria-hidden="true" />
                    </summary>
                    <p>{description}</p>
                  </details>
                  <Link
                    className="section-button service-book"
                    aria-label={`Book now: ${name}`}
                    href={{
                      pathname: "/",
                      query: { service: id },
                      hash: "booking",
                    }}
                  >
                    Book Now
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section
        className="home-band lab-band"
        id="style-lab"
        aria-labelledby="lab-heading"
      >
        <div className="home-section">
          <div className="section-copy">
            <h2 id="lab-heading">Style Lab</h2>
            <p>Preview different hairstyles before you choose your next cut.</p>
            <Link className="section-button" href="/style-lab">
              Explore Style Lab
            </Link>
          </div>
        </div>
      </section>

      <section
        className="home-band gallery-band"
        id="gallery"
        aria-labelledby="gallery-heading"
      >
        <div className="home-section section-copy">
          <p className="section-label">Gallery</p>
          <h2 id="gallery-heading">Real work</h2>
        </div>
        <GalleryStrip />
      </section>

      <section
        className="home-band trust-band"
        id="reviews"
        aria-labelledby="trust-heading"
      >
        <div className="home-section section-copy">
          <h2 id="trust-heading">Reviews</h2>
          <ul className="salon-reviews" aria-label="Selected Google reviews">
            {reviews.map(({ name, excerpt }) => (
              <li key={name}>
                <figure>
                  <span
                    className="review-rating"
                    role="img"
                    aria-label="5 out of 5 stars"
                  >
                    ★★★★★
                  </span>
                  <blockquote>{excerpt}…</blockquote>
                  <figcaption>{name}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
          <a className="section-button" href={directions}>
            Read customer reviews
          </a>
        </div>
      </section>

      <section
        className="booking-page"
        id="booking"
        aria-labelledby="booking-heading"
        tabIndex={-1}
      >
        <BookingScreen
          service={bookingService}
          hairstyleReference={hairstyleReference}
          embedded
        />
      </section>

      <section
        className="home-band visit-band"
        id="contact"
        aria-labelledby="visit-heading"
      >
        <div className="home-section split-section">
          <div className="section-copy">
            <p className="section-label">Contact &amp; Location</p>
            <h2 id="visit-heading">See you in the chair</h2>
            <address>
              <p>
                Street 102, I-8/4
                <br />
                Islamabad, Pakistan
              </p>
              <p>
                Mon–Sat 9 am–10 pm
                <br />
                Sun 10 am–8 pm
              </p>
              <p>
                <a href="tel:+92512719405">+92 51 271 9405</a>
              </p>
            </address>
            <div className="visit-actions">
              <a className="section-button" href={directions}>
                Get Directions
              </a>
            </div>
          </div>
          <figure className="visit-photo">
            <Image
              src="/salon/interior1.webp"
              alt="Styling stations and chairs inside Global Hair Saloon"
              width={414}
              height={289}
              sizes="(max-width: 700px) 88vw, 414px"
            />
          </figure>
        </div>
      </section>
    </div>
  );
}
