import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  dateFormat,
  defaultServiceDescriptions,
  sampleStylist,
  services,
  type Receipt,
  type SalonService,
  type Stylist,
} from "./booking-options";

export type Appointment = {
  id: number;
  service: string;
  stylist: string;
  date: string;
  start: number;
  end: number;
  status: "confirmed" | "cancelled";
  outcome?: "completed" | "no-show" | null;
  service_name?: string | null;
  price_pkr?: number | null;
};

export type Selection = {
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

export function bookingDb() {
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
      CREATE TABLE IF NOT EXISTS booking_services (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
        minutes INTEGER NOT NULL CHECK (minutes >= 15 AND minutes <= 240),
        price_pkr INTEGER CHECK (price_pkr >= 0),
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
      );
      CREATE TABLE IF NOT EXISTS booking_hours (
        stylist TEXT NOT NULL, weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
        opens TEXT, closes TEXT, PRIMARY KEY (stylist, weekday)
      );
      CREATE TABLE IF NOT EXISTS booking_blocks (
        id INTEGER PRIMARY KEY, stylist TEXT NOT NULL, date TEXT NOT NULL,
        start INTEGER NOT NULL, end INTEGER NOT NULL CHECK (end > start), reason TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS booking_blocks_by_date ON booking_blocks (stylist, date);
      CREATE INDEX IF NOT EXISTS appointments_by_slot
        ON appointments (stylist, date, start, end) WHERE status = 'confirmed';
    `);
    connection.exec("BEGIN IMMEDIATE");
    try {
      const columns = connection.prepare("PRAGMA table_info(appointments)").all();
      if (!columns.some((column) => column.name === "outcome")) {
        connection.exec("ALTER TABLE appointments ADD COLUMN outcome TEXT");
      }
      if (!columns.some((column) => column.name === "service_name")) {
        connection.exec("ALTER TABLE appointments ADD COLUMN service_name TEXT");
      }
      if (!columns.some((column) => column.name === "price_pkr")) {
        connection.exec("ALTER TABLE appointments ADD COLUMN price_pkr INTEGER");
      }
      const seed = connection.prepare(`
        INSERT OR IGNORE INTO booking_services (id, name, description, minutes)
        VALUES (?, ?, ?, ?)
      `);
      for (const item of services) {
        seed.run(item.id, item.name, defaultServiceDescriptions[item.id], item.minutes);
      }
      connection.exec("COMMIT");
    } catch (error) {
      connection.exec("ROLLBACK");
      connection.close();
      throw error;
    }
    database = connection;
  }
  return database;
}

export function listServices(includeArchived = false): SalonService[] {
  if (process.env.VERCEL) {
    return services.map((item) => ({
      ...item, description: defaultServiceDescriptions[item.id], pricePkr: null, active: 1,
    }));
  }
  const rows = bookingDb().prepare(`
    SELECT id, name, description, minutes, price_pkr AS pricePkr, active
    FROM booking_services
    WHERE active = 1 OR ? = 1 ORDER BY rowid
  `).all(Number(includeArchived)) as SalonService[];
  // SQLite returns null-prototype rows. React client props need plain objects.
  return rows.map((row) => ({ ...row }));
}

export function effectiveHours(connection: DatabaseSync, stylist: Stylist, day: number) {
  const override = connection.prepare(`
    SELECT opens, closes FROM booking_hours WHERE stylist = ? AND weekday = ?
  `).get(stylist.id, day) as { opens: string | null; closes: string | null } | undefined;
  if (!override) return stylist.shifts[day];
  return override.opens && override.closes ? [override.opens, override.closes] as const : undefined;
}

export function getStylists(): readonly Stylist[] {
  const config = process.env.BOOKING_STYLISTS_JSON;
  return config ? (JSON.parse(config) as Stylist[]) : [sampleStylist];
}

export function bookingTransaction<T>(operation: (connection: DatabaseSync) => T) {
  const connection = bookingDb();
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

export function minuteValue(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function startsAt(date: string, minutes: number) {
  return Date.parse(`${date}T${formatTime(minutes)}:00+05:00`);
}

function schedule(selection: Omit<Selection, "time">, connection: DatabaseSync, existingMinutes?: number) {
  const service = connection.prepare(`
    SELECT id, name, minutes, price_pkr AS pricePkr, active FROM booking_services WHERE id = ?
  `).get(selection.service) as Pick<SalonService, "id" | "name" | "minutes" | "pricePkr" | "active"> | undefined;
  const stylist = getStylists().find((item) => item.id === selection.stylist);
  if (!service || !stylist || (!service.active && existingMinutes === undefined))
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
  const shift = effectiveHours(connection, stylist, day.getUTCDay());
  return { service, shift, minutes: existingMinutes ?? service.minutes };
}

function available(
  selection: Omit<Selection, "time">,
  connection: DatabaseSync,
  existing?: Appointment,
  leadMinutes = 30,
) {
  const { minutes, shift } = schedule(selection, connection, existing && existing.end - existing.start);
  if (!shift) return [];
  const reservations = connection
    .prepare(
      `
    SELECT start, end FROM appointments
    WHERE stylist = ? AND date = ? AND status = 'confirmed' AND id <> ?
    UNION ALL SELECT start, end FROM booking_blocks WHERE stylist = ? AND date = ?
  `,
    )
    .all(selection.stylist, selection.date, existing?.id ?? 0, selection.stylist, selection.date) as {
    start: number;
    end: number;
  }[];
  const slots: string[] = [];
  const earliest = Date.now() + leadMinutes * 60_000;
  for (
    let start = minuteValue(shift[0]);
    start + minutes <= minuteValue(shift[1]);
    start += 15
  ) {
    if (
      startsAt(selection.date, start) >= earliest &&
      !reservations.some(
        ({ start: from, end }) => start < end && start + minutes > from,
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
  const connection = bookingDb();
  if (!token) return available(selection, connection);
  const row = findBooking(token, connection);
  ensureUpcoming(row);
  return available(
    { date: selection.date, service: row.service, stylist: row.stylist },
    connection,
    row,
  );
}

export function enforceSlot(
  selection: Selection,
  connection: DatabaseSync,
  existing?: Appointment,
  leadMinutes = 30,
) {
  if (!available(selection, connection, existing, leadMinutes).includes(selection.time)) {
    throw new BookingError(
      "That time is unavailable. Choose another slot.",
      409,
    );
  }
  const { service, minutes } = schedule(selection, connection, existing && existing.end - existing.start);
  const start = minuteValue(selection.time);
  return { start, end: start + minutes, service };
}

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function findBooking(token: string, connection: DatabaseSync) {
  if (!/^[a-f0-9]{48}$/.test(token))
    throw new BookingError("Booking code not found.", 404);
  const row = connection
    .prepare(
      "SELECT id, service, stylist, date, start, end, status, outcome, service_name, price_pkr FROM appointments WHERE token_hash = ?",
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
    status: row.outcome ?? row.status,
    serviceName: row.service_name ?? undefined,
    pricePkr: row.price_pkr,
  };
}

function ensureUpcoming(row: Appointment) {
  if (
    row.status !== "confirmed" || row.outcome ||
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
  return bookingTransaction((connection) => {
    const { start, end, service } = enforceSlot(selection, connection);
    const token = randomBytes(24).toString("hex");
    const result = connection
      .prepare(
        `
      INSERT INTO appointments (token_hash, service, stylist, date, start, end, name, phone, hairstyle, service_name, price_pkr)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        service.name,
        service.pricePkr,
      );
    const details = receipt({
      ...selection,
      id: Number(result.lastInsertRowid),
      start,
      end,
      status: "confirmed",
      service_name: service.name,
      price_pkr: service.pricePkr,
    });
    return { token, booking: details };
  });
}

export function manageBooking(
  token: string,
  action: string,
  selection: Pick<Selection, "date" | "time">,
) {
  if (action === "lookup") return receipt(findBooking(token, bookingDb()));
  return bookingTransaction((connection) => {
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
      row,
    );
    connection
      .prepare(
        "UPDATE appointments SET date = ?, start = ?, end = ? WHERE id = ?",
      )
      .run(selection.date, start, end, row.id);
    return receipt({ ...row, date: selection.date, start, end });
  });
}
