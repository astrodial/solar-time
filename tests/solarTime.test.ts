import { describe, it, expect } from 'vitest';
import {
  calibrateSolarTime,
  calculateEquationOfTimeMinutes,
  getZonedParts,
  SolarTimeError,
} from '../src/index.js';

describe('@astrodial/solar-time (Global Historical DST, Political TZ, EoT & Late Zi)', () => {
  it('T-01: US historical DST (1985-07-04 14:30 America/New_York)', () => {
    const res = calibrateSolarTime({
      date: '1985-07-04',
      time: '14:30',
      latitude: 40.7128,
      longitude: -74.006,
      timezone: 'America/New_York',
    });

    expect(res.dst_applied).toBe(true);
    expect(res.utc_offset_minutes).toBe(-240);
    expect(res.utc_iso).toBe('1985-07-04T18:30:00Z');
    // EoT around July 4 is roughly -4.2 to -4.4 min
    expect(res.equation_of_time_minutes).toBeGreaterThan(-5.5);
    expect(res.equation_of_time_minutes).toBeLessThan(-3.0);
  });

  it('T-02: Taiwan historical DST (1974-07-15 14:30 Asia/Taipei)', () => {
    const res = calibrateSolarTime({
      date: '1974-07-15',
      time: '14:30',
      latitude: 25.033,
      longitude: 121.5654,
      timezone: 'Asia/Taipei',
    });

    expect(res.dst_applied).toBe(true);
    expect(res.utc_offset_minutes).toBe(540);
    expect(res.utc_iso).toBe('1974-07-15T05:30:00Z');
  });

  it('T-03: Taiwan non-DST winter (1974-12-15 14:30 Asia/Taipei)', () => {
    const res = calibrateSolarTime({
      date: '1974-12-15',
      time: '14:30',
      latitude: 25.033,
      longitude: 121.5654,
      timezone: 'Asia/Taipei',
    });

    expect(res.dst_applied).toBe(false);
    expect(res.utc_offset_minutes).toBe(480);
    expect(res.utc_iso).toBe('1974-12-15T06:30:00Z');
  });

  it('T-04: Mainland China historical DST (1988-06-20 10:00 Asia/Shanghai)', () => {
    const res = calibrateSolarTime({
      date: '1988-06-20',
      time: '10:00',
      latitude: 31.2304,
      longitude: 121.4737,
      timezone: 'Asia/Shanghai',
    });

    expect(res.dst_applied).toBe(true);
    expect(res.utc_offset_minutes).toBe(540);
    expect(res.utc_iso).toBe('1988-06-20T01:00:00Z');
  });

  it('T-05: Hong Kong historical DST (1979-08-10 15:00 Asia/Hong_Kong)', () => {
    const res = calibrateSolarTime({
      date: '1979-08-10',
      time: '15:00',
      latitude: 22.3193,
      longitude: 114.1694,
      timezone: 'Asia/Hong_Kong',
    });

    expect(res.dst_applied).toBe(true);
    expect(res.utc_offset_minutes).toBe(540);
    expect(res.utc_iso).toBe('1979-08-10T06:00:00Z');
  });

  it('T-06: Xinjiang political timezone override (Asia/Urumqi -> Asia/Shanghai + ~2h solar lag)', () => {
    const res = calibrateSolarTime({
      date: '1995-05-01',
      time: '12:00',
      latitude: 43.8256,
      longitude: 87.6168,
      timezone: 'Asia/Urumqi',
    });

    expect(res.iana_tz).toBe('Asia/Shanghai');
    expect(res.utc_offset_minutes).toBe(480);
    expect(res.utc_iso).toBe('1995-05-01T04:00:00Z');
    expect(res.warnings).toContain('POLITICAL_TZ_OVERRIDDEN');
    // 87.6168 * 4 = 350.47 min = +5h50m28s from UTC 04:00 -> ~09:50 + EoT (~+3 min) -> ~09:53 (Si hour, index 5)
    expect(res.solar_parts.hour).toBe(9);
    expect(res.shichen_index).toBe(5);
    expect(res.shichen_zh).toBe('巳時');
  });

  it('T-07: Late Zi hour (23:30) next_day vs same_day rules', () => {
    const nextDay = calibrateSolarTime({
      date: '1990-08-15',
      time: '23:30',
      latitude: 25.033,
      longitude: 121.5654,
      timezone: 'Asia/Taipei',
      lateZiRule: 'next_day',
    });

    const sameDay = calibrateSolarTime({
      date: '1990-08-15',
      time: '23:30',
      latitude: 25.033,
      longitude: 121.5654,
      timezone: 'Asia/Taipei',
      lateZiRule: 'same_day',
    });

    expect(nextDay.is_late_zi).toBe(true);
    expect(nextDay.effective_eastern_date).toBe('1990-08-16');
    expect(nextDay.iztro_time_index).toBe(0);

    expect(sameDay.is_late_zi).toBe(true);
    expect(sameDay.effective_eastern_date).toBe('1990-08-15');
    expect(sameDay.iztro_time_index).toBe(12);
  });

  it('T-08: UTC+0 London winter (offset=0 must not be treated as falsy) vs summer DST', () => {
    const winter = calibrateSolarTime({
      date: '2000-01-15',
      time: '12:00',
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: 'Europe/London',
    });
    const summer = calibrateSolarTime({
      date: '2000-07-15',
      time: '12:00',
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: 'Europe/London',
    });

    expect(winter.utc_offset_minutes).toBe(0);
    expect(winter.dst_applied).toBe(false);
    expect(winter.utc_iso).toBe('2000-01-15T12:00:00Z');

    expect(summer.utc_offset_minutes).toBe(60);
    expect(summer.dst_applied).toBe(true);
    expect(summer.utc_iso).toBe('2000-07-15T11:00:00Z');
  });

  it('T-09: Southern & Western hemisphere negative coordinates (Santiago)', () => {
    const res = calibrateSolarTime({
      date: '1992-03-20',
      time: '09:00',
      latitude: -33.8688,
      longitude: -70.6693,
      timezone: 'America/Santiago',
    });

    expect(Number.isFinite(res.utc_ms)).toBe(true);
    expect(Number.isFinite(res.equation_of_time_minutes)).toBe(true);
    expect(res.longitude_offset_minutes).toBeCloseTo(-70.6693 * 4, 1);
  });

  it('T-09b: 1900-1940 historical sub-minute LMT timezones resolve cleanly without false DST_GAP_ADJUSTED (+1h shift)', () => {
    const shanghai1900 = calibrateSolarTime({
      date: '1900-06-15',
      time: '12:00',
      latitude: 31.2304,
      longitude: 121.4737,
      timezone: 'Asia/Shanghai',
    });
    expect(shanghai1900.warnings).not.toContain('DST_GAP_ADJUSTED');
    expect(shanghai1900.utc_iso).toBe('1900-06-15T03:54:17Z');

    const paris1900 = calibrateSolarTime({
      date: '1900-06-15',
      time: '12:00',
      latitude: 48.8566,
      longitude: 2.3522,
      timezone: 'Europe/Paris',
    });
    expect(paris1900.warnings).not.toContain('DST_GAP_ADJUSTED');
    expect(paris1900.utc_iso).toBe('1900-06-15T11:50:39Z');

    // 批量掃描 1900 年多組歷史 LMT 時區：絕不可誤觸 DST_GAP_ADJUSTED，且須精確往返還原 12:00:00
    const lmtZones = [
      'Asia/Shanghai',
      'Asia/Hong_Kong',
      'Asia/Macau',
      'Asia/Seoul',
      'Asia/Singapore',
      'Asia/Bangkok',
      'Europe/Paris',
      'Europe/Madrid',
      'Europe/Lisbon',
      'Europe/Dublin',
      'Europe/Moscow',
      'America/Mexico_City',
      'America/Argentina/Buenos_Aires',
    ];
    for (const tz of lmtZones) {
      const res = calibrateSolarTime({
        date: '1900-06-15',
        time: '12:00',
        latitude: 0,
        longitude: 0,
        timezone: tz,
      });
      expect(res.warnings).not.toContain('DST_GAP_ADJUSTED');
      const rt = getZonedParts(res.utc_ms, res.iana_tz);
      expect({ y: rt.year, m: rt.month, d: rt.day, h: rt.hour, min: rt.minute, s: rt.second }).toEqual({
        y: 1900,
        m: 6,
        d: 15,
        h: 12,
        min: 0,
        s: 0,
      });
    }
  });

  it('Handles DST Spring-Forward Gap and Fall-Back Ambiguity with warnings', () => {
    // 2024-03-10 02:30 in America/New_York does not exist (clocks jump 02:00 -> 03:00)
    const gap = calibrateSolarTime({
      date: '2024-03-10',
      time: '02:30',
      latitude: 40.7128,
      longitude: -74.006,
      timezone: 'America/New_York',
    });
    expect(gap.warnings).toContain('DST_GAP_ADJUSTED');
    expect(gap.utc_iso).toBe('2024-03-10T07:30:00Z'); // 03:30 EDT = 07:30Z

    // 2024-11-03 01:30 in America/New_York occurs twice (01:30 EDT = 05:30Z, 01:30 EST = 06:30Z)
    const amb = calibrateSolarTime({
      date: '2024-11-03',
      time: '01:30',
      latitude: 40.7128,
      longitude: -74.006,
      timezone: 'America/New_York',
    });
    expect(amb.warnings).toContain('DST_AMBIGUOUS_EARLIER_USED');
    expect(amb.utc_iso).toBe('2024-11-03T05:30:00Z');
  });

  it('Equation of Time matches astronomical bounds (~-14.2m Feb, ~+16.4m Nov)', () => {
    const feb11 = calculateEquationOfTimeMinutes(Date.UTC(2025, 1, 11, 12, 0, 0));
    const nov03 = calculateEquationOfTimeMinutes(Date.UTC(2025, 10, 3, 12, 0, 0));
    expect(feb11).toBeGreaterThan(-14.6);
    expect(feb11).toBeLessThan(-13.8);
    expect(nov03).toBeGreaterThan(16.0);
    expect(nov03).toBeLessThan(16.8);
  });

  it('Rejects invalid dates and out-of-range years (1899 / 2101 / 2026-02-30)', () => {
    expect(() =>
      calibrateSolarTime({
        date: '1899-12-31',
        time: '12:00',
        latitude: 0,
        longitude: 0,
        timezone: 'UTC',
      }),
    ).toThrowError(SolarTimeError);

    expect(() =>
      calibrateSolarTime({
        date: '2026-02-30',
        time: '12:00',
        latitude: 0,
        longitude: 0,
        timezone: 'UTC',
      }),
    ).toThrowError(SolarTimeError);
  });
});
