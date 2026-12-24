import {
  POLITICAL_TZ_OVERRIDE,
  SolarTimeError,
  SUPPORTED_MAX_YEAR,
  SUPPORTED_MIN_YEAR,
  assertValidTimezone,
  getUtcOffsetMinutesAtInstant,
  getUtcOffsetSecondsAtInstant,
  getZonedParts,
  parseIsoDate,
  parseTimeString,
  resolveCivilTimeToUtc,
  resolvePoliticalTimezone,
  type CivilDateTimeParts,
  type SolarTimeWarning,
  type TimezoneResolution,
} from './timezone.js';
import {
  calculateEquationOfTimeMinutes,
  computeTrueSolarTime,
  formatCivilDateTime,
  utcMsToCivilParts,
  utcMsToJulianDate,
  type TrueSolarTimeResult,
} from './trueSolarTime.js';
import {
  resolveLateZiAndShichen,
  type LateZiRule,
  type ShichenInfo,
} from './lateZi.js';

export interface CalibrateSolarTimeInput {
  /** ISO date YYYY-MM-DD (1900-01-01 to 2100-12-31) */
  date: string;
  /** Optional 24h local clock time HH:MM or HH:MM:SS. Defaults to "12:00:00" when omitted. */
  time?: string;
  /** Signed latitude in degrees (-90 to 90) */
  latitude: number;
  /** Signed longitude in degrees (-180 to 180) */
  longitude: number;
  /** IANA timezone identifier (e.g. "America/New_York", "Asia/Taipei", "Asia/Urumqi") */
  timezone: string;
  /** Apply longitude + Equation of Time true solar time adjustment (default: true) */
  useTrueSolarTime?: boolean;
  /** Rule for 23:00-23:59 late Zi hour (default: "next_day") */
  lateZiRule?: LateZiRule;
}

export interface CalibratedSolarTime {
  input_date: string;
  input_time: string;
  time_known: boolean;
  iana_tz: string;
  utc_iso: string;
  utc_ms: number;
  utc_offset_minutes: number;
  standard_offset_minutes: number;
  dst_applied: boolean;
  use_true_solar_time: boolean;
  longitude_offset_minutes: number;
  equation_of_time_minutes: number;
  true_solar_time_local: string;
  solar_parts: CivilDateTimeParts;
  shichen_index: number;
  iztro_time_index: number;
  shichen_en: string;
  shichen_zh: string;
  is_late_zi: boolean;
  late_zi_rule_applied: LateZiRule;
  effective_eastern_date: string;
  effective_eastern_year: number;
  effective_eastern_month: number;
  effective_eastern_day: number;
  effective_eastern_hour: number;
  effective_eastern_minute: number;
  warnings: SolarTimeWarning[];
}

export function calibrateSolarTime(input: CalibrateSolarTimeInput): CalibratedSolarTime {
  if (
    !Number.isFinite(input.latitude) ||
    !Number.isFinite(input.longitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    input.longitude < -180 ||
    input.longitude > 180
  ) {
    throw new SolarTimeError(
      'INVALID_COORDINATES',
      `Coordinates (${input.latitude}, ${input.longitude}) are out of valid bounds.`,
      'Latitude must be between -90 and 90; longitude must be between -180 and 180.',
    );
  }

  const { year, month, day } = parseIsoDate(input.date);
  const timeKnown = typeof input.time === 'string' && input.time.trim().length > 0;
  const { hour, minute, second } = timeKnown
    ? parseTimeString(input.time!)
    : { hour: 12, minute: 0, second: 0 };

  const tzRes = resolveCivilTimeToUtc(
    { year, month, day, hour, minute, second },
    input.timezone,
  );

  const useTrueSolarTime = input.useTrueSolarTime ?? true;
  const solar = computeTrueSolarTime(
    tzRes.utcMs,
    input.longitude,
    useTrueSolarTime,
    tzRes.standardOffsetMinutes,
  );

  const lateZiRule = input.lateZiRule ?? 'next_day';
  const shichen = resolveLateZiAndShichen(solar.solarParts, lateZiRule);

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const normalizedInputTime = `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;

  return {
    input_date: input.date.trim(),
    input_time: normalizedInputTime,
    time_known: timeKnown,
    iana_tz: tzRes.resolvedTz,
    utc_iso: tzRes.utcIso,
    utc_ms: tzRes.utcMs,
    utc_offset_minutes: tzRes.utcOffsetMinutes,
    standard_offset_minutes: tzRes.standardOffsetMinutes,
    dst_applied: tzRes.dstApplied,
    use_true_solar_time: solar.useTrueSolarTime,
    longitude_offset_minutes: solar.longitudeOffsetMinutes,
    equation_of_time_minutes: solar.equationOfTimeMinutes,
    true_solar_time_local: solar.solarTimeLocalIso,
    solar_parts: solar.solarParts,
    shichen_index: shichen.shichenIndex,
    iztro_time_index: shichen.iztroTimeIndex,
    shichen_en: shichen.branchEn,
    shichen_zh: shichen.branchZh,
    is_late_zi: shichen.isLateZi,
    late_zi_rule_applied: shichen.lateZiRuleApplied,
    effective_eastern_date: shichen.effectiveDate.iso,
    effective_eastern_year: shichen.effectiveDate.year,
    effective_eastern_month: shichen.effectiveDate.month,
    effective_eastern_day: shichen.effectiveDate.day,
    effective_eastern_hour: shichen.effectiveHour,
    effective_eastern_minute: shichen.effectiveMinute,
    warnings: tzRes.warnings,
  };
}

export {
  POLITICAL_TZ_OVERRIDE,
  SUPPORTED_MIN_YEAR,
  SUPPORTED_MAX_YEAR,
  SolarTimeError,
  resolvePoliticalTimezone,
  assertValidTimezone,
  parseIsoDate,
  parseTimeString,
  getZonedParts,
  getUtcOffsetMinutesAtInstant,
  getUtcOffsetSecondsAtInstant,
  resolveCivilTimeToUtc,
  utcMsToJulianDate,
  calculateEquationOfTimeMinutes,
  computeTrueSolarTime,
  formatCivilDateTime,
  utcMsToCivilParts,
  resolveLateZiAndShichen,
  type CivilDateTimeParts,
  type SolarTimeWarning,
  type TimezoneResolution,
  type TrueSolarTimeResult,
  type LateZiRule,
  type ShichenInfo,
};
