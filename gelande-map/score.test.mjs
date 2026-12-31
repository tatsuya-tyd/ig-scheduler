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
  it("営業未確認は一部営業より低くなる", () => {
    expect(S.score(r, { ...st, state: "unknown", run: undefined, total: undefined }, hourly(), D).total).toBeLessThan(S.score(r, st, hourly(), D).total);
  });
  it("発表日より後の降雪だけを半分にして足す", () => {
    expect(S.expectedDepth(st, hourly({ snowfall: 1 }), D)).toBe(60 + 9 * 0.5);
  });
});

describe("powder", () => {
  it("夜間17時間の降雪量・気温・雨で段階が決まる", () => {
    expect(S.powder(hourly({ snowfall: 1 }), D)).toMatchObject({ cm: 17, level: 1 });
    expect(S.powder(hourly({ snowfall: 2 }), D).level).toBe(2);
    expect(S.powder(hourly({ snowfall: 2, temperature_2m: 0 }), D).level).toBe(0);
    expect(S.powder(hourly({ snowfall: 2, rain: 0.2 }), D).level).toBe(0);
    expect(S.powder(hourly({ snowfall: 0.3 }), D).level).toBe(0);
  });
  it("未オープンには出さず、告知されたオープン日からは出す", () => {
    const u = { state: "unopened", at: "2027-01-01" }, h = hourly({ snowfall: 2 });
    expect(S.score(r, u, h, D).powder).toBeNull();
    expect(S.score(r, { ...u, opens: D }, h, D).powder.level).toBe(2);
  });
});

describe("データ", () => {
  it("全ゲレンデに状況があり、座標が範囲内で、id が重複しない", () => {
    expect(Object.keys(STATUS.items).sort()).toEqual(RESORTS.map((x) => x.id).sort());
    expect(new Set(RESORTS.map((x) => x.id)).size).toBe(RESORTS.length);
    for (const x of RESORTS) { expect(x.lat).toBeGreaterThan(35.8); expect(x.lat).toBeLessThan(37.4); expect(x.lng).toBeGreaterThan(137.7); expect(x.lng).toBeLessThan(140); }
  });
});
