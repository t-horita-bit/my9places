# my9places

> あなたを作った9つの場所を、写真と地図で残す。

`my9places` は、自分にとって意味のある9つの場所を写真・場所名・カテゴリ・一言コメントで登録し、
1枚のSNS投稿用画像（1080×1350px / PNG）として書き出す **場所で自己紹介するカードメーカー** です。

仕様の詳細は [`my9places_spec.md`](./my9places_spec.md) を参照してください。

## 特徴

- 有料API不使用（Google Places / Geocoding / Static Maps / Street View など一切使わない）
- ログイン・サーバー保存なし。全データはブラウザの `localStorage` にのみ保存
- アップロード画像は Canvas で再描画して **EXIF（GPS含む）を削除**
- 9枚のカードを `html-to-image` で1枚のPNGに書き出し
- 黒背景・白文字・細い罫線・小さな英字ラベルの **雑誌風 BLACK CLASSIC テーマ**

## 技術スタック

- Next.js 15 (App Router) + React 18
- TypeScript
- Tailwind CSS
- `html-to-image`（PNG出力）
- `lucide-react`（アイコン）

## セットアップ

```bash
npm install
npm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開きます。

### 画像自動取得 (任意)

場所名・座標から自動で写真を取得します。デフォルトの**キー不要ソース** (Wikipedia / Wikimedia Commons) のみでも動作しますが、より広いカバレッジが必要なら以下を `.env.local` に設定してください。

```bash
cp .env.local.example .env.local
# .env.local を編集して各キーをセット
```

| 環境変数 | サービス | 取得先 | 何が取れるか |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_MAPILLARY_TOKEN` | Mapillary | [dashboard/developers](https://www.mapillary.com/dashboard/developers) | 座標近くのストリート実写真 |
| `NEXT_PUBLIC_PEXELS_API_KEY` | Pexels | [pexels.com/api](https://www.pexels.com/api/) | キーワード検索の高品質写真 |
| `NEXT_PUBLIC_UNSPLASH_ACCESS_KEY` | Unsplash | [unsplash.com/developers](https://unsplash.com/developers) | 同上 |

すべて無料アカウント・read only キーで動きます。設定後 `npm run dev` で再起動してください。

### 主要スクリプト

| コマンド          | 内容                       |
| ----------------- | -------------------------- |
| `npm run dev`     | 開発サーバー起動           |
| `npm run build`   | プロダクションビルド       |
| `npm run start`   | プロダクション起動         |
| `npm run typecheck` | TypeScriptの型チェック   |

## 画面構成

- `/` ホーム — コンセプト紹介と作成開始ボタン
- `/editor` エディタ — 9枚のカードグリッドと編集パネル、PNG書き出しボタン

## ディレクトリ構成

```
app/
  layout.tsx
  page.tsx           # ホーム
  editor/page.tsx    # エディタ
  globals.css
components/
  PlaceCard.tsx      # カード表示
  CardEditor.tsx     # カード編集フォーム
  ExportPreview.tsx  # 出力画像用DOM (1080x1350)
lib/
  types.ts
  constants.ts       # カテゴリ・フィルタ・公開レベル
  project.ts         # プロジェクト初期化
  storage.ts         # localStorage I/O
  image.ts           # EXIF除去・正方形トリミング
  maps.ts            # Google Maps URL検出 / 緯度経度抽出
  uuid.ts
```

## 実装方針メモ

- 画像はアップロード時に Canvas に描き直してから DataURL 化することで EXIF を除去
- localStorage の容量制限を考慮し、画像は `image/webp` で品質0.92に圧縮（未対応環境はjpegにフォールバック）
- Google Maps URL は値として保存するだけで、地図表示や逆ジオコーディングは行わない
- 緯度経度は `@lat,lng` / `?q=lat,lng` / `ll=lat,lng` の3パターンから正規表現で抽出（任意）
- PNG書き出しは画面外の `ExportPreview` を `html-to-image` でキャプチャ

### 画像自動取得のフォールバック順序

`lib/wikipedia.ts` の `findPlaceImage()` で以下を直列に試行し、最初にヒットしたものを採用します。

1. ja Wikipedia summary (タイトル直接)
2. en Wikipedia summary
3. ja Wikipedia 全文検索 → summary
4. en Wikipedia 全文検索 → summary
5. ja Wikipedia geosearch (座標から近い記事)
6. en Wikipedia geosearch
7. Wikimedia Commons geosearch (座標から近い写真)
8. Mapillary (座標近くのストリート写真) — `NEXT_PUBLIC_MAPILLARY_TOKEN` 必要
9. Pexels (キーワード検索) — `NEXT_PUBLIC_PEXELS_API_KEY` 必要
10. Unsplash (キーワード検索) — `NEXT_PUBLIC_UNSPLASH_ACCESS_KEY` 必要

Wikipedia/Commons は CC-BY-SA / Public Domain が中心。Pexels / Unsplash / Mapillary はそれぞれの利用規約に従って表示しています。出典クレジットは画面上で常時表示します。

## 注意点

- 自宅・職場の正確な位置をシェアしないよう、カードごとに公開レベル（`exact / area / blur / secret`）を設定できます
- `secret` を選んだカードは出力画像でも場所名・コメントが伏せられます
- HEIC/HEIF はブラウザ依存。多くの環境ではエラーになる可能性があるため、JPEG/PNG/WebPを推奨

## ライセンス

MIT
