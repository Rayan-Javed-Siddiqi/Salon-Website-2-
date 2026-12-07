import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminForm } from "../../components/admin-form";
import { adminIsSetUp, adminIsSignedIn, canUseAdmin } from "../../lib/admin-auth";
import { adminDate, listAppointments, listBlocks, listWorkingHours } from "../../lib/admin-store";
import { dateFormat, displayPrice, displayTime, type SalonService } from "../../lib/booking-options";
import { formatTime, getStylists, listServices } from "../../lib/booking-store";

export const metadata: Metadata = { title: "Salon Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const tabs = [
  ["appointments", "Appointments"],
  ["services", "Services & prices"],
  ["availability", "Availability"],
] as const;

const statuses = [
  ["confirmed", "Confirmed"],
  ["completed", "Completed"],
  ["no-show", "No-show"],
  ["cancelled", "Cancelled"],
] as const;

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function AdminHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="admin-header">
      <Link href="/" className="admin-brand"><span className="gem" aria-hidden="true" />Global Hair Saloon</Link>
      {signedIn && <AdminForm action="logout" label="Sign out" compact />}
    </header>
  );
}

function AdminLogin({ setup }: { setup: boolean }) {
  return (
    <main className="salon-admin">
      <AdminHeader signedIn={false} />
      <section className="admin-surface admin-login">
        <h1>{setup ? "Set up salon admin" : "Sign in to salon admin"}</h1>
        {setup && <p>Choose a password to protect the local booking calendar.</p>}
        <AdminForm action={setup ? "setup" : "login"} label={setup ? "Create admin account" : "Sign in"} className="admin-form">
          <label>Password<input name="password" type="password" required minLength={12} maxLength={128} autoComplete={setup ? "new-password" : "current-password"} /></label>
          {setup && <label>Confirm password<input name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /></label>}
        </AdminForm>
      </section>
    </main>
  );
}

function AdminAppointments({ date, status, item }: { date: string; status: string; item: string }) {
  const rows = listAppointments(date, status);
  const selected = rows.find(({ id }) => String(id) === item);
  const stylists = getStylists();
  const base = { tab: "appointments", date, status };

  return (
    <section aria-labelledby="admin-appointments-title">
      <h1 id="admin-appointments-title">Appointments</h1>
      <form className="admin-filters" action="/admin">
        <input type="hidden" name="tab" value="appointments" />
        <label>Date<input type="date" name="date" defaultValue={date} required /></label>
        <label>Status<select name="status" defaultValue={status}>
          <option value="">All statuses</option>
          {statuses.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <button className="admin-button admin-button-secondary">Apply filters</button>
      </form>
      <div className={selected ? "admin-appointment-grid" : undefined}>
        <div className="admin-table-wrap admin-surface">
          <table className="admin-table">
            <thead><tr><th scope="col">Time</th><th scope="col">Customer</th><th scope="col">Service</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={row.id === selected?.id ? "admin-selected" : undefined}>
                  <td>{displayTime(formatTime(row.start))}</td>
                  <td>{row.name}</td>
                  <td>{row.serviceLabel}</td>
                  <td><span className="admin-status">{statuses.find(([id]) => id === (row.outcome || row.status))?.[1]}</span></td>
                  <td><Link className="admin-button admin-button-secondary" href={{ pathname: "/admin", query: { ...base, item: row.id } }} aria-label={`View appointment for ${row.name}`}>View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="admin-empty">No appointments match this date and status.</p>}
        </div>

        {selected && (
          <aside className="admin-surface admin-details" aria-labelledby="admin-detail-title">
            <div className="admin-details-heading">
              <h2 id="admin-detail-title">Appointment details</h2>
              <Link href={{ pathname: "/admin", query: base }} aria-label="Close appointment details">×</Link>
            </div>
            <dl className="admin-summary">
              <dt>Customer</dt><dd>{selected.name}</dd>
              <dt>Phone</dt><dd><a href={`tel:${selected.phone.replace(/[^\d+]/g, "")}`}>{selected.phone}</a></dd>
              <dt>Service</dt><dd>{selected.serviceLabel}</dd>
              {selected.price_pkr != null && <><dt>Price at booking</dt><dd>{displayPrice(selected.price_pkr)}</dd></>}
            </dl>
            {selected.hairstyle && <div className="admin-reference"><h3>Hairstyle reference / request</h3><p>{selected.hairstyle}</p></div>}
            <AdminForm key={selected.id} action="appointment" className="admin-form">
              <input type="hidden" name="id" value={selected.id} />
              <label>Status<select name="status" defaultValue={selected.outcome || selected.status}>
                {statuses.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select></label>
              <label>Stylist<select name="stylist" defaultValue={selected.stylist}>
                {stylists.map((stylist) => <option key={stylist.id} value={stylist.id}>{stylist.name}</option>)}
              </select></label>
              <div className="admin-fields">
                <label>Date<input name="date" type="date" required defaultValue={selected.date} /></label>
                <label>Time (PKT)<input name="time" type="time" required defaultValue={formatTime(selected.start)} /></label>
              </div>
            </AdminForm>
          </aside>
        )}
      </div>
    </section>
  );
}

function ServiceFields({ service }: { service?: SalonService }) {
  return <>
    <input type="hidden" name="id" value={service?.id ?? ""} />
    <label>Service name<input name="name" defaultValue={service?.name} minLength={2} maxLength={80} required /></label>
    <label>Description<textarea name="description" defaultValue={service?.description} maxLength={280} rows={2} /></label>
    <div className="admin-fields">
      <label>Duration (min)<input type="number" name="minutes" min={15} max={240} step={5} defaultValue={service?.minutes ?? 30} required /></label>
      <label>Price (PKR)<input type="number" name="price" min={0} max={1000000} step={1} defaultValue={service?.pricePkr ?? ""} /></label>
    </div>
    <label className="admin-check"><input type="checkbox" name="active" value="yes" defaultChecked={service ? !!service.active : true} /> Available for new bookings</label>
  </>;
}

function AdminServices() {
  const services = listServices(true);
  return (
    <section aria-labelledby="admin-services-title">
      <h1 id="admin-services-title">Services &amp; prices</h1>
      <p>Prices are shown in PKR. Leave a price blank if the salon has yet to set it.</p>
      <div className="admin-service-grid">
        {services.map((service) => (
          <details className="admin-surface admin-service" key={service.id}>
            <summary>
              <span>{service.name}</span>
              <small>{service.minutes} min{service.pricePkr != null ? ` · ${displayPrice(service.pricePkr)}` : ""}{service.active ? "" : " · Archived"}</small>
            </summary>
            <AdminForm action="service" className="admin-form"><ServiceFields service={service} /></AdminForm>
          </details>
        ))}
        <details className="admin-surface admin-service">
          <summary>Add a service</summary>
          <AdminForm action="service" label="Add service" className="admin-form"><ServiceFields /></AdminForm>
        </details>
      </div>
    </section>
  );
}

function AdminAvailability({ stylistId, today }: { stylistId: string; today: string }) {
  const stylists = getStylists();
  const stylist = stylists.find(({ id }) => id === stylistId) ?? stylists[0];
  if (!stylist) return <p>Configure a salon chair before editing availability.</p>;
  const hours = listWorkingHours(stylist.id);
  const blocks = listBlocks(stylist.id, today);
  return (
    <section aria-labelledby="admin-availability-title">
      <h1 id="admin-availability-title">Availability</h1>
      <form className="admin-filters" action="/admin">
        <input type="hidden" name="tab" value="availability" />
        <label>Stylist<select name="stylist" defaultValue={stylist.id}>
          {stylists.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <button className="admin-button admin-button-secondary">View schedule</button>
      </form>
      <div key={stylist.id} className="admin-availability-grid">
        <section className="admin-surface admin-details">
          <h2>Working hours</h2>
          <p className="admin-hint">Times are in Islamabad time. Existing appointments stay booked when hours change.</p>
          {hours.map(({ weekday, hours: shift }) => (
            <AdminForm key={weekday} action="hours" className="admin-hour-row" compact label="Save">
              <input type="hidden" name="stylist" value={stylist.id} />
              <input type="hidden" name="weekday" value={weekday} />
              <strong>{weekdays[weekday]}</strong>
              <label>Day<select name="open" defaultValue={shift ? "open" : "closed"}><option value="open">Open</option><option value="closed">Closed</option></select></label>
              <label>Open<input name="opens" type="time" defaultValue={shift?.[0]} /></label>
              <label>Close<input name="closes" type="time" defaultValue={shift?.[1]} /></label>
            </AdminForm>
          ))}
        </section>

        <section className="admin-surface admin-details">
          <h2>Blocked times</h2>
          <AdminForm action="block" label="Block time" className="admin-form">
            <input type="hidden" name="stylist" value={stylist.id} />
            <label>Date<input name="date" type="date" min={today} required defaultValue={today} /></label>
            <div className="admin-fields">
              <label>From<input name="start" type="time" required /></label>
              <label>To<input name="end" type="time" required /></label>
            </div>
            <label>Reason (optional)<input name="reason" maxLength={120} /></label>
          </AdminForm>
          <ul className="admin-blocks">
            {blocks.map((block) => (
              <li key={block.id}>
                <div><strong>{block.date}</strong><br />{displayTime(formatTime(block.start))}–{displayTime(formatTime(block.end))}{block.reason && <><br />{block.reason}</>}</div>
                <AdminForm action="unblock" label="Remove" compact><input type="hidden" name="id" value={block.id} /></AdminForm>
              </li>
            ))}
          </ul>
          {blocks.length === 0 && <p className="admin-hint">No upcoming blocked times.</p>}
        </section>
      </div>
    </section>
  );
}

function safeDate(value: string | undefined, fallback: string) {
  try { return adminDate(value ?? fallback); } catch { return fallback; }
}

export default async function AdminPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await canUseAdmin())) notFound();
  if (!(await adminIsSignedIn())) return <AdminLogin setup={!adminIsSetUp()} />;
  const query = await searchParams;
  const string = (key: string) => typeof query[key] === "string" ? query[key] : undefined;
  const tab = tabs.find(([id]) => id === string("tab"))?.[0] ?? "appointments";
  const today = dateFormat.format(new Date());
  const date = safeDate(string("date"), today);
  return (
    <main className="salon-admin">
      <AdminHeader signedIn />
      <div className="admin-content">
        <nav className="admin-tabs" aria-label="Admin sections">
          {tabs.map(([id, label]) => (
            <Link key={id} href={`/admin?tab=${id}`} aria-current={id === tab ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        {tab === "appointments" && <AdminAppointments date={date} status={string("status") ?? ""} item={string("item") ?? ""} />}
        {tab === "services" && <AdminServices />}
        {tab === "availability" && <AdminAvailability stylistId={string("stylist") ?? ""} today={today} />}
      </div>
    </main>
  );
}
