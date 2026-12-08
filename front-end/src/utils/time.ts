let SHIFT_START = 19 * 60;
const DAY = 24 * 60;

export function setShiftStartHour(hora: number): void {
  SHIFT_START = hora * 60;
}

export function shiftStartHour(): number {
  return SHIFT_START / 60;
}

export function shiftHourLabels(): string[] {
  return Array.from(
    { length: 7 },
    (_, index) =>
      `${String((shiftStartHour() + index * 2) % 24).padStart(2, "0")}h`,
  );
}

export const toMinutes = (hhmm: string): number => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

export const shiftOffset = (hhmm: string): number =>
  (toMinutes(hhmm) - SHIFT_START + DAY) % DAY;

export const minutesUntil = (hhmm: string, now: string): number =>
  shiftOffset(hhmm) - shiftOffset(now);

export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (!hours) return `${rest} min`;

  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};