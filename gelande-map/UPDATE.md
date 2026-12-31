# 毎朝の更新手順

変えてよいのは `status.js`、`wx.js`、`関東ゲレンデマップ.html` の3つだけ。

1. **調べる**（WebSearchのみ、合計16回まで。サイトへの直接アクセスや自動巡回はしない）
   - まず一覧で広く: surfsnow.jp の積雪天気情報を群馬・栃木・新潟・長野・福島の県ごと、続けて snoway.jp、ski-ichiba.jp、snowline-ski.com、hakubavalley.com。今日・昨日の日付が付いた値を拾う
   - 残り回数は、`unopened`・`unknown` の場所と、積雪の日付が3日以上前の場所の公式サイトに使う（公式URLは `data.js` の `official` と `live`）
2. **差分だけ `status.js` に書く**
   - 今の `at` より新しい日付が確認できた場だけ書き換える。確認できない場はそのまま残す（日付も進めない）
   - 推測で埋めない。日付が不明な値、昨季の値、予報値は使わない。食い違えば公式を優先し、`note` に書く
   - `state`: open=全面 / partial=一部 / unopened=未オープン・休止 / unknown=不明。オープン日が告知された未オープンには `opens: "YYYY-MM-DD"` を付け、オープンを確認したら消す。`run` と `total` は両方分かるときだけ書き、古い `run`・`lifts`・`note` を新しい日付に残さない
   - `updated` は調べた日（日本時間）
3. **作る**: `node gelande-map/fetch-weather.mjs`、続けて `node gelande-map/build.mjs`。検査で落ちたら `status.js` を直す。予報の取得失敗は1回だけやり直し、だめなら前回分のまま進める
4. **保存**: 3ファイルを `[gelande] M/D 朝の更新` でコミットし、作業ブランチへpush（force禁止、mainへは入れない）
5. **ページ更新**: `関東ゲレンデマップ.html` を `index.html` として既存のページに上書きする。新しいページは作らない
