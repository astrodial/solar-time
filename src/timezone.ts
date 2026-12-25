export const SUPPORTED_MIN_YEAR = 1900;
export const SUPPORTED_MAX_YEAR = 2100;

export const POLITICAL_TZ_OVERRIDE: Record<string, string> = {
  'Asia/Urumqi': 'Asia/Shanghai',
  'Asia/Kashgar': 'Asia/Shanghai',
};

export type SolarTimeWarning =
  | 'DST_GAP_ADJUSTED'
  | 'DST_AMBIGUOUS_EARLIER_USED'
  | 'POLITICAL_TZ_OVERRIDDEN';

export interface CivilDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface TimezoneResolution {
  inputTz: string;
  resolvedTz: string;
  utcMs: number;
  utcIso: string;
  utcOffsetMinutes: number;
  standardOffsetMinutes: number;
  dstApplied: boolean;
  warnings: SolarTimeWarning[];
}

export class SolarTimeError extends Error {
  public readonly code:
    | 'INVALID_DATE'
    | 'DATE_OUT_OF_RANGE'
    | 'INVALID_TIME'
    | 'INVALID_TIMEZONE'
    | 'INVALID_COORDINATES';
  public readonly hint: string;

  constructor(
    code:
      | 'INVALID_DATE'
      | 'DATE_OUT_OF_RANGE'
      | 'INVALID_TIME'
      | 'INVALID_TIMEZONE'
      | 'INVALID_COORDINATES',
    message: string,
    hint: string,
  ) {
    super(message);
    this.name = 'SolarTimeError';
    this.code = code;
    this.hint = hint;
  }
}

export function resolvePoliticalTimezone(ianaTz: string): {
  resolvedTz: string;
  overridden: boolean;
} {
  const trimmed = ianaTz.trim();
  const override = POLITICAL_TZ_OVERRIDE[trimmed];
  if (override) {
    return { resolvedTz: override, overridden: true };
  }
  return { resolvedTz: trimmed, overridden: false };
}

export function assertValidTimezone(ianaTz: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: ianaTz });
  } catch {
    throw new SolarTimeError(
      'INVALID_TIMEZONE',
      `Invalid IANA timezone identifier: "${ianaTz}".`,
      'Provide a valid IANA timezone such as "America/New_York", "Europe/London", or "Asia/Taipei".',
    );
  }
}

export function parseIsoDate(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new SolarTimeError(
      'INVALID_DATE',
      `Invalid date format "${dateStr}". Expected YYYY-MM-DD.`,
      'Provide a valid ISO date string in YYYY-MM-DD format.',
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < SUPPORTED_MIN_YEAR || year > SUPPORTED_MAX_YEAR) {
    throw new SolarTimeError(
      'DATE_OUT_OF_RANGE',
      `Date "${dateStr}" is outside the supported range (${SUPPORTED_MIN_YEAR}-01-01 to ${SUPPORTED_MAX_YEAR}-12-31).`,
      `Provide a valid ISO date between ${SUPPORTED_MIN_YEAR}-01-01 and ${SUPPORTED_MAX_YEAR}-12-31.`,
    );
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new SolarTimeError(
      'INVALID_DATE',
      `Calendar date "${dateStr}" does not exist.`,
      'Provide a real calendar date in YYYY-MM-DD format.',
    );
  }

  return { year, month, day };
}

export function parseTimeString(timeStr: string): { hour: number; minute: number; second: number } {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
  if (!match) {
    throw new SolarTimeError(
      'INVALID_TIME',
      `Invalid time format "${timeStr}". Expected HH:MM or HH:MM:SS.`,
      'Provide a 24-hour time string such as "14:30" or "23:15:00".',
    );
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] ? Number(match[3]) : 0;

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    throw new SolarTimeError(
      'INVALID_TIME',
      `Time "${timeStr}" is out of valid 24-hour clock bounds.`,
      'Hour must be 00-23, minute 00-59, second 00-59.',
    );
  }

  return { hour, minute, second };
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function getZonedParts(utcMs: number, timeZone: string): CivilDateTimeParts {
  const parts = getFormatter(timeZone).formatToParts(new Date(utcMs));
  let year = 0;
  let month = 0;
  let day = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const p of parts) {
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
    else if (p.type === 'hour') hour = Number(p.value);
    else if (p.type === 'minute') minute = Number(p.value);
    else if (p.type === 'second') second = Number(p.value);
  }

  if (hour === 24) {
    hour = 0;
  }

  return { year, month, day, hour, minute, second };
}

function partsToPseudoUtcMs(parts: CivilDateTimeParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

/**
 * Returns the exact UTC offset in seconds at a given UTC instant (east of Greenwich is positive).
 * Preserves sub-minute precision required for 1900-1940 historical LMT timezones (e.g. Shanghai +08:05:43, Paris +00:09:21).
 */
export function getUtcOffsetSecondsAtInstant(utcMs: number, timeZone: string): number {
  const truncatedUtcMs = Math.floor(utcMs / 1000) * 1000;
  const parts = getZonedParts(truncatedUtcMs, timeZone);
  const localAsUtc = partsToPseudoUtcMs(parts);
  return Math.round((localAsUtc - truncatedUtcMs) / 1000);
}

/**
 * Returns the exact UTC offset in minutes at a given UTC instant (east of Greenwich is positive).
 */
export function getUtcOffsetMinutesAtInstant(utcMs: number, timeZone: string): number {
  const sec = getUtcOffsetSecondsAtInstant(utcMs, timeZone);
  return sec % 60 === 0 ? sec / 60 : Number((sec / 60).toFixed(4));
}

/**
 * Determines whether DST is active at `utcMs` and returns the standard (non-DST) offset.
 * Samples monthly offsets within ±7 months to detect seasonal cyclic DST in both
 * Northern and Southern hemispheres without false positives on permanent zone shifts.
 */
function detectHistoricalDst(
  utcMs: number,
  currentOffsetSeconds: number,
  timeZone: string,
): { dstApplied: boolean; standardOffsetMinutes: number } {
  const MONTH_MS = 30.4375 * 86_400_000;
  let minBefore = currentOffsetSeconds;
  let minAfter = currentOffsetSeconds;

  for (let m = 1; m <= 7; m++) {
    const offBefore = getUtcOffsetSecondsAtInstant(utcMs - m * MONTH_MS, timeZone);
    if (offBefore < minBefore) minBefore = offBefore;
    const offAfter = getUtcOffsetSecondsAtInstant(utcMs + m * MONTH_MS, timeZone);
    if (offAfter < minAfter) minAfter = offAfter;
  }

  const dstApplied = currentOffsetSeconds > minBefore && currentOffsetSeconds > minAfter;
  const standardOffsetSeconds = dstApplied ? Math.max(minBefore, minAfter) : currentOffsetSeconds;
  const standardOffsetMinutes =
    standardOffsetSeconds % 60 === 0
      ? standardOffsetSeconds / 60
      : Number((standardOffsetSeconds / 60).toFixed(4));
  return { dstApplied, standardOffsetMinutes };
}

/**
 * Converts local civil clock time (1900-2100) into absolute UTC using historical IANA DST rules
 * and political timezone overrides. Handles sub-minute historical LMT offsets, spring-forward gaps,
 * and fall-back ambiguities.
 */
export function resolveCivilTimeToUtc(
  parts: CivilDateTimeParts,
  inputTz: string,
): TimezoneResolution {
  const warnings: SolarTimeWarning[] = [];
  const { resolvedTz, overridden } = resolvePoliticalTimezone(inputTz);
  assertValidTimezone(resolvedTz);
  if (overridden) {
    warnings.push('POLITICAL_TZ_OVERRIDDEN');
  }

  const wallAsUtc = partsToPseudoUtcMs(parts);

  const findExactMatches = (targetWallMs: number): number[] => {
    const probePoints = [
      targetWallMs - 18 * 3600_000,
      targetWallMs - 6 * 3600_000,
      targetWallMs,
      targetWallMs + 6 * 3600_000,
      targetWallMs + 18 * 3600_000,
    ];
    const candidateOffsetsSec = new Set<number>();
    for (const p of probePoints) {
      const off1Sec = getUtcOffsetSecondsAtInstant(p, resolvedTz);
      candidateOffsetsSec.add(off1Sec);
      const off2Sec = getUtcOffsetSecondsAtInstant(targetWallMs - off1Sec * 1000, resolvedTz);
      candidateOffsetsSec.add(off2Sec);
    }

    const matches = new Set<number>();
    for (const offSec of candidateOffsetsSec) {
      const candidateUtc = targetWallMs - offSec * 1000;
      const roundTripWall = partsToPseudoUtcMs(getZonedParts(candidateUtc, resolvedTz));
      if (roundTripWall === targetWallMs) {
        matches.add(candidateUtc);
      }
    }
    return Array.from(matches).sort((a, b) => a - b);
  };

  let matches = findExactMatches(wallAsUtc);
  let utcMs: number;

  if (matches.length === 1) {
    utcMs = matches[0]!;
  } else if (matches.length > 1) {
    // Fall-back ambiguity: pick earlier instant (DST still active)
    utcMs = matches[0]!;
    warnings.push('DST_AMBIGUOUS_EARLIER_USED');
  } else {
    // Spring-forward gap: compute actual offset jump around the local transition instant
    // (supports 30-min zones like Australia/Lord_Howe as well as standard 60-min transitions)
    warnings.push('DST_GAP_ADJUSTED');
    const approxUtc = wallAsUtc - getUtcOffsetSecondsAtInstant(wallAsUtc, resolvedTz) * 1000;
    const offBeforeSec = getUtcOffsetSecondsAtInstant(approxUtc - 6 * 3600_000, resolvedTz);
    const offAfterSec = getUtcOffsetSecondsAtInstant(approxUtc + 6 * 3600_000, resolvedTz);
    const gapMs = offAfterSec > offBeforeSec ? (offAfterSec - offBeforeSec) * 1000 : 3600_000;
    const shiftedMatches = findExactMatches(wallAsUtc + gapMs);
    if (shiftedMatches.length > 0) {
      utcMs = shiftedMatches[0]!;
    } else {
      utcMs = wallAsUtc + gapMs - offAfterSec * 1000;
    }
  }

  const utcOffsetSeconds = getUtcOffsetSecondsAtInstant(utcMs, resolvedTz);
  const utcOffsetMinutes =
    utcOffsetSeconds % 60 === 0
      ? utcOffsetSeconds / 60
      : Number((utcOffsetSeconds / 60).toFixed(4));
  const { dstApplied, standardOffsetMinutes } = detectHistoricalDst(
    utcMs,
    utcOffsetSeconds,
    resolvedTz,
  );

  return {
    inputTz,
    resolvedTz,
    utcMs,
    utcIso: new Date(utcMs).toISOString().replace('.000Z', 'Z'),
    utcOffsetMinutes,
    standardOffsetMinutes,
    dstApplied,
    warnings,
  };
}
