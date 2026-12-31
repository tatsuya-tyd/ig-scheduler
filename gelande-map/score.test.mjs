import { describe, it, expect } from "vitest";
import S from "./score.js";
import RESORTS from "./data.js";
import STATUS from "./status.js";

const D = "2027-01-03";
function hourly(over = {}) {
  const time = [];
  for (let d = -5; d <= 1; d++) for (let h = 0; h < 24; h++) time.push(`${S.addDays(D, d)}T${String(h).padStart(2, "0")}:00`);
  const base = { temperature_2m: -5, wind_gusts_10m: 5, rain: 0, snowfall: 0, cloud_cover: 50, snow_depth: 0.4, ...over };
  return { time, ...Object.fromEntries(Object.entries(base).map(([k, v]) => [k, time.map(() => v)])) };
}
const r = { base: 1200, top: 1800 };
const st = { state: "partial", at: "2027-01-02", depth: 60, run: 3, total: 6 };

describe("score", () => {
  it("雨と強風で下がり、新雪で上がる", () => {
    const base = S.score(r, st, hourly(), D).total;
    expect(S.score(r, st, hourly({ rain: 1 }), D).total).toBeLessThan(base);
    expect(S.score(r, st, hourly({ wind_gusts_10m: 22 }), D).total).toBeLessThan(base);
    expect(S.score(r, st, hourly({ snowfall: 0.5 }), D).total).toBeGreaterThan(base);
  });
  it("48時間の新雪は当日9時までの48時間だけを数える", () => {
    expect(S.dayWeather(hourly({ snowfall: 1 }), D).fresh48).toBe(48);
  });
  it("未オープンは30点が上限", () => {
    expect(S.score(r, { ...st, state: "unopened", depth: 200 }, hourly({ snowfall: 1 }), D).total).toBeLessThanOrEqual(30);
  });
  it("予報が無ければ暫定、積雪も無ければ点を出さない", () => {
    expect(S.score(r, st, null, D).provisional).toBe(true);
    expect(S.score(r, { state: "unknown" }, null, D).total).toBeNull();
  });
  it("発表日より後の降雪だけを半分にして足す", () => {
    expect(S.expectedDepth(st, hourly({ snowfall: 1 }), D)).toBe(60 + 9 * 0.5);
  });
});

describe("データ", () => {
  it("全ゲレンデに状況があり、座標が関東の範囲に入る", () => {
    expect(Object.keys(STATUS.items).sort()).toEqual(RESORTS.map((x) => x.id).sort());
    for (const x of RESORTS) { expect(x.lat).toBeGreaterThan(35.5); expect(x.lat).toBeLessThan(37.1); expect(x.lng).toBeGreaterThan(138.3); expect(x.lng).toBeLessThan(140); }
  });
});
