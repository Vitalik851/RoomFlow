export const WORKDAY_START_HOUR = 8;
export const WORKDAY_END_HOUR = 20;
export const SLOT_STEP_MINUTES = 30;

export const DURATION_OPTIONS = [
  { value: 30, label: '30 хв' },
  { value: 60, label: '1 год' },
  { value: 90, label: '1.5 год' },
  { value: 120, label: '2 год' },
] as const;

export function toLocalDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return toLocalDateInputValue(date);
}

export function getDayBoundsUtc(dateStr: string): { fromUtc: string; toUtc: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  const end = new Date(y, m - 1, d, 23, 59, 59, 999);
  return { fromUtc: start.toISOString(), toUtc: end.toISOString() };
}

export function buildLocalSlotDate(dateStr: string, minutesFromMidnight: number): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const hours = Math.floor(minutesFromMidnight / 60);
  const minutes = minutesFromMidnight % 60;
  return new Date(y, m - 1, d, hours, minutes, 0, 0);
}

export function generateDaySlotTimes(): number[] {
  const result: number[] = [];
  for (let m = WORKDAY_START_HOUR * 60; m < WORKDAY_END_HOUR * 60; m += SLOT_STEP_MINUTES) {
    result.push(m);
  }
  return result;
}

export function formatMinutesLabel(minutesFromMidnight: number): string {
  const h = Math.floor(minutesFromMidnight / 60);
  const m = minutesFromMidnight % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime(isoUtc: string): string {
  return new Date(isoUtc).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateLong(dateStrOrIso: string): string {
  const date =
    dateStrOrIso.length === 10
      ? (() => {
          const [y, m, d] = dateStrOrIso.split('-').map(Number);
          return new Date(y, m - 1, d);
        })()
      : new Date(dateStrOrIso);
  return date.toLocaleDateString('uk-UA', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export function formatDateShort(isoUtc: string): string {
  return new Date(isoUtc).toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatDayNumber(isoUtc: string): { day: string; month: string } {
  const date = new Date(isoUtc);
  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', ''),
  };
}

export function formatDuration(startUtc: string, endUtc: string): string {
  const diffMin = Math.round((new Date(endUtc).getTime() - new Date(startUtc).getTime()) / 60000);
  if (diffMin < 60) return `${diffMin} хв`;
  const hours = diffMin / 60;
  return Number.isInteger(hours) ? `${hours} год` : `${hours.toFixed(1)} год`;
}

export function intervalsOverlap(
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number,
): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}
