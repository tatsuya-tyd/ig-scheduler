// 状況データを検査して、すべてを1枚のHTMLにまとめる: node gelande-map/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import RESORTS from "./data.js";
import STATUS from "./status.js";
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), errors = [];
const isDate = (s) => /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(s) && s.slice(0, 10) <= today;
if (!isDate(STATUS.updated)) errors.push("updated の日付");
for (const { id } of RESORTS) {
  const s = STATUS.items[id];
  if (!s) { errors.push(`${id}: 状況がない`); continue; }
  if (!["open", "partial", "unopened", "unknown"].includes(s.state)) errors.push(`${id}: state`);
  if (s.at != null && !isDate(s.at)) errors.push(`${id}: at の形式か未来日`);
  if (s.depth != null && !(Number.isInteger(s.depth) && s.depth >= 0 && s.depth <= 600)) errors.push(`${id}: depth`);
  if ((s.depth != null || s.run != null) && !(s.at && s.src)) errors.push(`${id}: 積雪・運行には at と src が必要`);
  if ((s.run == null) !== (s.total == null) || s.run > s.total) errors.push(`${id}: run/total`);
}
if (Object.keys(STATUS.items).length !== RESORTS.length) errors.push("data.js にない id がある");
if (errors.length) { console.error("status.js に誤り:\n" + errors.join("\n")); process.exit(1); }
const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), "utf8");
const html = read("index.html")
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, p) => `<style>${read(p)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, p) => `<script>${read(p).replace(/<\/script/g, "<\\/script")}</script>`);
writeFileSync(at("関東ゲレンデマップ.html"), html);
console.log("ok", Math.round(html.length / 1024) + "KB");
