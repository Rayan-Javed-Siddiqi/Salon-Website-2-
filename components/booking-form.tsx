"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { displayPrice, displayTime, type Receipt, type SalonService } from "../lib/booking-options";

type BookingResponse = {
  slots?: string[];
  booking?: Receipt;
  token?: string;
  error?: string;
};
type Mode = "new" | "lookup" | "receipt" | "reschedule";
type StylistOption = { id: string; name: string };

async function requestBooking(
  path: string,
  init?: RequestInit,
): Promise<BookingResponse> {
  const response = await fetch(path, init);
  const data: BookingResponse = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Booking is temporarily unavailable.");
  return data;
}

export function BookingForm({
  stylists,
  whatsapp,
  initialService,
  services,
  hairstyleReference,
  embedded,
  localOnly,
  today,
  lastDate,
}: {
  stylists: StylistOption[];
  whatsapp?: string;
  initialService: string;
  services: SalonService[];
  hairstyleReference: string;
  embedded: boolean;
  localOnly: boolean;
  today: string;
  lastDate: string;
}) {
  const [mode, setMode] = useState<Mode>("new");
  const [service, setService] = useState(initialService);
  const [stylist, setStylist] = useState(stylists[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [slotList, setSlotList] = useState<string[]>([]);
  const [slotError, setSlotError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [token, setToken] = useState("");
  const [booking, setBooking] = useState<Receipt>();
  const [refresh, setRefresh] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    function applyManageLink() {
      const code = location.hash.match(
        /^#(?:booking[&])?manage=([a-f0-9]{48})$/,
      )?.[1];
      if (code) {
        setToken(code);
        setMode("lookup");
        if (embedded) document.getElementById("booking")?.scrollIntoView();
      }
    }
    applyManageLink();
    window.addEventListener("hashchange", applyManageLink);
    return () => window.removeEventListener("hashchange", applyManageLink);
  }, [embedded]);

  useEffect(() => {
    if (
      (mode !== "new" && mode !== "reschedule") ||
      !service ||
      !stylist ||
      !date
    )
      return;
    const controller = new AbortController();
    const query = new URLSearchParams({ service, stylist, date });
    const request =
      mode === "reschedule"
        ? requestBooking("/api/booking", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "availability", token, date }),
            signal: controller.signal,
          })
        : requestBooking(`/api/booking?${query}`, {
            signal: controller.signal,
          });
    request
      .then(({ slots }) => {
        setSlotList(slots ?? []);
        setSlotError("");
      })
      .catch((failure: Error) => {
        if (!controller.signal.aborted) {
          setSlotList([]);
          setSlotError(failure.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [service, stylist, date, mode, refresh, token]);

  function resetSlots() {
    setTime("");
    setSlotList([]);
    setSlotError("");
    setLoading(true);
  }

  function openNew() {
    history.replaceState(
      null,
      "",
      location.pathname + location.search + (embedded ? "#booking" : ""),
    );
    setError("");
    setNotice("");
    setConfirmCancel(false);
    setMode("new");
    setService(initialService);
    setStylist(stylists[0]?.id ?? "");
    setDate(today);
    resetSlots();
  }

  function openLookup() {
    setError("");
    setNotice("");
    setMode("lookup");
  }

  function openReschedule() {
    if (!booking) return;
    setService(booking.service);
    setStylist(booking.stylist);
    setDate(booking.date < today ? today : booking.date);
    resetSlots();
    setConfirmCancel(false);
    setError("");
    setNotice("");
    setMode("reschedule");
  }

  async function submit(
    action: "create" | "lookup" | "reschedule" | "cancel",
    form?: FormData,
  ) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await requestBooking("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          token: token.trim(),
          service,
          stylist,
          date,
          time,
          name: form?.get("name"),
          phone: form?.get("phone"),
          hairstyle: form?.get("hairstyle"),
        }),
      });
      if (result.booking) setBooking(result.booking);
      const bookingToken = result.token ?? token.trim();
      setToken(bookingToken);
      if (action !== "cancel")
        history.replaceState(
          null,
          "",
          `#${embedded ? "booking&" : ""}manage=${bookingToken}`,
        );
      setMode("receipt");
      setConfirmCancel(false);
      setNotice(action === "reschedule" ? "Appointment rescheduled." : "");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Booking is temporarily unavailable.",
      );
      if (action === "create" || action === "reschedule") {
        resetSlots();
        setRefresh((value) => value + 1);
      }
    } finally {
      setSaving(false);
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const action =
      mode === "lookup"
        ? "lookup"
        : mode === "reschedule"
          ? "reschedule"
          : "create";
    void submit(action, new FormData(event.currentTarget));
  }

  const receiptTitles = {
    confirmed: "Booking confirmed",
    cancelled: "Booking cancelled",
    completed: "Appointment completed",
    "no-show": "Appointment marked no-show",
  };
  const selectedPrice = services.find((item) => item.id === service)?.pricePkr ?? null;
  const title =
    mode === "lookup" ? "Find your booking"
      : mode === "reschedule" ? "Reschedule appointment"
        : mode === "receipt" && booking ? receiptTitles[booking.status]
          : "Book an appointment";

  return (
    <div className="booking-panel">
      {!embedded && (
        <Link className="booking-home" href="/#booking">
          ← Global Hair Saloon
        </Link>
      )}
      {embedded ? <h2 id="booking-heading">{title}</h2> : <h1>{title}</h1>}
      {!initialService && mode === "new" && <p role="status">Online booking is currently unavailable. Please call the salon.</p>}
      <p className="booking-note">
        Demo booking. Use fictional contact details. This simulates a visit and does not reserve a salon appointment.
        {localOnly && " Saved locally."}
      </p>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert" className="booking-error">
          {error}
        </p>
      )}

      {mode === "receipt" && booking ? (
        <div className="booking-receipt">
          <dl>
            {booking.pricePkr != null && <div><dt>Price</dt><dd>{displayPrice(booking.pricePkr)}</dd></div>}
            <div>
              <dt>Service</dt>
              <dd>
                {booking.serviceName ?? services.find((item) => item.id === booking.service)?.name ??
                  booking.service}
              </dd>
            </div>
            <div>
              <dt>Stylist</dt>
              <dd>
                {stylists.find((item) => item.id === booking.stylist)?.name ??
                  booking.stylist}
              </dd>
            </div>
            <div>
              <dt>Date and time</dt>
              <dd>
                {booking.date} · {displayTime(booking.time)} PKT
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                {{ confirmed: "Confirmed · Pay at salon", cancelled: "Cancelled", completed: "Completed", "no-show": "No-show" }[booking.status]}
              </dd>
            </div>
          </dl>
          {booking.status === "confirmed" && (
            <>
              <label>
                Save this booking code
                <input
                  value={token}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                />
              </label>
              {confirmCancel ? (
                <div className="booking-actions">
                  <p>Cancel this appointment and release the slot?</p>
                  <button
                    className="section-button"
                    type="button"
                    disabled={saving}
                    onClick={() => void submit("cancel")}
                  >
                    Yes, cancel appointment
                  </button>
                  <button
                    className="section-button"
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep appointment
                  </button>
                </div>
              ) : (
                <div className="booking-actions">
                  <button
                    className="section-button"
                    type="button"
                    onClick={openReschedule}
                  >
                    Reschedule
                  </button>
                  <button
                    className="section-button"
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                  >
                    Cancel appointment
                  </button>
                </div>
              )}
            </>
          )}
          <button
            className="booking-text-button"
            type="button"
            onClick={openNew}
          >
            Book another appointment
          </button>
        </div>
      ) : mode === "lookup" ? (
        <form onSubmit={submitForm} className="booking-form">
          <label>
            Booking code
            <input
              value={token}
              required
              pattern="[a-f0-9]{48}"
              onChange={(event) => setToken(event.target.value.trim())}
              spellCheck={false}
              autoComplete="off"
            />
          </label>
          <div className="booking-actions">
            <button className="section-button" disabled={saving}>
              {saving ? "Finding booking…" : "Find booking"}
            </button>
            <button
              className="booking-text-button"
              type="button"
              onClick={openNew}
            >
              New booking
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submitForm} className="booking-form">
          {mode !== "reschedule" && !hairstyleReference && (
            <Link href="/style-lab">Choose a hairstyle in Style Lab (optional)</Link>
          )}
          <div className="booking-fields">
            <label>
              Service
              <select
                value={service}
                disabled={mode === "reschedule" || saving}
                onChange={(event) => {
                  setService(event.target.value);
                  resetSlots();
                }}
              >
                {services.filter((item) => item.active || (mode === "reschedule" && item.id === service)).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.minutes} min{item.pricePkr !== null ? ` · ${displayPrice(item.pricePkr)}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Stylist
              <select
                value={stylist}
                disabled={mode === "reschedule" || saving}
                onChange={(event) => {
                  setStylist(event.target.value);
                  resetSlots();
                }}
              >
                {stylists.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input
                type="date"
                required
                min={today}
                max={lastDate}
                value={date}
                disabled={saving}
                onChange={(event) => {
                  setDate(event.target.value);
                  resetSlots();
                }}
              />
            </label>
            <label>
              Available time (PKT)
              <select
                required
                value={time}
                disabled={!slotList.length || saving}
                onChange={(event) => setTime(event.target.value)}
              >
                <option value="">
                  {!date
                    ? "Choose a date"
                    : loading
                      ? "Checking availability…"
                      : "Choose a time"}
                </option>
                {slotList.map((slot) => (
                  <option key={slot} value={slot}>
                    {displayTime(slot)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="booking-note" role="status">
            {slotError ||
              (!loading && date && slotList.length === 0
                ? "No times available on this date. Try another day."
                : "Times are shown in Islamabad time.")}
          </p>
          {mode === "new" && (
            <>
              <div className="booking-fields">
                <label>
                  Name
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                  />
                </label>
                <label>
                  Phone
                  <input
                    name="phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    maxLength={25}
                  />
                </label>
              </div>
              <label>
                Hairstyle or request (optional)
                <textarea
                  name="hairstyle"
                  rows={2}
                  maxLength={250}
                  defaultValue={hairstyleReference}
                />
              </label>
              <p className="booking-note">
                {selectedPrice !== null && `${displayPrice(selectedPrice)} · `}Pay at the salon.
              </p>
            </>
          )}
          <div className="booking-actions">
            <button className="section-button" disabled={!time || saving}>
              {saving
                ? "Saving…"
                : mode === "reschedule"
                  ? "Save new time"
                  : "Confirm appointment"}
            </button>
            {mode === "reschedule" ? (
              <button
                className="booking-text-button"
                type="button"
                onClick={() => {
                  setMode("receipt");
                  setError("");
                }}
              >
                Back to booking
              </button>
            ) : (
              <button
                className="booking-text-button"
                type="button"
                onClick={openLookup}
              >
                Manage a booking
              </button>
            )}
          </div>
        </form>
      )}
      <div className="booking-help">
        <a href="tel:+92512719405">Call +92 51 271 9405</a>
        {whatsapp && <a href={whatsapp}>Book on WhatsApp</a>}
      </div>
    </div>
  );
}
