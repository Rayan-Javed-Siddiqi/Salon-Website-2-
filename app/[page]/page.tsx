import Link from "next/link";
import { notFound } from "next/navigation";

const pages: Record<string, { title: string; message: string }> = {
  services: {
    title: "Services",
    message: "The full service menu is coming soon.",
  },
  gallery: { title: "Gallery", message: "The salon gallery is coming soon." },
  contact: {
    title: "Contact",
    message: "Street 102, I-8/4, Islamabad, Pakistan",
  },
  booking: {
    title: "Book Appointment",
    message: "Check availability on the existing salon booking page.",
  },
  "style-lab": {
    title: "Style Lab",
    message: "The interactive hairstyle simulator is coming soon.",
  },
};

type RouteProps = { params: Promise<{ page: string }> };

export function generateStaticParams() {
  return Object.keys(pages).map((page) => ({ page }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: RouteProps) {
  const { page } = await params;
  return {
    title: Object.hasOwn(pages, page) ? pages[page].title : "Page unavailable",
  };
}

export default async function TemporaryPage({ params }: RouteProps) {
  const { page } = await params;
  if (!Object.hasOwn(pages, page)) notFound();
  const { title, message } = pages[page];
  return (
    <main className="temporary">
      <Link className="section-button" href="/">Back to Global Hair Saloon</Link>
      <h1>{title}</h1>
      <p>{message}</p>
      {page === "contact" && (
        <address className="mt-5 space-y-2 not-italic">
          <p>
            <a href="tel:+92512719405">+92 51 271 9405</a>
          </p>
          <p>Monday–Saturday, 9 am–10 pm</p>
          <p>Sunday, 10 am–8 pm</p>
        </address>
      )}
      {page === "booking" && (
        <p className="mt-5">
          <a className="section-button" href="https://salon-website-tawny.vercel.app/#booking">
            Open salon booking
          </a>
        </p>
      )}
    </main>
  );
}
