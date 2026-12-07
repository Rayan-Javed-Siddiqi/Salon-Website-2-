import { BookingForm } from "../../components/booking-form";
import { dateFormat } from "../../lib/booking-options";
import { getStylists } from "../../lib/booking-store";

export const metadata = { title: "Book Appointment" };
export const dynamic = "force-dynamic";

function bookingDateRange(now = Date.now()) {
  return {
    today: dateFormat.format(now),
    lastDate: dateFormat.format(now + 60 * 86_400_000),
  };
}

export default function BookingPage() {
  const { today, lastDate } = bookingDateRange();
  const whatsapp = process.env.BOOKING_WHATSAPP_NUMBER;
  return (
    <main className="booking-page">
      <BookingForm
        stylists={getStylists().map(({ id, name }) => ({ id, name }))}
        whatsapp={
          whatsapp && /^\d{7,15}$/.test(whatsapp)
            ? `https://wa.me/${whatsapp}`
            : undefined
        }
        today={today}
        lastDate={lastDate}
        localPreview={!process.env.BOOKING_STYLISTS_JSON && !process.env.VERCEL}
      />
    </main>
  );
}
