"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminIsSignedIn, signInAdmin, signOutAdmin } from "../../lib/admin-auth";
import { blockTime, changeAppointment, saveService, saveWorkingHours, unblockTime } from "../../lib/admin-store";
import { BookingError } from "../../lib/booking-store";

export type AdminResult = { message?: string; error?: string };

export async function adminAction(_previous: AdminResult, inputs: FormData): Promise<AdminResult> {
  const field = (key: string) => {
    const value = inputs.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const action = field("action");

  try {
    if (action === "login" || action === "setup") {
      const password = inputs.get("password");
      if (typeof password !== "string") throw new BookingError("Enter your password.");
      if (action === "setup" && password !== inputs.get("confirm")) {
        throw new BookingError("The passwords do not match.");
      }
      await signInAdmin(password, action === "setup");
    } else {
      if (!(await adminIsSignedIn())) throw new BookingError("Your session expired. Sign in again.", 401);
      switch (action) {
        case "logout":
          await signOutAdmin();
          break;
        case "appointment":
          changeAppointment({ id: field("id"), date: field("date"), time: field("time"), status: field("status"), stylist: field("stylist") });
          break;
        case "service":
          saveService({ id: field("id"), name: field("name"), description: field("description"), minutes: field("minutes"), price: field("price"), active: field("active") === "yes" });
          break;
        case "hours":
          saveWorkingHours(field("stylist"), field("weekday"), field("open") === "closed", field("opens"), field("closes"));
          break;
        case "block":
          blockTime(field("stylist"), field("date"), field("start"), field("end"), field("reason"));
          break;
        case "unblock":
          unblockTime(field("id"));
          break;
        default:
          throw new BookingError("Unknown dashboard action.");
      }
    }
  } catch (error) {
    return { error: error instanceof BookingError ? error.message : "The change could not be saved." };
  }

  revalidatePath("/admin");
  if (["service", "hours", "block", "unblock", "appointment"].includes(action)) revalidatePath("/");
  if (action === "login" || action === "setup" || action === "logout") redirect("/admin");
  return { message: action === "unblock" ? "Blocked time removed." : "Saved." };
}
