import postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";
import {
  BookingError,
  formatTime,
  getStylists,
  minuteValue,
  startsAt,
  type Selection,
} from "./booking-store";
import { dateFormat, services, type Receipt } from "./booking-options";

let client: ReturnType<typeof postgres> | undefined;
let ready: Promise<void> | undefined;

async function database() {
  if (!process.env.POSTGRES_URL)
    throw new BookingError("Please call the salon to book.", 503);
  client ??= postgres(process.env.POSTGRES_URL, {
    max: 1,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 8,
    ssl: "require",
  });
  const sql = client;
  ready ??= sql
    .begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(86123401)`;
      await tx`CREATE SCHEMA IF NOT EXISTS salon_private`;
      await tx`REVOKE ALL ON SCHEMA salon_private FROM PUBLIC, anon, authenticated`;
      await tx`CREATE TABLE IF NOT EXISTS salon_private.appointments (
      reference text PRIMARY KEY, service text NOT NULL, stylist text NOT NULL, day text NOT NULL,
      first_min int NOT NULL, last_min int NOT NULL, customer text NOT NULL, phone text NOT NULL,
      hairstyle text NOT NULL, status text NOT NULL DEFAULT 'confirmed',
      CHECK (last_min > first_min), CHECK (status IN ('confirmed','cancelled'))
    )`;
      await tx`CREATE INDEX IF NOT EXISTS salon_slots ON salon_private.appointments (stylist,day) WHERE status='confirmed'`;
    })
    .then(() => undefined)
    .catch((error) => {
      ready = undefined;
      throw error;
    });
  await ready;
  return sql;
}

type Tx = postgres.TransactionSql;
type Row = {
  reference: string;
  service: string;
  stylist: string;
  day: string;
  first_min: number;
  last_min: number;
  status: "confirmed" | "cancelled";
};
async function find(tx: Tx, token: string) {
  if (!/^[a-f0-9]{48}$/.test(token))
    throw new BookingError("Booking code not found.", 404);
  const digest = createHash("sha256").update(token).digest("hex");
  const [row] = await tx<
    Row[]
  >`SELECT reference,service,stylist,day,first_min,last_min,status FROM salon_private.appointments WHERE reference=${digest} FOR UPDATE`;
  if (!row) throw new BookingError("Booking code not found.", 404);
  return row;
}
function receipt(row: Row): Receipt {
  return {
    service: row.service,
    stylist: row.stylist,
    date: row.day,
    time: formatTime(row.first_min),
    status: row.status,
  };
}
async function slots(tx: Tx, pick: Omit<Selection, "time">, existing?: Row) {
  const date = new Date(pick.date + "T00:00:00Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== pick.date ||
    pick.date < dateFormat.format(Date.now()) ||
    pick.date > dateFormat.format(Date.now() + 60 * 86400000)
  )
    throw new BookingError("Choose a date within the next 60 days.");
  const service = services.find((s) => s.id === pick.service);
  if (!service) throw new BookingError("Choose a service.");
  if (!process.env.BOOKING_STYLISTS_JSON)
    throw new BookingError(
      "Please call the salon for appointment times while staff schedules are being confirmed.",
      503,
    );
  const stylist = getStylists().find((s) => s.id === pick.stylist);
  if (!stylist) throw new BookingError("Choose a stylist.");
  const shift = stylist.shifts[date.getUTCDay()];
  const duration = existing
    ? existing.last_min - existing.first_min
    : service.minutes;
  const times: string[] = [];
  if (shift) {
    const busy = await tx<
      Row[]
    >`SELECT first_min,last_min FROM salon_private.appointments WHERE stylist=${stylist.id} AND day=${pick.date} AND status='confirmed' AND reference<>${existing?.reference ?? ""}`;
    for (
      let start = minuteValue(shift[0]);
      start + duration <= minuteValue(shift[1]);
      start += 15
    ) {
      if (
        startsAt(pick.date, start) >= Date.now() + 1800000 &&
        !busy.some((r) => start < r.last_min && start + duration > r.first_min)
      )
        times.push(formatTime(start));
    }
  }
  return { times, duration };
}
export async function hostedBooking(
  action: string,
  pick: Selection,
  token: string,
  customer: { name: string; phone: string; hairstyle: string },
) {
  const sql = await database();
  return sql.begin(async (tx) => {
    const existing =
      action === "create" || (action === "availability" && !token)
        ? undefined
        : await find(tx, token);
    if (existing) {
      if (action === "lookup") return { booking: receipt(existing) };
      if (
        existing.status !== "confirmed" ||
        startsAt(existing.day, existing.first_min) <= Date.now()
      )
        throw new BookingError(
          "Only upcoming confirmed appointments can be changed.",
          409,
        );
      if (action === "cancel") {
        await tx`UPDATE salon_private.appointments SET status='cancelled' WHERE reference=${existing.reference}`;
        return { booking: receipt({ ...existing, status: "cancelled" }) };
      }
      pick = { ...pick, service: existing.service, stylist: existing.stylist };
    }
    if (action === "availability")
      return { slots: (await slots(tx, pick, existing)).times };
    if (action !== "create" && action !== "reschedule")
      throw new BookingError("Unknown booking action.");
    if (
      action === "create" &&
      (customer.name.length < 2 ||
        customer.name.length > 100 ||
        !/^[+0-9 ()-]+$/.test(customer.phone) ||
        !/^\d{7,15}$/.test(customer.phone.replace(/\D/g, "")) ||
        customer.hairstyle.length > 250)
    )
      throw new BookingError("Enter a name and valid phone number.");
    await tx`SELECT pg_advisory_xact_lock(hashtext(${pick.stylist}),hashtext(${pick.date}))`;
    const { times, duration } = await slots(tx, pick, existing);
    if (!times.includes(pick.time))
      throw new BookingError(
        "That time is unavailable. Choose another slot.",
        409,
      );
    const start = minuteValue(pick.time),
      end = start + duration;
    if (existing) {
      await tx`UPDATE salon_private.appointments SET day=${pick.date},first_min=${start},last_min=${end} WHERE reference=${existing.reference}`;
      return {
        booking: receipt({
          ...existing,
          day: pick.date,
          first_min: start,
          last_min: end,
        }),
      };
    }
    const code = randomBytes(24).toString("hex"),
      reference = createHash("sha256").update(code).digest("hex");
    await tx`INSERT INTO salon_private.appointments(reference,service,stylist,day,first_min,last_min,customer,phone,hairstyle)
      VALUES(${reference},${pick.service},${pick.stylist},${pick.date},${start},${end},${customer.name},${customer.phone},${customer.hairstyle})`;
    return {
      token: code,
      booking: receipt({
        reference,
        service: pick.service,
        stylist: pick.stylist,
        day: pick.date,
        first_min: start,
        last_min: end,
        status: "confirmed",
      }),
    };
  });
}
