{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const yen = (n) => n.toLocaleString("ja-JP") + "円";
const JST = (o = 0) => new Date(Date.now() + 9 * 3600e3 + o * 864e5).toISOString().slice(0, 10); // 日本時間の日付
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const DOW = "日月火水木金土";
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const FILTERS = { powder: "パウダー期待", carve: "カービング向き", trick: "グラトリ向き", wide: "広い", fast: "リフトが速い", empty: "空いてそう（推定）" };
const TAGS = Object.keys(FILTERS).slice(1);
const AREAS = ["全部", "群馬", "湯沢・魚沼", "妙高・志賀・野沢", "白馬", "軽井沢・菅平・諏訪", "栃木・福島"];
const ORIGINS = { 東京駅: [35.681, 139.767], 新宿駅: [35.69, 139.7], 横浜駅: [35.466, 139.622], 大宮駅: [35.906, 139.624], 千葉駅: [35.613, 140.113], 高崎駅: [36.322, 139.013], 宇都宮駅: [36.559, 139.898] };
const STATE = { open: "全面営業", partial: "一部営業", unopened: "未オープン", unknown: "営業状況 未確認" };
const saved = store.get("gm-prefs") || {};
const S = { date: JST(), area: AREAS.includes(saved.area) ? saved.area : "全部", on: new Set((saved.on || []).filter((k) => FILTERS[k])), sort: saved.sort || "score", origin: ORIGINS[saved.origin] ? saved.origin : "東京駅", sel: null, wx: {}, amedas: null };
const st = (r) => STATUS.items[r.id];
const T = Object.fromEntries(RESORTS.map((r) => [r.id, Score.tags(r)]));
const calc = (r, d = S.date) => Score.score(r, st(r), S.wx[r.id], d);
const dist = (r) => { const [lat, lng] = ORIGINS[S.origin]; return Score.km({ lat, lng }, r); };
// 平日/土日祝の料金。祝日は判定せず曜日だけ、年末年始は特定日あつかい
const priceKind = (d) => (/-12-(29|30|31)$|-01-0[1-3]$/.test(d) ? 2 : [0, 6].includes(dow(d)) ? 1 : 0);
const priceOf = (r) => { const p = r.price, k = priceKind(S.date); return p[k] ?? (k === 2 ? p[1] : null); };
const band = (n) => (n == null ? "b0" : n >= 70 ? "b4" : n >= 55 ? "b3" : n >= 40 ? "b2" : "b1");
const shade = (c) => (c.state === "unopened" || c.state === "unknown" ? "b0" : band(c.total));
const mark = (n) => (n === 2 ? "◎" : "○");
const old = (s) => (s === "26-27" ? "" : `<span class="old">${s ? "昨季の情報" : "時期不明・要確認"}</span>`);
const asOf = (s) => (s.at ? `${md(s.at)}${s.at.length > 10 ? " " + s.at.slice(11) : ""}時点・${s.src}` : "");
const stale = (s) => s.at && (Date.parse(JST()) - Date.parse(s.at.slice(0, 10))) / 864e5 >= 3;
const save = () => store.set("gm-prefs", { area: S.area, on: [...S.on], sort: S.sort, origin: S.origin });
const inArea = (r) => S.area === "全部" || r.area === S.area;
const hit = (r, c) => [...S.on].every((k) => (k === "powder" ? c.powder : T[r.id][k][0] > 0));

/* 地図: 実際の緯度経度を枠に合わせて置き、重なるピンだけ少しずらして元の場所と線で結ぶ */
// 混み合う範囲を少し広げる。順序（東西・南北の並び）は変わらない
function axis(vals, lo, hi, size, mix) {
  const s = [...vals].sort((a, b) => a - b), n = s.length;
  const rank = (v) => { if (v <= s[0]) return 0; if (v >= s[n - 1]) return 1; let i = 0; while (s[i + 1] < v) i++; return (i + (v - s[i]) / (s[i + 1] - s[i] || 1)) / (n - 1); };
  const a = lo, b = hi, span = s[n - 1] - s[0] || 1;
  return (v) => { const t = (v - s[0]) / span, u = v < s[0] || v > s[n - 1] ? t : (1 - mix) * t + mix * rank(v); return a + u * (size - a - b); };
}
function layout(rs, W, H, pw, ph) {
  const mix = S.area !== "全部" ? 0.35 : W < 600 ? 0.7 : 0.5;
  const X = axis(rs.map((r) => r.lng), pw / 2 + 8, pw / 2 + 8, W, mix), Yn = axis(rs.map((r) => -r.lat), ph / 2 + 10, ph / 2 + 8, H, mix), Y = (lat) => Yn(-lat);
  const p = rs.map((r) => ({ r, ax: X(r.lng), ay: Y(r.lat), x: X(r.lng), y: Y(r.lat) }));
  const N = 900;
  for (let k = 0; k < N; k++) {
    const pull = 0.04 * Math.max(0, 1 - k / (N * 0.7));
    for (const a of p) { a.x += (a.ax - a.x) * pull; a.y += (a.ay - a.y) * pull; }
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const a = p[i], b = p[j], ox = pw - Math.abs(b.x - a.x), oy = ph - Math.abs(b.y - a.y);
      if (ox <= 0 || oy <= 0) continue;
      // 前半は実際の位置関係の向きに、後半は動かす量が少ない向きに離す
      const gx = b.ax - a.ax, gy = b.ay - a.ay, first = k < N * 0.5;
      const sx = Math.sign((first ? gx : b.x - a.x) || gx || 1), sy = Math.sign((first ? gy : b.y - a.y) || gy || 1);
      if (first ? Math.abs(gx) / pw > Math.abs(gy) / ph : ox / pw < oy / ph) { const m = Math.min(ox / 2, first ? 2 : 99) * sx; a.x -= m; b.x += m; }
      else { const m = Math.min(oy / 2, first ? 2 : 99) * sy; a.y -= m; b.y += m; }
    }
    for (const a of p) { a.x = Math.max(pw / 2 + 2, Math.min(W - pw / 2 - 2, a.x)); a.y = Math.max(ph / 2 + 4, Math.min(H - ph / 2 - 2, a.y)); }
  }
  return { p, X, Y };
}
let lay = null, layKey = "";
function drawMap(rows) {
  const el = $("#map"), W = el.clientWidth, H = el.clientHeight, small = W < 600;
  if (!W) return;
  const key = [W, H, S.area].join(), rs = rows.map((x) => x.r);
  if (key !== layKey) {
    lay = layout(rs, W, H, small ? 52 : 68, small ? 56 : 66); layKey = key;
    const { X, Y, p } = lay, line = (l) => "M" + l.map(([a, b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join("L");
    $("#base").setAttribute("viewBox", `0 0 ${W} ${H}`);
    $("#base").innerHTML = `<path class="border" d="${GEO.border.map(line).join("")}"/><path class="coast" d="${GEO.coast.map(line).join("")}"/><path class="road" d="${GEO.roads.map(line).join("")}"/>`
      + GEO.prefs.map(([n, a, b]) => `<text class="pref" x="${X(a)}" y="${Y(b)}">${n}</text>`).join("")
      + p.map((q) => (Math.hypot(q.x - q.ax, q.y - q.ay) > 16 ? `<path class="lead" d="M${q.ax} ${q.ay}L${q.x} ${q.y}"/><circle class="spot" cx="${q.ax}" cy="${q.ay}" r="3"/>` : "")).join("")
      + GEO.ics.map(([n, a, b]) => `<g class="ic"><circle cx="${X(a)}" cy="${Y(b)}" r="4"/><text x="${X(a) + 7}" y="${Y(b) + 4}">${n}</text></g>`).join("");
  }
  const by = Object.fromEntries(rows.map((x) => [x.r.id, x]));
  $("#pins").innerHTML = lay.p.map(({ r, x, y }) => {
    const { c, ok } = by[r.id], s = st(r), n = c.total, cm = s.depth != null ? `${s.depth}cm` : "積雪?", pw = c.powder;
    return `<button class="pin${ok ? "" : " dim"}${S.sel === r.id ? " on" : ""}${pw ? " pow" + pw.level : ""}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px" data-id="${r.id}" aria-label="${esc(r.name)} ${n == null ? "スコアなし" : n + "点"} ${cm}${pw ? ` パウダー期待 ${pw.cm}cm` : ""}"><span class="dot ${shade(c)}"><b>${n ?? "–"}</b><small>${cm}</small></span>${pw ? `<span class="pw">粉${pw.cm}</span>` : ""}<span class="nm">${esc(r.short || r.name)}</span></button>`;
  }).join("");
}

function sorted(rows) {
  const v = { score: (x) => -(x.c.total ?? -1), powder: (x) => -(x.c.powder ? x.c.powder.cm : 0) * 1000 - (x.c.total ?? 0), snow: (x) => -(st(x.r).depth ?? -1), price: (x) => priceOf(x.r) ?? 1e9, dist: (x) => dist(x.r) }[S.sort];
  return rows.sort((a, b) => v(a) - v(b));
}

function render() {
  const inA = RESORTS.filter(inArea);
  $("#days").innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = JST(i), n = inA.filter((r) => calc(r, d).powder).length;
    return `<button data-d="${d}" aria-pressed="${d === S.date}">${i === 0 ? "今日" : i === 1 ? "明日" : md(d)}(${DOW[dow(d)]})<br><span class="${n ? "pd" : ""}">${n ? `粉 ${n}場` : "粉なし"}</span></button>`;
  }).join("");
  $("#areas").innerHTML = AREAS.map((a) => `<button data-a="${a}" aria-pressed="${a === S.area}">${a}</button>`).join("");
  $("#filters").innerHTML = Object.entries(FILTERS).map(([k, l]) => `<button data-f="${k}" class="${k === "powder" ? "fp" : ""}" aria-pressed="${S.on.has(k)}">${l}</button>`).join("");
  const rows = inA.map((r) => { const c = calc(r); return { r, c, ok: hit(r, c) }; });
  drawMap(rows);
  const shown = sorted(rows.filter((x) => x.ok));
  $("#count").textContent = `${shown.length}件`;
  $("#list").innerHTML = shown.map(({ r, c }) => {
    const s = st(r), t = T[r.id], p = priceOf(r);
    const facts = [s.depth != null ? `積雪${s.depth}cm（${md(s.at)}）` : "積雪 未確認", p ? yen(p) : "料金 未確認", `直線${Math.round(dist(r))}km`];
    return `<li><button data-id="${r.id}"><span class="sc ${c.total == null ? "txt " : ""}${shade(c)}">${c.total ?? "データ<br>なし"}</span><span><b>${esc(r.name)}</b> <small>${r.pref}・${STATE[c.state]}</small></span><small>${facts.join("　")}</small><span class="tags">${c.powder ? `<span class="pwt">${c.powder.level === 2 ? "パウダー大" : "パウダー"} ${c.powder.cm}cm</span>` : ""}${TAGS.filter((k) => t[k][0]).map((k) => `<span>${mark(t[k][0])}${FILTERS[k].replace("（推定）", "")}</span>`).join("")}</span></button></li>`;
  }).join("") || `<li class="empty">${S.on.has("powder") ? "この日にパウダーが見込める所はありません。別の日を選んでください。" : "条件に合うゲレンデがありません。絞り込みを1つ外してください。"}</li>`;
  document.body.classList.toggle("open", !!S.sel); $("#detail").hidden = !S.sel;
  if (S.sel) detail(RESORTS.find((r) => r.id === S.sel));
  save();
}

function nearestAmedas(r) {
  if (!S.amedas) return null;
  const a = S.amedas.list.map((x) => ({ ...x, d: Score.km(r, x) })).sort((x, y) => x.d - y.d)[0];
  return a && a.d < 30 ? a : null;
}
const wxWord = (w) => (w.rain >= 1 ? "雨" : w.snowDay >= 0.5 ? "雪" : w.cloud < 35 ? "晴れ" : w.cloud < 75 ? "晴れ/曇り" : "曇り");

function detail(r) {
  const s = st(r), c = calc(r), t = T[r.id], am = nearestAmedas(r), row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const parts = Object.entries(c.parts).map(([k, v]) => `<div class="part"><span>${Score.LABELS[k]}</span><i><u style="width:${Math.round(v * 100)}%"></u></i><em>${Math.round(v * Score.WEIGHTS[k])}/${Score.WEIGHTS[k]}</em></div>`).join("");
  const w = c.w, pw = c.powder, link = (u, l, m) => (u ? `<a class="${m || ""}" href="${esc(u)}" target="_blank" rel="noopener">${l}</a>` : "");
  const prices = ["平日", "土日祝", "特定日"].map((l, i) => (r.price[i] ? `${l} ${yen(r.price[i])}` : "")).filter(Boolean).join("／");
  const h = S.wx[r.id];
  const week = h ? `<h3>1週間のスコアと降雪</h3><div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = JST(i), x = calc(r, d); let sn = 0; h.time.forEach((q, j) => { if (q.slice(0, 10) === d) sn += h.snowfall[j] || 0; }); return `<div class="${d === S.date ? "sel" : ""}">${md(d)}<b>${x.total ?? "–"}</b>${Math.round(sn)}cm${x.powder ? `<span class="pwt">粉${x.powder.cm}</span>` : ""}</div>`; }).join("")}</div>` : "";
  $("#detail").innerHTML = `<button class="back">閉じる</button>
  <h2>${esc(r.name)}</h2><div class="meta">${r.pref}県 ${r.town}・${S.origin}から直線${Math.round(dist(r))}km</div>
  ${pw ? `<p class="powbox"><b>${pw.level === 2 ? "パウダー大いに期待" : "パウダー期待"}</b>　${md(S.date)}の朝までに新雪${pw.cm}cm、降雪中の平均${pw.temp.toFixed(0)}℃${w && w.gust >= 20 ? `。ただし最大瞬間風速${w.gust.toFixed(0)}m/sの予報で、リフト運休のおそれ` : ""}</p>` : ""}
  ${c.state === "unopened" ? `<p class="warn">まだオープンしていません。${esc(s.note)}。</p>` : ""}
  <div class="hero"><div>${md(S.date)}のスコア<strong>${c.total ?? "–"}<small>${c.total == null ? "" : "点"}</small></strong>${c.total == null ? "データ不足" : c.provisional ? "暫定（一部データなし）" : "100点満点"}</div>
  <div>発表積雪<strong>${s.depth ?? "–"}<small>${s.depth == null ? "" : "cm"}</small></strong>${s.depth == null ? "発表値を確認できず" : esc(asOf(s))}</div></div>
  <div class="acts">${link(r.map, "コースマップ", "main")}${link(r.official, "公式・情報ページ")}${link("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(r.name.replace(/（.*/, "") + (/スキー|スノー|リゾート/.test(r.name) ? "" : " スキー場")), "Googleマップで開く")}</div>
  <h3>リフト運行（直近の確認分）</h3>
  ${stale(s) ? `<p class="warn">確認から3日以上たっています。出発前に公式の運行情報を見てください。</p>` : ""}
  <dl>${row("状況", STATE[s.state] + (s.run != null ? `　<b>${s.run}/${s.total}基</b>` : ""))}${s.lifts ? row("動いたリフト", esc(s.lifts)) : ""}${s.note ? row("メモ", esc(s.note)) : ""}${s.at ? row("確認", esc(asOf(s))) : ""}</dl>
  <div class="acts">${link(r.live, "最新の運行情報を見る", "main")}</div>
  <h3>料金と営業</h3>
  <dl>${row("1日券（大人）", (prices || "未確認") + (prices ? old(r.priceSeason) : "") + (r.priceNote ? `<br><span class="meta">${esc(r.priceNote)}</span>` : ""))}
  ${row("駐車場", esc(r.parking) + (/未確認/.test(r.parking) ? "" : old(r.parkingSeason)) + (r.parkingCap ? `<br><span class="meta">約${r.parkingCap.toLocaleString()}台</span>` : ""))}
  ${row("営業時間", r.hours ? esc(r.hours) + old(r.hoursSeason) : "未確認")}${row("営業期間", r.season ? esc(r.season) : "未確認")}</dl>
  ${parts ? `<h3>スコアの内訳</h3>${parts}` : ""}
  ${w ? `<h3>${md(S.date)}の予報（8〜16時）</h3><dl>${row("天気", wxWord(w))}${row("平均気温", w.temp.toFixed(1) + "℃")}${w.gust != null ? row("最大瞬間風速", `${w.gust.toFixed(0)}m/s${w.gust >= 15 ? "（リフト減速・運休に注意）" : ""}`) : ""}${w.fresh48 != null ? row("朝までの新雪", `48時間で${w.fresh48.toFixed(0)}cm`) : ""}${w.modelDepth != null ? row("積雪の推定", `${w.modelDepth.toFixed(0)}cm（予報モデル・粗い目安）`) : ""}</dl>` : ""}
  ${am ? `<h3>近くの気象庁アメダス</h3><dl>${row(esc(am.name), `積雪 <b>${am.snow}cm</b>（${esc(S.amedas.at)}）<br><span class="meta">${am.d.toFixed(0)}km先・標高${am.alt}mの実測</span>`)}</dl>` : ""}
  ${week}
  <h3>ゲレンデの特徴</h3>
  <dl>${TAGS.filter((k) => t[k][0]).map((k) => row(mark(t[k][0]) + FILTERS[k].replace("（推定）", ""), esc(t[k][1]))).join("")}
  ${row("コース", [r.courses && `${r.courses}本`, r.longest && `最長${r.longest.toLocaleString()}m`, r.slope && `最大${r.slope}度`].filter(Boolean).join("・") || "未確認")}
  ${row("標高", r.top ? `${r.base.toLocaleString()}〜${r.top.toLocaleString()}m` : r.vertical ? `標高差${r.vertical}m` : "未確認")}${row("リフト", Object.entries(r.lifts).map(([k, n]) => `${k}${n}基`).join("・") || "未確認")}</dl>`;
  $("#detail .back").onclick = back;
}
function open(id) { S.sel = id; render(); $("#detail").scrollTop = 0; $("#detail").focus({ preventScroll: true }); }
function back() { const id = S.sel; S.sel = null; render(); $(`#pins [data-id="${id}"]`)?.focus({ preventScroll: true }); }

/* 操作 */
$("#days").onclick = (e) => { const b = e.target.closest("button"); if (b) { S.date = b.dataset.d; render(); } };
$("#areas").onclick = (e) => { const b = e.target.closest("button"); if (b) { S.area = b.dataset.a; S.sel = null; render(); } };
$("#filters").onclick = (e) => { const k = e.target.closest("button")?.dataset.f; if (!k) return; S.on.has(k) ? S.on.delete(k) : S.on.add(k); S.sel = null; render(); };
for (const s of ["#pins", "#list"]) $(s).onclick = (e) => { const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id); };
$("#sort").value = S.sort; $("#sort").onchange = (e) => { S.sort = e.target.value; render(); };
$("#origin").innerHTML = Object.keys(ORIGINS).map((o) => `<option>${o}</option>`).join(""); $("#origin").value = S.origin;
$("#origin").onchange = (e) => { S.origin = e.target.value; render(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && S.sel) back(); });
$("#howbody").innerHTML = `<p><b>パウダー期待</b>は、前日16時〜当日9時の予想降雪が10cm以上で、降っている間の平均気温が-2℃以下、雨なしの場合に出します。20cm以上は「大」。未オープンの所には出しません。予報モデルは粗いので目安です。</p>
<p>スコアは、積雪${Score.WEIGHTS.snow}点、朝までの新雪${Score.WEIGHTS.fresh}点、当日の風・雨・気温${Score.WEIGHTS.weather}点、リフトの営業状況${Score.WEIGHTS.open}点、標高（雪の残りやすさ）${Score.WEIGHTS.place}点の合計です。欠けた項目は外して100点に換算し「暫定」と出します。未オープンは30点が上限です。</p>
<p>積雪とリフト運行は${md(STATUS.updated)}に確認した発表値です。天気予報とアメダスは開くたびに取得し、取れないときは朝の更新時に保存した分を使います。</p>
<p>「リフトが速い」はゴンドラ・ロープウェイ・クワッドの数、「広い」はコース数・標高差・最長距離から判定しています。「空いてそう」は推定で、混雑の実測データではありません。土日祝の料金は曜日だけで判定し、祝日は見ていません。</p>
<p>地図は実際の緯度経度をもとに、混み合う所を少し広げています。ピンが重なる所は、元の位置と線で結んでずらしています。県境・海岸線: 国土地理院「地球地図日本」。天気: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>（非商用無料）、気象庁アメダス。</p>`;

/* 予報とアメダス。直接取れない場所（claude.aiのページなど）では、朝の更新で同梱した wx.js を使う */
const SNAP = window.WX || {};
async function loadWeather() {
  const ids = RESORTS.map((r) => r.id), key = "gm-wx2", c = store.get(key), same = (w) => w && w.ids && w.ids.join() === ids.join();
  const apply = (x) => ids.forEach((id, i) => { S.wx[id] = x[i]; });
  if (same(c) && Date.now() - c.t < 36e5) return apply(c.x);
  try {
    const x = await Score.fetchWeather(RESORTS);
    apply(x); store.set(key, { t: Date.now(), ids, x });
  } catch (e) {
    const w = SNAP.weather;
    if (!same(w) || Date.now() - w.t > 3 * 864e5) throw e;
    apply(w.x); return new Date(w.t + 9 * 36e5).toISOString().slice(0, 13);
  }
}
render();
new ResizeObserver(render).observe($("#map"));
const note = (t) => { $("#notice").hidden = !t; $("#notice").textContent = t || ""; };
note("予報を読み込んでいます…");
loadWeather().then((at) => note(at && `予報は${md(at)} ${+at.slice(11)}時に取得したものです。`), () => note("予報を取得できませんでした。積雪・営業状況・標高だけの暫定スコアで、パウダー予想は出ません。")).then(render);
Score.fetchAmedas().catch(() => SNAP.amedas).then((x) => { S.amedas = x || null; render(); });
}
