// スコアとタグの計算（画面から独立。score.test.mjs でテスト）
(function (root) {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  // 折れ線補間: pts=[[x,y],...]
  const curve = (x, pts) => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [a, ya] = pts[i - 1], [b, yb] = pts[i];
      if (x <= b) return ya + ((yb - ya) * (x - a)) / (b - a);
    }
    return pts[pts.length - 1][1];
  };
  const addDays = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

  // Open-Meteo の hourly（日本時間の文字列）から、その日に必要な値をまとめる
  function dayWeather(h, date) {
    if (!h || !h.time) return null;
    const day = [], fresh = [], from = addDays(date, -2) + "T09:00", to = date + "T09:00";
    h.time.forEach((t, i) => {
      if (t > from && t <= to) fresh.push(i);
      if (t >= date + "T08:00" && t <= date + "T16:00") day.push(i);
    });
    const pick = (ix, k) => ix.map((i) => h[k] && h[k][i]).filter((v) => typeof v === "number");
    const sum = (a) => a.reduce((x, y) => x + y, 0), avg = (a) => (a.length ? sum(a) / a.length : null), max = (a) => (a.length ? Math.max(...a) : null);
    const temps = pick(day, "temperature_2m");
    if (!temps.length) return null;
    const noon = h.time.indexOf(date + "T12:00"), md = h.snow_depth && h.snow_depth[noon];
    return { temp: avg(temps), gust: max(pick(day, "wind_gusts_10m")), rain: sum(pick(day, "rain")), snowDay: sum(pick(day, "snowfall")),
      cloud: avg(pick(day, "cloud_cover")), fresh48: fresh.length >= 40 ? sum(pick(fresh, "snowfall")) : null, modelDepth: typeof md === "number" ? md * 100 : null };
  }

  // パウダー期待: リフトが止まってから翌朝までに積もり、荒らされていない雪の量で判定する。
  // 前日16時〜当日9時の降雪。降っている間の平均気温が-2℃以下、かつ雨なしが条件
  function powder(h, date) {
    if (!h || !h.time) return null;
    const from = addDays(date, -1) + "T16:00", to = date + "T09:00";
    let cm = 0, tw = 0, rain = 0;
    h.time.forEach((t, i) => {
      if (t <= from || t > to) return;
      const s = h.snowfall[i] || 0; cm += s; tw += s * (h.temperature_2m[i] ?? 0); rain += h.rain[i] || 0;
    });
    const temp = cm ? tw / cm : null, ok = cm >= 10 && temp <= -2 && rain < 0.5;
    return { cm: Math.round(cm), temp, level: ok ? (cm >= 20 ? 2 : 1) : 0 };
  }

  // 公式積雪に、発表日の翌日0時〜当日9時の予想降雪を半分に圧縮して足す（雪は沈むため）
  function expectedDepth(st, h, date) {
    if (!st || st.depth == null) return null;
    const from = addDays(st.at.slice(0, 10), 1) + "T00:00", to = date + "T09:00";
    let add = 0;
    if (h && h.time) h.time.forEach((t, i) => { if (t > from && t <= to) add += (h.snowfall && h.snowfall[i]) || 0; });
    return st.depth + add * 0.5;
  }

  const WEIGHTS = { snow: 30, fresh: 20, weather: 25, open: 15, place: 10 };
  const LABELS = { snow: "積雪", fresh: "新雪", weather: "当日の天気", open: "営業状況", place: "標高" };

  function score(resort, st, h, date) {
const w = dayWeather(h, date), parts = {};
    const official = expectedDepth(st, h, date);
    const depth = official != null ? official : w ? w.modelDepth : null;
    if (depth != null) parts.snow = curve(depth, [[0, 0], [30, 0.4], [60, 0.7], [100, 0.9], [150, 1]]);
    if (w) {
      if (w.fresh48 != null) parts.fresh = clamp(w.fresh48 / 25);
      const wind = w.gust == null ? 1 : curve(w.gust, [[8, 1], [14, 0.6], [20, 0.15], [25, 0]]);
      const rain = curve(w.rain, [[0, 1], [1, 0.6], [5, 0.1], [10, 0]]);
      const temp = curve(w.temp, [[-18, 0.6], [-10, 1], [-1, 1], [4, 0.6], [8, 0.3]]);
      parts.weather = wind * rain * temp;
    }
    // 未オープンでも、告知されたオープン日以降は営業しているものとして扱う
    const state = st && st.state === "unopened" && st.opens && date >= st.opens ? "partial" : (st && st.state) || "unknown";
    if (state === "unopened") parts.open = 0;
    else if (state === "unknown") parts.open = 0.2; // 営業を確認できない所が上位に出ないようにする
    else parts.open = st.run != null && st.total ? 0.3 + 0.7 * (st.run / st.total) : state === "open" ? 1 : 0.5;
    const elev = resort.top && resort.base ? (resort.top + resort.base) / 2 : resort.elev || null;
    if (elev) parts.place = curve(elev, [[800, 0.2], [1400, 0.7], [1800, 1]]);
    // 積雪も予報も無いなら点は出さない
    if (parts.snow == null && parts.weather == null) return { total: null, parts, state, powder: null, w, depth };
    let sw = 0, sv = 0;
    for (const k in parts) { sw += WEIGHTS[k]; sv += WEIGHTS[k] * parts[k]; }
    let total = Math.round((sv / sw) * 100);
    if (state === "unopened") total = Math.min(total, 30);
    const p = state === "unopened" ? null : powder(h, date);
    return { total, parts, w, depth, state, powder: p && p.level ? p : null, provisional: parts.weather == null || parts.snow == null || official == null || state === "unknown" };
  }

  // フィルター用タグ: 2=◎ 1=○ 0=該当なし。[段階, 根拠]
  function tags(r) {
    const s = r.style || {}, L = r.lifts || {};
    const wideHits = [r.courses >= 12 && `${r.courses}コース`, r.vertical >= 600 && `標高差${r.vertical}m`, r.longest >= 3000 && `最長${r.longest / 1000}km`].filter(Boolean);
    const fast = ["ゴンドラ", "ロープウェイ", "クワッド"].filter((k) => L[k]);
    const n = fast.reduce((a, k) => a + L[k], 0);
    return {
      carve: s.carve || [0, ""], trick: s.trick || [0, ""],
      wide: [Math.min(2, wideHits.length), wideHits.join("・")],
      fast: [Math.min(2, n), fast.map((k) => `${k}${L[k]}基`).join("・")],
      empty: s.empty ? [1, "人気ランキング上位に見当たらないことからの推定。混雑の実測ではない"] : [0, ""],
    };
  }
  const km = (a, b) => {
    const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  // 予報の取得URLと、アメダスの整形（画面と fetch-weather.mjs で共用）
  function weatherUrl(rs) {
    const elev = (r) => (r.top ? Math.round((r.top + r.base) / 2) : r.elev);
    return "https://api.open-meteo.com/v1/forecast?" + new URLSearchParams({ latitude: rs.map((r) => r.lat).join(), longitude: rs.map((r) => r.lng).join(), hourly: "temperature_2m,rain,snowfall,snow_depth,cloud_cover,wind_gusts_10m", wind_speed_unit: "ms", timezone: "Asia/Tokyo", past_days: "5", forecast_days: "7", elevation: rs.map((r) => elev(r) || "nan").join() });
  }
  async function fetchWeather(rs) {
    const get = (u) => fetch(u, { signal: AbortSignal.timeout(20000) });
    let res = await get(weatherUrl(rs));
    if (res.status === 400) res = await get(weatherUrl(rs).replace(/&elevation=[^&]*/, "")); // 標高指定が通らない場合
    if (!res.ok) throw new Error("予報 HTTP " + res.status);
    return (await res.json()).map(({ hourly }) => {
      for (const k in hourly) if (k !== "time") hourly[k] = hourly[k].map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v));
      return hourly;
    });
  }
  async function fetchAmedas() {
    const B = "https://www.jma.go.jp/bosai/amedas/", get = async (u, t) => { const r = await fetch(B + u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error("アメダス HTTP " + r.status); return t ? r.text() : r.json(); };
    const [now, table] = await Promise.all([get("data/latest_time.txt", 1), get("const/amedastable.json")]);
    const hour = now.trim().slice(0, 13), obs = await get(`data/map/${hour.replace(/\D/g, "")}0000.json`);
    const list = Object.entries(obs).filter(([id, o]) => o.snow && o.snow[0] != null && o.snow[1] === 0 && table[id])
      .map(([id, o]) => { const a = table[id]; return { name: a.kjName, alt: a.alt, snow: o.snow[0], lat: a.lat[0] + a.lat[1] / 60, lng: a.lon[0] + a.lon[1] / 60 }; })
      .filter((x) => x.lat > 35.7 && x.lat < 37.5 && x.lng > 137.5 && x.lng < 140.3);
    return { at: `${+hour.slice(5, 7)}/${+hour.slice(8, 10)} ${+hour.slice(11)}時`, list };
  }
  const API = { fetchWeather, fetchAmedas, powder, score, tags, dayWeather, expectedDepth, addDays, km, WEIGHTS, LABELS };
  if (typeof module !== "undefined") module.exports = API; else root.Score = API;
})(this);
