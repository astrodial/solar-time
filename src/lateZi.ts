import type { CivilDateTimeParts } from './timezone.js';

export type LateZiRule = 'next_day' | 'same_day';

export interface ShichenInfo {
  /** 0 = Zi (23:00-00:59), 1 = Chou (01:00-02:59), ..., 11 = Hai (21:00-22:59) */
  shichenIndex: number;
  /** 0 = Early Zi (00:00-00:59), 1..11 = Chou..Hai, 12 = Late Zi (23:00-23:59) for iztro */
  iztroTimeIndex: number;
  branchEn: string;
  branchZh: string;
  isLateZi: boolean;
  lateZiRuleApplied: LateZiRule;
  /** Effective calendar date for Eastern chart calculation (advanced +1 day when late Zi + next_day) */
  effectiveDate: {
    year: number;
    month: number;
    day: number;
    iso: string;
  };
  effectiveHour: number;
  effectiveMinute: number;
}

const SHICHEN_BRANCHES: ReadonlyArray<{ en: string; zh: string }> = [
  { en: 'Zi (Rat)', zh: '子時' },
  { en: 'Chou (Ox)', zh: '丑時' },
  { en: 'Yin (Tiger)', zh: '寅時' },
  { en: 'Mao (Rabbit)', zh: '卯時' },
  { en: 'Chen (Dragon)', zh: '辰時' },
  { en: 'Si (Snake)', zh: '巳時' },
  { en: 'Wu (Horse)', zh: '午時' },
  { en: 'Wei (Goat)', zh: '未時' },
  { en: 'Shen (Monkey)', zh: '申時' },
  { en: 'You (Rooster)', zh: '酉時' },
  { en: 'Xu (Dog)', zh: '戌時' },
  { en: 'Hai (Pig)', zh: '亥時' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function resolveLateZiAndShichen(
  solarParts: CivilDateTimeParts,
  lateZiRule: LateZiRule = 'next_day',
): ShichenInfo {
  const { year, month, day, hour, minute } = solarParts;
  const isLateZi = hour === 23;
  const shichenIndex = Math.floor(((hour + 1) % 24) / 2);
  const branch = SHICHEN_BRANCHES[shichenIndex]!;

  let effYear = year;
  let effMonth = month;
  let effDay = day;
  let iztroTimeIndex = shichenIndex;
  let effectiveHour = hour;

  if (isLateZi) {
    if (lateZiRule === 'next_day') {
      const next = new Date(Date.UTC(year, month - 1, day + 1));
      effYear = next.getUTCFullYear();
      effMonth = next.getUTCMonth() + 1;
      effDay = next.getUTCDate();
      iztroTimeIndex = 0; // Early Zi of next day
      effectiveHour = 0;
    } else {
      iztroTimeIndex = 12; // Late Zi of same day
      effectiveHour = 23;
    }
  }

  return {
    shichenIndex,
    iztroTimeIndex,
    branchEn: branch.en,
    branchZh: branch.zh,
    isLateZi,
    lateZiRuleApplied: lateZiRule,
    effectiveDate: {
      year: effYear,
      month: effMonth,
      day: effDay,
      iso: `${effYear}-${pad2(effMonth)}-${pad2(effDay)}`,
    },
    effectiveHour,
    effectiveMinute: minute,
  };
}
