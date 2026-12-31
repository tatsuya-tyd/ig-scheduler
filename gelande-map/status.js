// 日々変わる情報のスナップショット。更新するときは、このファイルだけ書き換える。
// at: その値が表示されていた日時 / depth: 積雪cm / run・total: 動いていたリフト数・総数
// state: open | partial | unopened | unknown
(function (root) {
  const STATUS = {
    updated: "2026-12-31",
    items: {
      marunuma: { state: "partial", at: "2026-12-30", depth: 70, run: 4, total: 8, lifts: "中央ペア、第1・第2・第3ペア", note: "積雪70cmは公式サイトの12/31 7:00予報値", src: "公式" },
      kawaba: { state: "partial", at: "2026-12-27", depth: 60, note: "雪不足の休止から12/22に再開の案内。運行リフトの内訳は未確認", src: "スキー市場" },
      tambara: { state: "partial", at: "2026-12-30", depth: 70, note: "センター、トライアル、レイクウッドなど滑走可。フォレスターは不可", src: "公式" },
      iwakura: { state: "partial", at: "2026-12-30T10:09", depth: 35, run: 5, total: 12, note: "上部35cm／中部30cm／ベース25cm", src: "公式" },
      katashina: { state: "partial", at: "2026-12-30", depth: 40, run: 1, total: 6, lifts: "第1リフト（黄色）", note: "20%滑走可。12/31に第5リフトを追加予定と案内", src: "公式" },
      tokura: { state: "unknown", note: "今季の運行情報を確認できず" },
      ogna: { state: "unopened", at: "2026-12-29", depth: 15, note: "12/25の予定日を過ぎてオープン延期と表示", src: "SURF&SNOW／Snoway" },
      norn: { state: "partial", at: "2026-12-29", depth: 30, run: 1, total: 4, lifts: "吾妻耶山第2ペア（12/24オープン告知の時点）", note: "積雪は30〜40cmの下限。オープン時はEコース下部 約400mのみ", src: "Snoway／公式" },
      hodaigi: { state: "partial", at: "2026-12-31T09:00", depth: 60, run: 3, total: 6, lifts: "第2・第6・第8ペア、スノーエスカレーター", note: "第1・第7・第9ペアは停止", src: "公式" },
      mtt: { state: "partial", at: "2026-12-27", depth: 55, note: "12/27に今季営業開始。運行リフトの内訳は未確認", src: "SNOWLINE" },
      minakamikogen: { state: "partial", at: "2026-12-31", depth: 40, note: "暖冬で延期後、12/27に営業開始", src: "SURF&SNOW" },
      okutone: { state: "unknown", note: "12月下旬オープン予定。営業開始を確認できず" },
      kusatsu: { state: "partial", at: "2026-12-29", depth: 30, note: "積雪は30〜40cmの下限。運行リフトの内訳は未確認", src: "Snoway" },
      manza: { state: "partial", at: "2026-12-31", depth: 40, run: 2, total: 4, lifts: "プリンスリフト、万座高速リフト（12/30 8:00時点）", src: "SURF&SNOW" },
      palcall: { state: "unknown", note: "今季の運行情報を確認できず" },
      karuizawasp: { state: "partial", at: "2026-12-31", depth: 25, note: "一部滑走可。運行リフトの内訳は未確認", src: "SURF&SNOW" },
      kazawa: { state: "unknown", note: "今季の運行情報を確認できず" },
      hunter: { state: "partial", at: "2026-12-30", depth: 50, run: 5, total: 6, lifts: "第4ペア以外（ゴンドラ、クワッド2基、ペア2基）", src: "公式" },
      edelweiss: { state: "partial", at: "2026-12-31", depth: 30, note: "ファミリーゲレンデ滑走可。他の主なコースは調整中", src: "公式" },
      yumoto: { state: "unknown", note: "12/25オープン予定。営業開始を確認できず" },
      sayama: { state: "open", at: "2026-10-30", note: "屋内人工雪。天候の影響なし", src: "運営会社発表" },
    },
  };
  if (typeof module !== "undefined") module.exports = STATUS; else root.STATUS = STATUS;
})(this);
