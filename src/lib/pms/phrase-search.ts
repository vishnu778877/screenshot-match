import { shiftDate } from "./workflow-model";
export function parsePhrase(text: string, businessDate: string) {
  const phrase = text.toLowerCase();
  const page = phrase.includes("arrival")
    ? "arrivals"
    : phrase.includes("departure")
      ? "departures"
      : null;
  const date = phrase.includes("tomorrow") ? shiftDate(businessDate, 1) : businessDate;
  const type = phrase.includes("deluxe")
    ? "deluxe"
    : phrase.includes("suite")
      ? "suite"
      : phrase.includes("classic")
        ? "classic"
        : "";
  return { page, date, type };
}
