import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  dateFormat,
  sampleStylist,
  services,
  type Receipt,
  type Stylist,
} from "./booking-options";

type Appointment = {
  id: number;
  service: string;
  stylist: string;
  date: string;
  start: number;
  end: number;
  status: Receipt["status"];
};

type Selection = {
  service: string;
  stylist: string;
  date: string;
  time: string;
};

export class BookingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

let database: DatabaseSync | undefined;

function db() {
  if (process.env.VERCEL) {
    throw new BookingError(
      "Online booking is unavailable. Please call the salon.",
      503,
    );
  }
  if (!database) {
    const configuredPath = process.env.BOOKING_DB_PATH;
    const path = configuredPath
      ? resolve(/*turbopackIgnore: true*/ configuredPath)
      : resolve(".data/booking.sqlite");
    mkdirSync(dirname(path), { recursive: true });
    const connection = new DatabaseSync(path);
    connection.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS appointments (
        id INTEGER PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        service TEXT NOT NULL,
        stylist TEXT NOT NULL,
        date TEXT NOT NULL,
        start INTEGER NOT NULL,
        end INTEGER NOT NULL CHECK (end > start),
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        hairstyle TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled'))
      );
      CREATE INDEX IF NOT EXISTS appointments_by_slot
        ON appointments (stylist, date, start, end) WHERE status = 'confirmed';
    `);
    database = connection;
  }
  return database;
}

export function getStylists(): readonly Stylist[] {
  const config = process.env.BOOKING_STYLISTS_JSON;
  return config ? (JSON.parse(config) as Stylist[]) : [sampleStylist];
}

function transaction<T>(operation: (connection: DatabaseSync) => T) {
  const connection = db();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result = operation(connection);
    connection.exec("COMMIT");
    return result;
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}

function minuteValue(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function startsAt(date: string, minutes: number) {
  return Date.parse(`${date}T${formatTime(minutes)}:00+05:00`);
}

function schedule(selection: Omit<Selection, "time">) {
  const service = services.find((item) => item.id === selection.service);
  const stylist = getStylists().find((item) => item.id === selection.stylist);
  if (!service || !stylist)
    throw new BookingError("Choose a service and stylist.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selection.date))
    throw new BookingError("Choose a valid appointment date.");
  const day = new Date(`${selection.date}T00:00:00Z`);
  if (
    !Number.isFinite(day.getTime()) ||
    day.toISOString().slice(0, 10) !== selection.date
  ) {
    throw new BookingError("Choose a valid appointment date.");
  }
  const now = Date.now();
  if (
    selection.date < dateFormat.format(now) ||
    selection.date > dateFormat.format(now + 60 * 86_400_000)
  ) {
    throw new BookingError("Choose a date within the next 60 days.");
  }
  const shift = stylist.shifts[day.getUTCDay()];
  return { service, stylist, shift };
}

function available(
  selection: Omit<Selection, "time">,
  connection: DatabaseSync,
  ignoreId = 0,
) {
  const { service, shift } = schedule(selection);
  if (!shift) return [];
  const reservations = connection
    .prepare(
      `
    SELECT start, end FROM appointments
    WHERE stylist = ? AND date = ? AND status = 'confirmed' AND id <> ?
  `,
    )
    .all(selection.stylist, selection.date, ignoreId) as {
    start: number;
    end: number;
  }[];
  const slots: string[] = [];
  const earliest = Date.now() + 30 * 60_000;
  for (
    let start = minuteValue(shift[0]);
    start + service.minutes <= minuteValue(shift[1]);
    start += 15
  ) {
    if (
      startsAt(selection.date, start) >= earliest &&
      !reservations.some(
        ({ start: from, end }) => start < end && start + service.minutes > from,
      )
    ) {
      slots.push(formatTime(start));
    }
  }
  return slots;
}

export function listAvailability(
  selection: Omit<Selection, "time">,
  token?: string,
) {
  const connection = db();
  if (!token) return available(selection, connection);
  const row = findBooking(token, connection);
  ensureUpcoming(row);
  return available(
    { date: selection.date, service: row.service, stylist: row.stylist },
    connection,
    row.id,
  );
}

function enforceSlot(
  selection: Selection,
  connection: DatabaseSync,
  ignoreId = 0,
) {
  if (!available(selection, connection, ignoreId).includes(selection.time)) {
    throw new BookingError(
      "That time is unavailable. Choose another slot.",
      409,
    );
  }
  const { service } = schedule(selection);
  const start = minuteValue(selection.time);
  return { start, end: start + service.minutes };
}

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function findBooking(token: string, connection: DatabaseSync) {
  if (!/^[a-f0-9]{48}$/.test(token))
    throw new BookingError("Booking code not found.", 404);
  const row = connection
    .prepare(
      "SELECT id, service, stylist, date, start, end, status FROM appointments WHERE token_hash = ?",
    )
    .get(hash(token)) as Appointment | undefined;
  if (!row) throw new BookingError("Booking code not found.", 404);
  return row;
}

function receipt(row: Appointment): Receipt {
  return {
    service: row.service,
    stylist: row.stylist,
    date: row.date,
    time: formatTime(row.start),
    status: row.status,
  };
}

function ensureUpcoming(row: Appointment) {
  if (
    row.status !== "confirmed" ||
    startsAt(row.date, row.start) <= Date.now()
  ) {
    throw new BookingError(
      "Only upcoming confirmed appointments can be changed.",
      409,
    );
  }
}

export function createBooking(
  selection: Selection,
  customer: { name: string; phone: string; hairstyle: string },
) {
  const digits = customer.phone.replace(/\D/g, "");
  if (
    customer.name.length < 2 ||
    customer.name.length > 100 ||
    !/^[+\d ()-]+$/.test(customer.phone) ||
    digits.length < 7 ||
    digits.length > 15 ||
    customer.hairstyle.length > 250
  ) {
    throw new BookingError(
      "Enter your name, a valid phone number, and a short hairstyle note if needed.",
    );
  }
  return transaction((connection) => {
    const { start, end } = enforceSlot(selection, connection);
    const token = randomBytes(24).toString("hex");
    const result = connection
      .prepare(
        `
      INSERT INTO appointments (token_hash, service, stylist, date, start, end, name, phone, hairstyle)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        hash(token),
        selection.service,
        selection.stylist,
        selection.date,
        start,
        end,
        customer.name,
        customer.phone,
        customer.hairstyle,
      );
    const details = receipt({
      ...selection,
      id: Number(result.lastInsertRowid),
      start,
      end,
      status: "confirmed",
    });
    return { token, booking: details };
  });
}

export function manageBooking(
  token: string,
  action: string,
  selection: Pick<Selection, "date" | "time">,
) {
  if (action === "lookup") return receipt(findBooking(token, db()));
  return transaction((connection) => {
    const row = findBooking(token, connection);
    ensureUpcoming(row);
    if (action === "cancel") {
      connection
        .prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?")
        .run(row.id);
      return receipt({ ...row, status: "cancelled" });
    }
    if (action !== "reschedule")
      throw new BookingError("Unknown booking action.");
    const { start, end } = enforceSlot(
      { ...selection, service: row.service, stylist: row.stylist },
      connection,
      row.id,
    );
    connection
      .prepare(
        "UPDATE appointments SET date = ?, start = ?, end = ? WHERE id = ?",
      )
      .run(selection.date, start, end, row.id);
    return receipt({ ...row, date: selection.date, start, end });
  });
}
