import { Hero } from "../components/hero";
import { HomepageSections } from "../components/homepage-sections";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  const { service } = await searchParams;
  return (
    <main>
      <Hero />
      <HomepageSections bookingService={service} />
    </main>
  );
}
