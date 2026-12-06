import { z } from "zod";
const required = z.string().trim().min(1, "This field is required");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date")
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    "Choose a valid date",
  );
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time");
export const propertySchema = z.object({
  name: required,
  address: required,
  timeZone: required.refine((v) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid time zone"),
  currency: z.enum(["GBP", "EUR", "USD"]),
  email: z.email("Enter a valid email"),
  phone: required,
  website: z.url("Enter a valid website URL"),
  checkIn: time,
  checkOut: time,
  logoUrl: z.string(),
});
export type PropertyInput = z.infer<typeof propertySchema>;
export interface PropertyConfig extends PropertyInput {
  id: string;
  businessDate: string;
  company: string;
  time: string;
  location: string;
}
export const roomTypeSchema = z.object({
  code: required.regex(/^[A-Za-z0-9_-]+$/, "Use letters, numbers, underscores or hyphens"),
  name: required,
  description: required,
  maxOccupancy: z.coerce.number().int().min(1, "At least 1 guest").max(12, "Maximum 12 guests"),
  bedSetup: required,
  amenities: z.array(z.string()),
});
export type RoomTypeInput = z.infer<typeof roomTypeSchema>;
export interface RoomTypeConfig extends RoomTypeInput {
  id: string;
  propertyId: string;
}
export const roomSchema = z.object({
  number: required,
  roomTypeId: required,
  floor: z.coerce.number().int().min(0, "Floor cannot be negative").max(99, "Maximum floor is 99"),
  status: z.enum(["Ready", "Dirty", "Occupied", "Out of service"]),
});
export type RoomInput = z.infer<typeof roomSchema>;
export interface RoomConfig extends RoomInput {
  id: string;
  propertyId: string;
}
export const priceSchema = z.object({
  roomTypeId: required,
  date,
  amount: z.coerce.number().min(0, "Rate cannot be negative").max(100000, "Rate is too high"),
});
export const seasonSchema = z
  .object({
    name: required,
    from: date,
    to: date,
    roomTypeId: required,
    weekdayPrice: z.coerce.number().min(0, "Rate cannot be negative"),
    weekendPrice: z.coerce.number().min(0, "Rate cannot be negative"),
  })
  .refine((v) => v.to >= v.from, {
    path: ["to"],
    message: "End date must be on or after start date",
  })
  .refine((v) => (Date.parse(v.to) - Date.parse(v.from)) / 86400000 <= 366, {
    path: ["to"],
    message: "A season can span at most 366 days",
  });
export type SeasonInput = z.infer<typeof seasonSchema>;
export interface Season extends SeasonInput {
  id: string;
}
export const planSchema = z
  .object({
    code: required,
    name: required,
    kind: z.enum(["base", "derived"]),
    basePlanId: z.string(),
    adjustmentKind: z.enum(["percent", "amount"]),
    adjustment: z.coerce
      .number()
      .min(0, "Discount cannot be negative")
      .max(100000, "Discount is too high"),
    cancellationPolicy: required,
    baseRates: z.record(z.string(), z.coerce.number().min(0, "Rate cannot be negative")),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "derived" && !v.basePlanId)
      ctx.addIssue({ code: "custom", path: ["basePlanId"], message: "Choose a base plan" });
    if (v.kind === "derived" && v.adjustmentKind === "percent" && v.adjustment > 100)
      ctx.addIssue({
        code: "custom",
        path: ["adjustment"],
        message: "Percentage off cannot exceed 100%",
      });
  });
export type PlanInput = z.infer<typeof planSchema>;
export interface RatePlan extends PlanInput {
  id: string;
  propertyId: string;
  prices: z.infer<typeof priceSchema>[];
  seasons: Season[];
}
export const taxSchema = z.object({
  percentage: z.coerce.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%"),
  effectiveDate: date,
});
export type TaxInput = z.infer<typeof taxSchema>;
export interface SettingsData {
  property: PropertyConfig;
  roomTypes: RoomTypeConfig[];
  rooms: RoomConfig[];
  plans: RatePlan[];
  tax: TaxInput;
}
export function advanceDate(value: string) {
  const d = new Date(`${value}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
export function datesBetween(from: string, to: string) {
  const dates: string[] = [];
  for (let day = from; day <= to && dates.length < 367; day = advanceDate(day)) dates.push(day);
  return dates;
}
export function seasonPrices(season: SeasonInput) {
  return datesBetween(season.from, season.to).map((day) => ({
    roomTypeId: season.roomTypeId,
    date: day,
    amount: [5, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay())
      ? season.weekendPrice
      : season.weekdayPrice,
  }));
}
export function calendarPrice(
  plans: RatePlan[],
  plan: RatePlan,
  roomTypeId: string,
  day: string,
): number {
  if (plan.kind === "derived") {
    const base = plans.find((p) => p.id === plan.basePlanId && p.kind === "base");
    if (!base) return 0;
    const amount = calendarPrice(plans, base, roomTypeId, day);
    return (
      Math.round(
        Math.max(
          0,
          plan.adjustmentKind === "percent"
            ? amount * (1 - plan.adjustment / 100)
            : amount - plan.adjustment,
        ) * 100,
      ) / 100
    );
  }
  return (
    plan.prices.find((p) => p.roomTypeId === roomTypeId && p.date === day)?.amount ??
    plan.baseRates[roomTypeId] ??
    0
  );
}
