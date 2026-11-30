/**
 * Timezone helpers.
 *
 * Rule: every stored timestamp is UTC (ISO 8601). Hospital schedules are written
 * as local wall-clock times ("09:00" in Asia/Kolkata), so they must be converted
 * to the real UTC instant before being stored. All display formatting passes the
 * hospital's IANA timezone to Intl.
 */

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function getZonedParts(date: Date, timeZone: string): DateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);
    return part ? Number(part.value) : 0;
  };

  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour') % 24,
    minute: value('minute'),
    second: value('second'),
  };
}

/** Offset of the timezone east of UTC, in milliseconds, at this instant. */
function getOffsetMs(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return asUtc - date.getTime();
}

/**
 * Convert a local date ("YYYY-MM-DD") and time ("HH:mm") in an IANA timezone
 * into the corresponding UTC instant.
 */
export function zonedTimeToUtc(dateStr: string, timeStr: string, timeZone: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);

  if (
    !year ||
    !month ||
    !day ||
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    hour === undefined ||
    minute === undefined
  ) {
    throw new Error(`Invalid local date/time: ${dateStr} ${timeStr}`);
  }

  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, 0);

  // Two passes handle DST transitions where the offset differs at the guess.
  const firstOffset = getOffsetMs(new Date(naiveUtc), timeZone);
  const firstGuess = naiveUtc - firstOffset;
  const secondOffset = getOffsetMs(new Date(firstGuess), timeZone);
  const finalInstant = naiveUtc - secondOffset;

  return new Date(finalInstant);
}

/** Format an instant as "YYYY-MM-DD" in the given timezone. */
export function formatDateInTimeZone(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  const month = String(parts.month).padStart(2, '0');
  const day = String(parts.day).padStart(2, '0');
  return `${parts.year}-${month}-${day}`;
}

/** Format an instant as "HH:mm" (24h) in the given timezone. */
export function formatTimeInTimeZone(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

/** Day of week (0=Sunday..6=Saturday) for a local date/time in a timezone. */
export function getDayOfWeekInTimeZone(date: Date, timeZone: string): number {
  return zonedTimeToUtc(formatDateInTimeZone(date, timeZone), '12:00', timeZone).getUTCDay();
}
