export const services = [
  { id: "haircut", name: "Haircut", minutes: 30 },
  { id: "beard", name: "Beard grooming", minutes: 30 },
  { id: "styling", name: "Styling", minutes: 45 },
] as const;

export type SalonService = {
  id: string;
  name: string;
  minutes: number;
  description: string;
  pricePkr: number | null;
  active: number;
};

export const defaultServiceDescriptions: Record<string, string> = {
  haircut: "A tidy-up, a fresh fade, or a change of shape. Talk through the look with your stylist before the cut.",
  beard: "Beard trims and shaping, from a light clean-up to a more defined outline.",
  styling: "A finish that suits your haircut and how you like to wear it.",
};

export function displayPrice(value: number | null) {
  return value === null ? "" : `PKR ${value.toLocaleString("en-PK")}`;
}

export type Stylist = {
  id: string;
  name: string;
  shifts: Readonly<Record<number, readonly [string, string]>>;
};

export const sampleStylist: Stylist = {
  id: "salon-chair",
  name: "First available chair",
  shifts: {
    0: ["10:00", "20:00"],
    1: ["09:00", "22:00"],
    2: ["09:00", "22:00"],
    3: ["09:00", "22:00"],
    4: ["09:00", "22:00"],
    5: ["09:00", "22:00"],
    6: ["09:00", "22:00"],
  },
};

export const timeZone = "Asia/Karachi";
export const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function displayTime(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export type Receipt = {
  service: string;
  stylist: string;
  date: string;
  time: string;
  status: "confirmed" | "cancelled" | "completed" | "no-show";
  serviceName?: string;
  pricePkr?: number | null;
};
