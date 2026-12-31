// 予報とアメダスを取得して wx.js に保存する: node gelande-map/fetch-weather.mjs
// 予報が取れなければ、前回保存した分を残す（画面側は3日より古い予報を使わない）
import { readFileSync, writeFileSync } from "node:fs";
import Score from "./score.js";
import RESORTS from "./data.js";
const file = new URL("wx.js", import.meta.url);
const old = JSON.parse(readFileSync(file, "utf8").match(/window\.WX = (.*);/)[1]);
const [w, a] = await Promise.allSettled([Score.fetchWeather(RESORTS), Score.fetchAmedas()]);
const wx = { weather: w.value ? { t: Date.now(), ids: RESORTS.map((r) => r.id), x: w.value } : old.weather, amedas: a.value || old.amedas };
writeFileSync(file, `window.WX = ${JSON.stringify(wx)};\n`);
console.log("予報:", w.value ? "取得" : `失敗（${w.reason.message}）`, "/ アメダス:", a.value ? `取得 ${a.value.at} ${a.value.list.length}地点` : `失敗（${a.reason.message}）`);
