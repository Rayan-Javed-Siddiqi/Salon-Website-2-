import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { BookingError, bookingDb, bookingTransaction } from "./booking-store";

const cookieName = "salon_admin";
const lifetime = 12 * 60 * 60;
const loginWindow = 15 * 60_000;
let prepared = false;

function database() {
  const connection = bookingDb();
  if (!prepared) {
    connection.exec(`
      CREATE TABLE IF NOT EXISTS salon_admin_account (
        id INTEGER PRIMARY KEY CHECK (id = 1), salt TEXT NOT NULL, password_hash TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS salon_admin_sessions (
        token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS salon_admin_attempts (
        id INTEGER PRIMARY KEY CHECK (id = 1), attempts INTEGER NOT NULL, until INTEGER NOT NULL
      );
    `);
    prepared = true;
  }
  return connection;
}

function digest(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export async function canUseAdmin() {
  const host = (await headers()).get("host") ?? "";
  return !process.env.VERCEL && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}

export function adminIsSetUp() {
  return !!database().prepare("SELECT 1 FROM salon_admin_account WHERE id = 1").get();
}

export async function adminIsSignedIn() {
  if (!(await canUseAdmin())) return false;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  return !!database().prepare(
    "SELECT 1 FROM salon_admin_sessions WHERE token_hash = ? AND expires > ?",
  ).get(digest(token), Date.now());
}

export async function signInAdmin(password: string, setup: boolean) {
  if (!(await canUseAdmin())) throw new BookingError("The admin dashboard is available on the local server only.", 403);
  if (password.length < 12 || password.length > 128) {
    throw new BookingError(setup ? "Use a password between 12 and 128 characters." : "Incorrect password.", 401);
  }
  database();
  const accepted = bookingTransaction((connection) => {
    const account = connection.prepare("SELECT salt, password_hash FROM salon_admin_account WHERE id = 1").get() as { salt: string; password_hash: string } | undefined;
    if (setup) {
      if (account) throw new BookingError("The account has already been set up.", 409);
      const salt = randomBytes(16).toString("hex");
      const passwordHash = scryptSync(password, salt, 32).toString("hex");
      connection.prepare("INSERT INTO salon_admin_account VALUES (1, ?, ?)").run(salt, passwordHash);
      return true;
    }
    if (!account) throw new BookingError("Set up the admin account first.");
    const now = Date.now();
    const row = connection.prepare("SELECT attempts, until FROM salon_admin_attempts WHERE id = 1").get() as { attempts: number; until: number } | undefined;
    const until = row && row.until > now ? row.until : now + loginWindow;
    const attempts = row && row.until > now ? row.attempts : 0;
    if (attempts >= 8) throw new BookingError("Too many sign-in attempts. Try again in 15 minutes.", 429);
    if (!timingSafeEqual(scryptSync(password, account.salt, 32), Buffer.from(account.password_hash, "hex"))) {
      connection.prepare(`
        INSERT INTO salon_admin_attempts VALUES (1, ?, ?)
        ON CONFLICT (id) DO UPDATE SET attempts = excluded.attempts, until = excluded.until
      `).run(attempts + 1, until);
      return false;
    }
    connection.prepare("DELETE FROM salon_admin_attempts WHERE id = 1").run();
    return true;
  });

  if (!accepted) throw new BookingError("Incorrect password.", 401);

  const token = randomBytes(32).toString("hex");
  const connection = database();
  connection.prepare("DELETE FROM salon_admin_sessions WHERE expires <= ?").run(Date.now());
  connection.prepare("INSERT INTO salon_admin_sessions VALUES (?, ?)").run(digest(token), Date.now() + lifetime * 1000);
  const secure = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(cookieName, token, {
    path: "/admin", httpOnly: true, sameSite: "strict", secure, maxAge: lifetime,
  });
}

export async function signOutAdmin() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) database().prepare("DELETE FROM salon_admin_sessions WHERE token_hash = ?").run(digest(token));
  jar.set(cookieName, "", { path: "/admin", httpOnly: true, sameSite: "strict", maxAge: 0 });
}
