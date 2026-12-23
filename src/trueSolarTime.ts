import type { CivilDateTimeParts } from './timezone.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Computes the Julian Date (UT) from a UTC timestamp in milliseconds.
 */
export function utcMsToJulianDate(utcMs: number): number {
  return utcMs / 86_400_000 + 2440587.5;
}

/**
 * Computes the astronomical Equation of Time (in minutes) using the
 * Meeus / NOAA solar orbital formulation (accurate to < 5 seconds across 1900-2100).
 * Positive values mean True Solar Time is ahead of Mean Solar Time.
 */
export function calculateEquationOfTimeMinutes(utcMs: number): number {
  const jd = utcMsToJulianDate(utcMs);
  const T = (jd - 2451545.0) / 36525.0;

  // Mean longitude of the Sun (degrees)
  let L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360;
  if (L0 < 0) L0 += 360;

  // Mean anomaly of the Sun (degrees)
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);

  // Eccentricity of Earth's orbit
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);

  // Mean obliquity of the ecliptic (degrees)
  const eps0 =
    23 +
    (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;

  const y = Math.tan((eps0 / 2) * DEG_TO_RAD) ** 2;
  const L0Rad = L0 * DEG_TO_RAD;
  const MRad = M * DEG_TO_RAD;

  const eotRad =
    y * Math.sin(2 * L0Rad) -
    2 * e * Math.sin(MRad) +
    4 * e * y * Math.sin(MRad) * Math.cos(2 * L0Rad) -
    0.5 * y * y * Math.sin(4 * L0Rad) -
    1.25 * e * e * Math.sin(2 * MRad);

  return 4 * eotRad * RAD_TO_DEG;
}

export interface TrueSolarTimeResult {
  useTrueSolarTime: boolean;
  longitudeOffsetMinutes: number;
  equationOfTimeMinutes: number;
  solarParts: CivilDateTimeParts;
  solarTimeLocalIso: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatCivilDateTime(parts: CivilDateTimeParts): string {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}T${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
}

export function utcMsToCivilParts(ms: number): CivilDateTimeParts {
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

/**
 * Computes True Solar Time from absolute UTC and geographic longitude.
 * When `useTrueSolarTime` is false, falls back to local standard time (DST removed).
 */
export function computeTrueSolarTime(
  utcMs: number,
  longitude: number,
  useTrueSolarTime: boolean,
  standardOffsetMinutes: number,
): TrueSolarTimeResult {
  const longitudeOffsetMinutes = longitude * 4;
  const equationOfTimeMinutes = calculateEquationOfTimeMinutes(utcMs);

  const effectiveOffsetMinutes = useTrueSolarTime
    ? longitudeOffsetMinutes + equationOfTimeMinutes
    : standardOffsetMinutes;

  const solarMs = Math.round(utcMs + effectiveOffsetMinutes * 60_000);
  const solarParts = utcMsToCivilParts(solarMs);

  return {
    useTrueSolarTime,
    longitudeOffsetMinutes: Number(longitudeOffsetMinutes.toFixed(2)),
    equationOfTimeMinutes: Number(equationOfTimeMinutes.toFixed(2)),
    solarParts,
    solarTimeLocalIso: formatCivilDateTime(solarParts),
  };
}
