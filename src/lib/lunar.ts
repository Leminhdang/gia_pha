import type { FamilyEvent } from "@/types/domain";
import { solarToLunar, lunarToSolar } from "@nhatnguyet/am-lich";
const localFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export type LunarDate = {
  day: number;
  month: number;
  year: number;
  leap: boolean;
};
export function lunarDate(date: Date): LunarDate {
  const [year, month, day] = localFormat.format(date).split("-").map(Number);
  return solarToLunar(day, month, year);
}
export function today() {
  return localFormat.format(new Date());
}
export function dateAt(iso: string) {
  return new Date(iso + "T05:00:00Z");
}
export function addDays(iso: string, days: number) {
  const date = dateAt(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function fromLunar(target: LunarDate) {
  const { duong, hopLe } = lunarToSolar(
    target.day,
    target.month,
    target.year,
    target.leap,
  );
  if (!hopLe || !duong) return null;
  const date = [
    String(duong.year).padStart(4, "0"),
    String(duong.month).padStart(2, "0"),
    String(duong.day).padStart(2, "0"),
  ].join("-");
  const result = lunarDate(dateAt(date));
  return result.day === target.day &&
    result.month === target.month &&
    result.year === target.year &&
    result.leap === target.leap
    ? date
    : null;
}
export function eventOn(
  event: FamilyEvent,
  iso: string,
  policy: Record<string, unknown>,
  converted?: LunarDate,
) {
  if (event.event_date)
    return event.annual
      ? event.event_date.slice(5) === iso.slice(5)
      : event.event_date === iso;
  const lunar = converted ?? lunarDate(dateAt(iso));
  if (
    lunar.month !== event.lunar_month ||
    (!event.annual && lunar.year !== event.lunar_year)
  )
    return false;
  if (lunar.leap !== event.lunar_leap) {
    if (!(
      event.annual &&
      event.lunar_leap &&
      !lunar.leap &&
      policy.leap_policy === "regular" &&
      !fromLunar({ ...lunar, day: 1, leap: true })
    ))
      return false;
  }
  if (lunar.day === event.lunar_day) return true;
  return Boolean(
    event.annual &&
    policy.short_month === "last" &&
    event.lunar_day === 30 &&
    lunar.day === 29 &&
    lunarDate(dateAt(addDays(iso, 1))).day === 1,
  );
}
export function upcoming(
  events: FamilyEvent[],
  settings: Record<string, unknown>,
  days = 30,
  start = today(),
) {
  return Array.from({ length: days + 1 }, (_, i) => addDays(start, i)).flatMap(
    (date) => {
      const lunar = lunarDate(dateAt(date));
      return events
        .filter((event) => eventOn(event, date, settings, lunar))
        .map((event) => ({ event, date }));
    },
  );
}
