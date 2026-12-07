# Global Hair Saloon

## Stage 1

Build the approved galaxy hero and Next.js foundation. Review visual references for the remaining homepage chapters before designing them. Verify contact details, hours and location against the original salon site. Download and audit the original photos before publishing a gallery. Temporary destinations identify future work.

## Subsequent stages

Style Lab provides preset face and hairstyle selection with a reference carried into booking. A future photo-upload mode can resolve previews through a separate image-processing provider. Live customer booking still needs verified stylist availability and production storage. Plan Supabase for data and secure admin access. Add admin workflows for pricing, services, schedules and settings.


## Original site audit

Source checked on 7 December 2026: https://salon-website-tawny.vercel.app/
The site lists Street 102, I-8/4, Islamabad, Pakistan, phone +92 51 271 9405, Monday–Saturday 9 am–10 pm and Sunday 10 am–8 pm. Contact details reflect the published information.

All 13 referenced photographs decoded successfully, with no pixel-identical duplicates. The source photographs are 358–414 px wide, so use modest frames. The audit records source paths and dimensions.

## Local appointment booking

Run with Node.js 24 and use the Book Appointment link or /booking. SQLite persists appointments in .data/booking.sqlite by default. Set BOOKING_DB_PATH to use a different local file. The local preview uses one sample chair and the original salon's listed business hours. It does not reserve a real appointment at the original salon.

Set BOOKING_STYLISTS_JSON to an array of stylist records with id, name, and shifts. The shifts object uses weekday keys 0 through 6 and pairs of HH:mm opening and closing times. Omitted weekdays are unavailable. Use BOOKING_WHATSAPP_NUMBER only with a confirmed, digits-only WhatsApp number in international format.

Booking supports live slots in Islamabad time, optional hairstyle notes, pay at salon, a confirmation code, and code-based rescheduling or cancellation. The slot check and reservation run in one database transaction. The appointment code is stored as a hash. Customer contact information is held in the local appointment database.

Production booking remains disabled on Vercel until a persistent booking database and actual staffing, service durations and hours are configured. SMS, email reminders and the staff admin dashboard remain future integrations.
