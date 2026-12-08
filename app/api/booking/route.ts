import { hostedBooking } from "../../../lib/hosted-booking";
import { NextResponse } from "next/server";
import {
  BookingError,
  createBooking,
  listAvailability,
  manageBooking,
} from "../../../lib/booking-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function failed(error: unknown) {
  return error instanceof BookingError
    ? json({ error: error.message }, error.status)
    : json(
        { error: "Booking is temporarily unavailable. Please call the salon." },
        503,
      );
}

export async function GET(request: Request) {
  try {
    const parameters = new URL(request.url).searchParams;
    const selection = {
      service: parameters.get("service") ?? "",
      stylist: parameters.get("stylist") ?? "",
      date: parameters.get("date") ?? "",
      time: "",
    };
    if (process.env.VERCEL)
      return json(
        await hostedBooking("availability", selection, "", {
          name: "",
          phone: "",
          hairstyle: "",
        }),
      );
    return json({ slots: listAvailability(selection) });
  } catch (error) {
    return failed(error);
  }
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 4096)
      return json({ error: "The request is too large." }, 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid booking request." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return json({ error: "Invalid booking request." }, 400);
    const data = body as Record<string, unknown>;
    const field = (key: string) =>
      typeof data[key] === "string" ? data[key].trim() : "";
    const action = field("action");
    const selection = {
      service: field("service"),
      stylist: field("stylist"),
      date: field("date"),
      time: field("time"),
    };
    if (process.env.VERCEL)
      return json(
        await hostedBooking(action, selection, field("token"), {
          name: field("name"),
          phone: field("phone"),
          hairstyle: field("hairstyle"),
        }),
        action === "create" ? 201 : 200,
      );
    if (action === "availability") {
      return json({ slots: listAvailability(selection, field("token")) });
    }
    if (action === "create") {
      return json(
        createBooking(selection, {
          name: field("name"),
          phone: field("phone"),
          hairstyle: field("hairstyle"),
        }),
        201,
      );
    }
    return json({ booking: manageBooking(field("token"), action, selection) });
  } catch (error) {
    return failed(error);
  }
}
