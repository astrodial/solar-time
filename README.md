# `@astrodial/solar-time`

> Zero-dependency TypeScript/JavaScript engine for **global 1900–2100 historical DST**, **political timezone overrides**, **astronomical Equation of Time (True Solar Time)**, and **Chinese late Zi hour (23:00–23:59)** calibration. Compatible with Node.js LTS, Browsers, Deno, Bun, and Cloudflare Workers.

## Why `@astrodial/solar-time`?

Most astrology, BaZi, Zi Wei Dou Shu, solar photography, and prayer-time apps break on historical birthdays because they apply *today's* UTC offset instead of the *historical* DST offset active on the birth date, or forget the astronomical Equation of Time (up to ±16.4 minutes) and political timezone rules (e.g., Xinjiang using Beijing Time `UTC+8` while sitting near `87.6°E`).

`@astrodial/solar-time` enforces the exact conversion pipeline with **zero runtime dependencies**:

```text
Local Civil Clock → Political TZ Override → Historical IANA DST (1900–2100) → Absolute UTC → Longitude Offset + Equation of Time → True Solar Time & Shichen
```

## Features

- **0 runtime dependencies** (`< 10 KB` pure Web Standard JS/TS).
- **1900–2100 Historical DST** for Americas, Europe, Oceania, Taiwan (1945–1979), Hong Kong (1941–1979), and Mainland China (1986–1991).
- **DST Gap & Ambiguity Handling**: automatically adjusts spring-forward gaps (`DST_GAP_ADJUSTED`) and selects earlier instant on fall-back overlaps (`DST_AMBIGUOUS_EARLIER_USED`).
- **Political Timezone Overrides**: maps `Asia/Urumqi` and `Asia/Kashgar` to `Asia/Shanghai` (UTC+8) before applying true longitude offset.
- **Astronomical Equation of Time**: Meeus/NOAA solar orbital formulation accurate to `< 5 seconds` across 1900–2100.
- **Late Zi Hour (`23:00–23:59`)**: supports both `next_day` (default) and `same_day` rollover rules for BaZi and Zi Wei Dou Shu.

## Install

```bash
npm install @astrodial/solar-time
```

## Quick Start

```ts
import { calibrateSolarTime } from '@astrodial/solar-time';

const result = calibrateSolarTime({
  date: '1985-07-04',
  time: '14:30',
  latitude: 40.7128,
  longitude: -74.006,
  timezone: 'America/New_York',
});

console.log(result);
// {
//   iana_tz: 'America/New_York',
//   utc_iso: '1985-07-04T18:30:00Z',
//   utc_offset_minutes: -240,
//   dst_applied: true,
//   equation_of_time_minutes: -4.25,
//   true_solar_time_local: '1985-07-04T13:29:43',
//   ...
// }
```

## Need Full Western + BaZi + Zi Wei Charts, Synastry, Transits & Void-of-Course Moon?

`@astrodial/solar-time` is the MIT-licensed foundation of **AstroDial** — an AI-ready, token-optimized cross-cultural astrology & electional cosmic calendar engine:

- **Official Website & Interactive Playground**: [astrodial.app](https://astrodial.app?utm_source=github&utm_medium=readme&utm_campaign=v21_launch)
- **Free API Key (1,000 calls/month, no credit card)**: [astrodial.app/free-key](https://astrodial.app/free-key?utm_source=github&utm_medium=readme&utm_campaign=v21_launch)
- **AI Agents & MCP (Pay-Per-Event)**: Apify Store Remote MCP (`astrodial-mcp`)
- **REST API (Monthly Subscription)**: RapidAPI Hub (`AstroDial Astrology API`)
- **Free n8n / Claude / Dify Templates**: [github.com/astrodial/astrodial-templates](https://github.com/astrodial/astrodial-templates)
- *Need a self-hosted commercial source license for the full engine? Contact `astrodial.hq@gmail.com` or open an inquiry via [GitHub Issues](https://github.com/astrodial/solar-time/issues).*

## License

MIT
