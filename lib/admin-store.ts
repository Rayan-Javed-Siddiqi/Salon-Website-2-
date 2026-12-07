import { randomUUID } from "node:crypto";
import {
  BookingError,
  bookingDb,
  bookingTransaction,
  effectiveHours,
  enforceSlot,
  formatTime,
  getStylists,
  minuteValue,
  startsAt,
  type Appointment,
} from "./booking-store";

type StaffAppointment = Appointment & {
  name: string;
  phone: string;
  hairstyle: string;
  serviceLabel: string;
};

export function adminDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BookingError("Choose a valid date.");
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BookingError("Choose a valid date.");
  }
  return value;
}

function stylistById(stylistId: string) {
  const stylist = getStylists().find(({ id }) => id === stylistId);
  if (!stylist) throw new BookingError("Choose a stylist.");
  return stylist;
}

function timeRange(opens: string, closes: string) {
  const pattern = /^(0\d|1\d|2[0-3]):[0-5]\d$/;
  if (!pattern.test(opens) || !pattern.test(closes) || opens >= closes) {
    throw new BookingError("Enter an opening time before the closing time.");
  }
  return [minuteValue(opens), minuteValue(closes)] as const;
}

function positiveId(id: string) {
  const value = Number(id);
  if (!Number.isSafeInteger(value) || value < 1) throw new BookingError("Invalid record.");
  return value;
}

export function listAppointments(date: string, status: string) {
  const filter = ["confirmed", "cancelled", "completed", "no-show"].includes(status) ? status : "";
  return bookingDb().prepare(`
    SELECT a.id, a.service, a.stylist, a.date, a.start, a.end, a.status, a.outcome,
           a.name, a.phone, a.hairstyle, a.price_pkr,
           COALESCE(a.service_name, s.name, a.service) AS serviceLabel
    FROM appointments a LEFT JOIN booking_services s ON a.service = s.id
    WHERE a.date = ? AND (? = '' OR COALESCE(a.outcome, a.status) = ?)
    ORDER BY a.start, a.id
  `).all(adminDate(date), filter, filter) as StaffAppointment[];
}

export function changeAppointment(data: {
  id: string; status: string; stylist: string; date: string; time: string;
}) {
  const id = positiveId(data.id);
  const nextStatus = data.status;
  if (!["confirmed", "cancelled", "completed", "no-show"].includes(nextStatus)) {
    throw new BookingError("Choose a valid appointment status.");
  }

  bookingTransaction((connection) => {
    const current = connection.prepare(
      "SELECT id, service, stylist, date, start, end, status, outcome FROM appointments WHERE id = ?",
    ).get(id) as Appointment | undefined;
    if (!current) throw new BookingError("Appointment not found.", 404);
    const currentStatus = current.outcome || current.status;
    if (nextStatus === "completed" || nextStatus === "no-show") {
      if (current.status !== "confirmed" || startsAt(current.date, current.start) > Date.now()) {
        throw new BookingError("Only a confirmed appointment that has started can be marked completed or no-show.", 409);
      }
      connection.prepare("UPDATE appointments SET outcome = ? WHERE id = ?").run(nextStatus, id);
      return;
    }
    if (nextStatus === "cancelled") {
      if (current.outcome) throw new BookingError("Completed or no-show appointments cannot be cancelled.", 409);
      connection.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(id);
      return;
    }
    if (
      currentStatus === "confirmed" && current.stylist === data.stylist &&
      current.date === data.date && formatTime(current.start) === data.time
    ) return;
    if (current.outcome) throw new BookingError("A past outcome cannot be reopened.", 409);

    const { start, end } = enforceSlot({
      service: current.service, stylist: data.stylist, date: data.date, time: data.time,
    }, connection, current, 0);
    connection.prepare(`
      UPDATE appointments SET stylist = ?, date = ?, start = ?, end = ?,
        status = 'confirmed', outcome = NULL WHERE id = ?
    `).run(data.stylist, data.date, start, end, id);
  });
}

export function saveService(data: {
  id: string; name: string; description: string; minutes: string; price: string; active: boolean;
}) {
  const minutes = Number(data.minutes);
  const price = data.price ? Number(data.price) : null;
  if (data.name.length < 2 || data.name.length > 80 || data.description.length > 280 ||
      !Number.isInteger(minutes) || minutes < 15 || minutes > 240 || minutes % 5 !== 0 ||
      (price !== null && (!Number.isInteger(price) || price < 0 || price > 1_000_000))) {
    throw new BookingError("Enter a service name, duration (15–240 minutes in steps of 5), and an optional whole PKR price.");
  }
  const connection = bookingDb();
  if (!data.id) {
    connection.prepare(`
      INSERT INTO booking_services (id, name, description, minutes, price_pkr, active)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), data.name, data.description, minutes, price, Number(data.active));
    return;
  }
  const result = connection.prepare(`
    UPDATE booking_services SET name = ?, description = ?, minutes = ?, price_pkr = ?, active = ?
    WHERE id = ?
  `).run(data.name, data.description, minutes, price, Number(data.active), data.id);
  if (!result.changes) throw new BookingError("Service not found.", 404);
}

export function listWorkingHours(stylistId: string) {
  const stylist = stylistById(stylistId);
  const connection = bookingDb();
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday, hours: effectiveHours(connection, stylist, weekday) ?? null,
  }));
}

export function saveWorkingHours(stylistId: string, weekday: string, closed: boolean, opens: string, closes: string) {
  const stylist = stylistById(stylistId);
  if (!/^[0-6]$/.test(weekday)) throw new BookingError("Choose a valid weekday.");
  if (!closed) timeRange(opens, closes);
  bookingDb().prepare(`
    INSERT INTO booking_hours (stylist, weekday, opens, closes) VALUES (?, ?, ?, ?)
    ON CONFLICT (stylist, weekday) DO UPDATE SET opens = excluded.opens, closes = excluded.closes
  `).run(stylist.id, Number(weekday), closed ? null : opens, closed ? null : closes);
}

export function listBlocks(stylistId: string, from: string) {
  return bookingDb().prepare(`
    SELECT id, date, start, end, reason FROM booking_blocks
    WHERE stylist = ? AND date >= ? ORDER BY date, start LIMIT 100
  `).all(stylistById(stylistId).id, adminDate(from)) as {
    id: number; date: string; start: number; end: number; reason: string;
  }[];
}

export function blockTime(stylistId: string, date: string, from: string, to: string, reason: string) {
  const stylist = stylistById(stylistId);
  const day = adminDate(date);
  const [start, end] = timeRange(from, to);
  if (reason.length > 120) throw new BookingError("Keep the reason under 120 characters.");

  bookingTransaction((connection) => {
    const conflict = connection.prepare(`
      SELECT 1 FROM appointments
      WHERE stylist = ? AND date = ? AND status = 'confirmed' AND start < ? AND end > ?
    `).get(stylist.id, day, end, start);
    if (conflict) throw new BookingError("A confirmed appointment overlaps this time. Move or cancel it first.", 409);
    const block = connection.prepare(`
      SELECT 1 FROM booking_blocks WHERE stylist = ? AND date = ? AND start < ? AND end > ?
    `).get(stylist.id, day, end, start);
    if (block) throw new BookingError("A block already overlaps this time.", 409);
    connection.prepare(`
      INSERT INTO booking_blocks (stylist, date, start, end, reason) VALUES (?, ?, ?, ?, ?)
    `).run(stylist.id, day, start, end, reason);
  });
}

export function unblockTime(id: string) {
  const result = bookingDb().prepare("DELETE FROM booking_blocks WHERE id = ?").run(positiveId(id));
  if (!result.changes) throw new BookingError("Blocked time not found.", 404);
}
