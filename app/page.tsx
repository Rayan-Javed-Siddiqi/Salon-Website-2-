import { Hero } from "../components/hero";
import { bookingLook } from "../lib/style-lab";
import { HomepageSections } from "../components/homepage-sections";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    service?: string | string[];
    model?: string | string[];
    look?: string | string[];
  }>;
}) {
  const { service, model, look } = await searchParams;
  return (
    <main>
      <Hero />
      <HomepageSections
        bookingService={service}
        hairstyleReference={bookingLook(model, look)}
      />
    </main>
  );
}
