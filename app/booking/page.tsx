import { BookingScreen } from "../../components/booking-screen";

export const metadata = { title: "Book Appointment" };
export const dynamic = "force-dynamic";

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  const { service } = await searchParams;
  return (
    <main className="booking-page">
      <BookingScreen service={service} />
    </main>
  );
}
