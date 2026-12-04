const SHIFT_START = 19 * 60;
const DAY = 24 * 60;

export const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

export const shiftOffset = (hhmm) => (toMinutes(hhmm) - SHIFT_START + DAY) % DAY;

export const minutesUntil = (hhmm, now) => shiftOffset(hhmm) - shiftOffset(now);

export const formatDuration = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};
