{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const yen = (n) => n.toLocaleString("ja-JP") + "円";
const JST = (o = 0) => new Date(Date.now() + 9 * 3600e3 + o * 864e5).toISOString().slice(0, 10); // 日本時間の日付
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const DOW = "日月火水木金土";
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const FILTERS = { carve: "カービング向き", trick: "グラトリ向き", wide: "広い", fast: "リフトが速い", empty: "空いてそう（推定）" };
const ORIGINS = { 東京駅: [35.681, 139.767], 新宿駅: [35.69, 139.7], 横浜駅: [35.466, 139.622], 大宮駅: [35.906, 139.624], 千葉駅: [35.613, 140.113], 高崎駅: [36.322, 139.013], 宇都宮駅: [36.559, 139.898] };
const STATE = { open: "営業中", partial: "一部営業", unopened: "未オープン", unknown: "営業状況 未確認" };
const saved = store.get("gm-prefs") || {};
const S = { date: JST(), on: new Set(saved.on || []), ski: !!saved.ski, sort: saved.sort || "score", origin: ORIGINS[saved.origin] ? saved.origin : "東京駅", sel: null, wx: {}, amedas: null };
const st = (r) => STATUS.items[r.id];
const T = Object.fromEntries(RESORTS.map((r) => [r.id, Score.tags(r)]));
const calc = (r, d = S.date) => Score.score(r, st(r), S.wx[r.id], d);
const dist = (r) => { const [lat, lng] = ORIGINS[S.origin]; return Score.km({ lat, lng }, r); };
// 平日/土日祝の料金。祝日は判定せず曜日だけ、年末年始は特定日あつかい
const priceKind = (d) => (/-12-(29|30|31)$|-01-0[1-3]$/.test(d) ? 2 : [0, 6].includes(dow(d)) ? 1 : 0);
const priceOf = (r) => { const p = r.price, k = priceKind(S.date); return p[k] ?? (k === 2 ? p[1] : null); };
const band = (n) => (n == null ? "b0" : n >= 70 ? "b4" : n >= 55 ? "b3" : n >= 40 ? "b2" : "b1");
const shade = (s, n) => (s.state === "unopened" || s.state === "unknown" ? "b0" : band(n));
const mark = (n) => (n === 2 ? "◎" : "○");
const old = (s) => (s === "26-27" ? "" : `<span class="old">${s ? "昨季の情報" : "時期不明・要確認"}</span>`);
const asOf = (s) => (s.at ? `${md(s.at)}${s.at.length > 10 ? " " + s.at.slice(11) : ""}時点・${s.src}` : "");
const stale = (s) => s.at && (Date.parse(JST()) - Date.parse(s.at.slice(0, 10))) / 864e5 >= 3;
const save = () => store.set("gm-prefs", { on: [...S.on], ski: S.ski, sort: S.sort, origin: S.origin });

const visible = () => RESORTS.filter((r) => (S.ski || r.board) && [...S.on].every((k) => T[r.id][k][0] > 0));
function sorted(rows) {
  const v = { score: (x) => -(x.c.total ?? -1), snow: (x) => -(st(x.r).depth ?? -1), price: (x) => priceOf(x.r) ?? 1e9, dist: (x) => dist(x.r) }[S.sort];
  return rows.sort((a, b) => v(a) - v(b));
}

function render() {
  $("#days").innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = JST(i); return `<button data-d="${d}" aria-pressed="${d === S.date}">${i === 0 ? "今日" : i === 1 ? "明日" : md(d)}<br>${i < 2 ? md(d) : ""}(${DOW[dow(d)]})</button>`; }).join("");
  $("#filters").innerHTML = Object.entries(FILTERS).map(([k, l]) => `<button data-f="${k}" aria-pressed="${S.on.has(k)}">${l}</button>`).join("") + `<button data-f="ski" aria-pressed="${S.ski}">スノボ不可も表示</button>`;
  const rows = sorted(visible().map((r) => ({ r, c: calc(r) }))), ids = new Set(rows.map((x) => x.r.id));
  const byId = Object.fromEntries(rows.map((x) => [x.r.id, x.c]));
  $("#pins").innerHTML = RESORTS.filter((r) => S.ski || r.board).map((r) => {
    const c = byId[r.id] || calc(r), s = st(r), n = c.total, cm = s.depth != null ? `${s.depth}cm` : r.indoor ? "" : "積雪?";
    return `<button class="pin${ids.has(r.id) ? "" : " dim"}${S.sel === r.id ? " on" : ""}" style="left:${r.pos[0]}%;top:${r.pos[1]}%" data-id="${r.id}" aria-label="${esc(r.name)} ${n == null ? "スコアなし" : n + "点"} ${cm}"><span class="dot ${shade(s, n)}"><b>${r.indoor ? "屋内" : n ?? "–"}</b>${cm ? `<small>${cm}</small>` : ""}</span><span class="nm">${esc(r.short || r.name)}</span></button>`;
  }).join("");
  $("#count").textContent = `${rows.length}件`;
  $("#list").innerHTML = rows.map(({ r, c }) => {
    const s = st(r), t = T[r.id], p = priceOf(r);
    const facts = [r.indoor ? "屋内人工雪" : s.depth != null ? `積雪${s.depth}cm（${md(s.at)}）` : "積雪 未確認", p ? yen(p) : "料金 未確認", `直線${Math.round(dist(r))}km`];
    return `<li><button data-id="${r.id}"><span class="sc ${c.total == null ? "txt " : ""}${shade(s, c.total)}">${r.indoor ? "屋内" : c.total ?? "データ<br>なし"}</span><span><b>${esc(r.name)}</b> <small>${r.pref}・${STATE[s.state]}${r.board ? "" : "・スノボ不可"}</small></span><small>${facts.join("　")}</small><span class="tags">${Object.keys(FILTERS).filter((k) => t[k][0]).map((k) => `<span>${mark(t[k][0])}${FILTERS[k].replace("（推定）", "")}</span>`).join("")}</span></button></li>`;
  }).join("") || `<li class="empty">条件に合うゲレンデがありません。絞り込みを1つ外してください。</li>`;
  document.body.classList.toggle("open", !!S.sel); $("#detail").hidden = !S.sel;
  if (S.sel) detail(RESORTS.find((r) => r.id === S.sel));
  save();
}

function nearestAmedas(r) {
  if (!S.amedas || r.indoor) return null;
  const a = S.amedas.list.map((x) => ({ ...x, d: Score.km(r, x) })).sort((x, y) => x.d - y.d)[0];
  return a && a.d < 30 ? a : null;
}
function wxWord(w) { return w.rain >= 1 ? "雨" : w.snowDay >= 0.5 ? "雪" : w.cloud < 35 ? "晴れ" : w.cloud < 75 ? "晴れ/曇り" : "曇り"; }

function detail(r) {
  const s = st(r), c = calc(r), t = T[r.id], am = nearestAmedas(r), lifts = Object.entries(r.lifts), row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const parts = Object.entries(c.parts).map(([k, v]) => `<div class="part"><span>${Score.LABELS[k]}</span><i><u style="width:${Math.round(v * 100)}%"></u></i><em>${Math.round(v * Score.WEIGHTS[k])}/${Score.WEIGHTS[k]}</em></div>`).join("");
  const w = c.w, link = (u, l, m) => (u ? `<a class="${m || ""}" href="${esc(u)}" target="_blank" rel="noopener">${l}</a>` : "");
  const prices = ["平日", "土日祝", "特定日"].map((l, i) => (r.price[i] ? `${l} ${yen(r.price[i])}` : "")).filter(Boolean).join("／");
  const week = S.wx[r.id] ? `<h3>1週間のスコアと降雪</h3><div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = JST(i), x = calc(r, d), h = S.wx[r.id]; let sn = 0; h.time.forEach((q, j) => { if (q.slice(0, 10) === d) sn += h.snowfall[j] || 0; }); return `<div class="${d === S.date ? "sel" : ""}">${md(d)}<b>${x.total ?? "–"}</b>${Math.round(sn)}cm</div>`; }).join("")}</div>` : "";
  $("#detail").innerHTML = `<button class="back">閉じる</button>
  <h2>${esc(r.name)}</h2><div class="meta">${r.pref}県 ${r.town}・${S.origin}から直線${Math.round(dist(r))}km</div>
  ${r.board ? "" : `<p class="warn">スキーヤー専用。スノーボードは滑走できません。</p>`}${s.state === "unopened" ? `<p class="warn">まだオープンしていません。${esc(s.note)}。</p>` : ""}
  <div class="hero"><div>${md(S.date)}のスコア<strong>${c.total ?? "–"}<small>${c.total == null ? "" : "点"}</small></strong>${r.indoor ? "屋内のため対象外" : c.total == null ? "データ不足" : c.provisional ? "暫定（一部データなし）" : "100点満点"}</div>
  <div>発表積雪<strong>${s.depth ?? "–"}<small>${s.depth == null ? "" : "cm"}</small></strong>${s.depth == null ? (r.indoor ? "人工雪" : "発表値を確認できず") : esc(asOf(s))}</div></div>
  <div class="acts">${link(r.map, "コースマップ", "main")}${link(r.official, "公式・情報ページ")}${link("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(r.name.replace(/（.*/, "") + (/スキー|スノー/.test(r.name) ? "" : " スキー場")), "Googleマップで開く")}</div>
  <h3>リフト運行（直近の確認分）</h3>
  ${stale(s) && !r.indoor ? `<p class="warn">確認から3日以上たっています。出発前に公式の運行情報を見てください。</p>` : ""}
  <dl>${row("状況", STATE[s.state] + (s.run != null ? `　<b>${s.run}/${s.total}基</b>` : ""))}${s.lifts ? row("動いたリフト", esc(s.lifts)) : ""}${s.note ? row("メモ", esc(s.note)) : ""}${s.at ? row("確認", esc(asOf(s))) : ""}</dl>
  <div class="acts">${link(r.live, "最新の運行情報を見る", "main")}</div>
  <h3>料金と営業</h3>
  <dl>${row("1日券（大人）", (prices || "未確認") + (prices ? old(r.priceSeason) : "") + (r.priceNote ? `<br><span class="meta">${esc(r.priceNote)}</span>` : ""))}
  ${row("駐車場", esc(r.parking) + old(r.parkingSeason) + (r.parkingCap ? `<br><span class="meta">約${r.parkingCap.toLocaleString()}台</span>` : ""))}
  ${row("営業時間", r.hours ? esc(r.hours) + old(r.hoursSeason) : "未確認")}${row("営業期間", r.season ? esc(r.season) : "未確認")}</dl>
  ${parts ? `<h3>スコアの内訳</h3>${parts}` : ""}
  ${w ? `<h3>${md(S.date)}の予報（8〜16時）</h3><dl>${row("天気", wxWord(w))}${row("平均気温", w.temp.toFixed(1) + "℃")}${w.gust != null ? row("最大瞬間風速", `${w.gust.toFixed(0)}m/s${w.gust >= 15 ? "（リフト減速・運休に注意）" : ""}`) : ""}${w.fresh48 != null ? row("朝までの新雪", `48時間で${w.fresh48.toFixed(0)}cm`) : ""}${w.modelDepth != null ? row("積雪の推定", `${w.modelDepth.toFixed(0)}cm（予報モデル・粗い目安）`) : ""}</dl>` : ""}
  ${am ? `<h3>近くの気象庁アメダス</h3><dl>${row(esc(am.name), `積雪 <b>${am.snow}cm</b>（${esc(S.amedas.at)}）<br><span class="meta">${am.d.toFixed(0)}km先・標高${am.alt}m。ゲレンデより低い場所の実測です</span>`)}</dl>` : ""}
  ${week}
  <h3>ゲレンデの特徴</h3>
  <dl>${Object.keys(FILTERS).filter((k) => t[k][0]).map((k) => row(mark(t[k][0]) + FILTERS[k].replace("（推定）", ""), esc(t[k][1]))).join("")}
  ${row("コース", [r.courses && `${r.courses}本`, r.longest && `最長${r.longest.toLocaleString()}m`, r.slope && `最大${r.slope}度`].filter(Boolean).join("・") || "未確認")}
  ${row("標高", r.top ? `${r.base.toLocaleString()}〜${r.top.toLocaleString()}m` : r.vertical ? `標高差${r.vertical}m` : "未確認")}${row("リフト", lifts.map(([k, n]) => `${k}${n}基`).join("・"))}</dl>`;
  $("#detail .back").onclick = back;
}
function open(id) {
  S.sel = id; render();
  $("#detail").scrollTop = 0; $("#detail").focus({ preventScroll: true });
}
function back() { const id = S.sel; S.sel = null; render(); $(`#pins [data-id="${id}"]`)?.focus({ preventScroll: true }); }

/* 操作 */
$("#days").onclick = (e) => { const b = e.target.closest("button"); if (b) { S.date = b.dataset.d; render(); } };
$("#filters").onclick = (e) => { const k = e.target.closest("button")?.dataset.f; if (!k) return; if (k === "ski") S.ski = !S.ski; else S.on.has(k) ? S.on.delete(k) : S.on.add(k); S.sel = null; render(); };
$("#pins").onclick = (e) => { const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id); };
$("#list").onclick = (e) => { const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id); };
$("#sort").value = S.sort; $("#sort").onchange = (e) => { S.sort = e.target.value; render(); };
$("#origin").innerHTML = Object.keys(ORIGINS).map((o) => `<option>${o}</option>`).join(""); $("#origin").value = S.origin;
$("#origin").onchange = (e) => { S.origin = e.target.value; render(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && S.sel) back(); });
$("#howbody").innerHTML = `<p>積雪${Score.WEIGHTS.snow}点、朝までの新雪${Score.WEIGHTS.fresh}点、当日の風・雨・気温${Score.WEIGHTS.weather}点、リフトの営業状況${Score.WEIGHTS.open}点、標高（雪の残りやすさ）${Score.WEIGHTS.place}点の合計です。欠けた項目は外して100点に換算し「暫定」と出します。未オープンは30点が上限です。</p>
<p>積雪とリフト運行は${md(STATUS.updated)}に確認した発表値で、自動では更新されません。天気予報とアメダスは、開くたびに取得します。</p>
<p>「リフトが速い」はゴンドラ・ロープウェイ・クワッドの数、「広い」はコース数・標高差・最長距離から判定しています。「空いてそう」は推定で、混雑の実測データではありません。土日祝の料金は曜日だけで判定し、祝日は見ていません。</p>
<p>天気: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>（非商用無料）、気象庁アメダス。地図は位置関係を見やすくした略図で、距離や方角は正確ではありません。</p>`;

/* 予報（1時間キャッシュ） */
async function loadWeather() {
  const rs = RESORTS.filter((r) => !r.indoor), key = "gm-wx1", c = store.get(key);
  const apply = (x) => rs.forEach((r, i) => { S.wx[r.id] = x[i]; });
  if (c && Date.now() - c.t < 36e5 && c.x.length === rs.length) return apply(c.x);
  const elev = (r) => (r.top ? Math.round((r.top + r.base) / 2) : r.elev);
  const q = new URLSearchParams({ latitude: rs.map((r) => r.lat).join(), longitude: rs.map((r) => r.lng).join(), hourly: "temperature_2m,rain,snowfall,snow_depth,cloud_cover,wind_gusts_10m", wind_speed_unit: "ms", timezone: "Asia/Tokyo", past_days: "7", forecast_days: "7", elevation: rs.map((r) => elev(r) || "nan").join() });
  const get = () => fetch("https://api.open-meteo.com/v1/forecast?" + q, { signal: AbortSignal.timeout(20000) });
  let res = await get();
  if (res.status === 400) { q.delete("elevation"); res = await get(); } // 標高指定が通らない場合は指定なしで取り直す
  if (!res.ok) throw new Error("HTTP " + res.status);
  const x = (await res.json()).map((y) => y.hourly);
  apply(x); store.set(key, { t: Date.now(), x });
}
/* 気象庁アメダス（積雪を観測している地点だけ） */
async function loadAmedas() {
  const B = "https://www.jma.go.jp/bosai/amedas/", get = async (u, t) => { const r = await fetch(B + u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(u); return t ? r.text() : r.json(); };
  const [now, table] = await Promise.all([get("data/latest_time.txt", 1), get("const/amedastable.json")]);
  const hour = now.trim().slice(0, 13), obs = await get(`data/map/${hour.replace(/\D/g, "")}0000.json`);
  const list = Object.entries(obs).filter(([id, o]) => o.snow && o.snow[0] != null && o.snow[1] === 0 && table[id]).map(([id, o]) => { const a = table[id]; return { name: a.kjName, alt: a.alt, snow: o.snow[0], lat: a.lat[0] + a.lat[1] / 60, lng: a.lon[0] + a.lon[1] / 60 }; });
  S.amedas = { at: `${md(hour)} ${+hour.slice(11)}時`, list };
}
render();
$("#notice").hidden = false; $("#notice").textContent = "予報を読み込んでいます…";
loadWeather().then(() => { $("#notice").hidden = true; }, () => { $("#notice").textContent = "予報を取得できませんでした。積雪・営業状況・標高だけの暫定スコアを表示しています。時間をおいて再読み込みしてください。"; }).then(render);
loadAmedas().then(render, () => {});
}
