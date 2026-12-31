// すべてを1枚のHTMLにまとめる: node gelande-map/build.mjs → gelande-map/関東ゲレンデマップ.html
import { readFileSync, writeFileSync } from "node:fs";
const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), "utf8");
const html = read("index.html")
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, p) => `<style>${read(p)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, p) => `<script>${read(p).replace(/<\/script/g, "<\\/script")}</script>`);
writeFileSync(at("関東ゲレンデマップ.html"), html);
console.log("ok", Math.round(html.length / 1024) + "KB");
