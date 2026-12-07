import { BookingForm } from "./booking-form";
import { dateFormat } from "../lib/booking-options";
import { getStylists, listServices } from "../lib/booking-store";

function bookingDateRange(now = Date.now()) {
  return {
    today: dateFormat.format(now),
    lastDate: dateFormat.format(now + 60 * 86_400_000),
  };
}

export function BookingScreen({
  service,
  hairstyleReference = "",
  embedded = false,
}: {
  service?: string | string[];
  embedded?: boolean;
  hairstyleReference?: string;
}) {
  const services = listServices(true);
  const active = services.filter((item) => item.active);
  const initialService = active.find((item) => item.id === service)?.id ?? active[0]?.id ?? "";
  const { today, lastDate } = bookingDateRange();
  const whatsapp = process.env.BOOKING_WHATSAPP_NUMBER;

  return (
    <BookingForm
      key={initialService + hairstyleReference}
      hairstyleReference={hairstyleReference}
      initialService={initialService}
      services={services}
      embedded={embedded}
      stylists={getStylists().map(({ id, name }) => ({ id, name }))}
      whatsapp={
        whatsapp && /^\d{7,15}$/.test(whatsapp)
          ? `https://wa.me/${whatsapp}`
          : undefined
      }
      today={today}
      lastDate={lastDate}
      localOnly={!process.env.VERCEL}
    />
  );
}
