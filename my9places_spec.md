# my9places 仕様まとめ

## 1. サービス概要

### サービス名
**my9places**

### コンセプト
**あなたを作った9つの場所を、写真と地図で残す。**

ユーザーが自分にとって意味のある9つの場所を登録し、それぞれに画像・場所名・カテゴリ・一言コメント・Google Mapsリンクを付けて、最終的にSNSで共有しやすい9枚グリッド画像を生成するサービス。

単なる地図サービスではなく、**場所で自己紹介するカードメーカー**として設計する。

---

## 2. 重要な前提

### 有料APIを使わない
以下は原則使わない。

- Google Places API
- Google Geocoding API
- Google Static Maps API
- Google Street View Static API
- Google Maps JavaScript APIの高度利用
- Google Mapsからの画像自動取得

### Google Mapsは「リンク先」として使う
Google Mapsをデータ取得元にしない。

ユーザーがGoogle Maps URLを貼り、そのURLをカードに保持する。
カード上では必要に応じて「Google Mapsで開く」リンクを表示する。

### 画像はユーザーアップロード
実写真はAPIで取らず、ユーザー自身がアップロードする。

対応画像形式：

- jpg
- png
- webp
- heic / heif：可能なら対応。難しければ後回し。

---

## 3. MVPの目的

### 最小到達点
ユーザーが9枚の場所カードを作り、1枚のシェア画像として保存できること。

### MVPで必須の機能

1. 9つの場所カードを作成できる
2. 各カードに画像をアップロードできる
3. 各カードに場所名を入力できる
4. 各カードにカテゴリを設定できる
5. 各カードに一言コメントを入力できる
6. 各カードにGoogle Maps URLを貼れる
7. 9枚グリッドのプレビューが見られる
8. 9枚グリッドをPNG画像として保存できる

### MVPで不要な機能

- ログイン
- アカウント作成
- サーバー保存
- 公開ページ作成
- 住所検索
- 施設検索
- Google Mapsの地図表示
- 自動ジオコーディング
- AI診断
- 他人の投稿閲覧

---

## 4. ユーザーフロー

### 4.1 初回表示

トップ画面に以下を表示する。

```text
my9places
あなたを作った9つの場所

9つの場所を、写真と一言で残そう。
```

CTA：

```text
作成をはじめる
```

---

### 4.2 作成画面

9枚のカード枠を表示する。

カードをクリックすると編集モーダル、または右側パネルが開く。

各カードで入力する項目：

```text
画像
場所名
カテゴリ
一言コメント
Google Maps URL
公開レベル
Google Mapsリンク表示 ON/OFF
```

---

### 4.3 画像アップロード

ユーザーが画像を選択する。

アップロード後、以下を可能にする。

- トリミング
- 拡大縮小
- 表示位置調整
- フィルター選択

MVPでは最低限、正方形トリミングだけでよい。

---

### 4.4 プレビュー

9枚のカードをグリッド表示する。

プレビューは最終出力画像に近い見た目にする。

---

### 4.5 画像出力

「画像として保存」ボタンで9枚グリッドをPNGとして生成する。

推奨ライブラリ：

- html-to-image
- dom-to-image-more
- html2canvas

第一候補は `html-to-image`。

---

## 5. カード仕様

### 5.1 カードに表示する情報

1枚のカードには以下を表示する。

```text
番号
カテゴリラベル
画像
場所名
一言コメント
座標またはエリア表記 任意
Google Mapsリンク 任意
```

MVPでは座標表示は不要。
Google Maps URLは保持するが、シェア画像上には表示しなくてもよい。

---

### 5.2 カードデザイン

推奨構成：

```text
┌──────────────────┐
│ 01        ORIGIN │
│                  │
│      [写真]       │
│                  │
│ はじまりの場所    │
│ 多磨駅            │
│                  │
│ "ここから全部始まった" │
└──────────────────┘
```

### デザイン方針

- 高級感を優先
- 写真全面よりも余白を活かす
- 黒背景、白文字、細い罫線が基本
- 英字カテゴリを小さく入れる
- コメントは短く、詩的に見せる
- 全体を雑誌・記録カード・セーブデータ風にする

---

## 6. カテゴリ仕様

### 初期カテゴリ

```ts
export const PLACE_CATEGORIES = [
  { key: "origin", labelJa: "はじまりの場所", labelEn: "ORIGIN" },
  { key: "shelter", labelJa: "逃げ場所", labelEn: "SHELTER" },
  { key: "memory", labelJa: "忘れられない場所", labelEn: "MEMORY" },
  { key: "taste", labelJa: "うまかった場所", labelEn: "TASTE" },
  { key: "secret", labelJa: "誰にも教えたくない場所", labelEn: "SECRET" },
  { key: "pain", labelJa: "痛かった場所", labelEn: "WOUND" },
  { key: "love", labelJa: "好きだった場所", labelEn: "LOVE" },
  { key: "future", labelJa: "いつか行きたい場所", labelEn: "FUTURE" },
  { key: "ending", labelJa: "最後に見たい場所", labelEn: "ENDING" },
  { key: "home", labelJa: "帰れる場所", labelEn: "HOME" },
  { key: "reset", labelJa: "人生リセット地点", labelEn: "RESET" },
];
```

### MVPでの扱い

- カードごとにカテゴリを1つ選択
- 初期値は9枚それぞれ別カテゴリでもよい
- ユーザーが自由入力できる「カスタムカテゴリ」は後回し

---

## 7. 公開レベル仕様

場所は個人情報になり得るため、公開レベルをカードごとに設定できるようにする。

```ts
export type PlacePrivacy = "exact" | "area" | "blur" | "secret";
```

| 値 | 表示 | 意味 |
|---|---|---|
| exact | 正確に表示 | Google Mapsリンクを表示可能 |
| area | エリアだけ表示 | 場所名のみ。詳細URLは非表示推奨 |
| blur | ぼかして表示 | 座標や詳細位置は出さない |
| secret | 非公開 | 場所名・リンクを隠す |

MVPでは以下でもよい。

```text
Google Mapsリンクを表示する / 表示しない
```

ただしUI上は「公開範囲」として見せた方が高級感がある。

---

## 8. Google Maps URL仕様

### 入力

ユーザーがGoogle Maps URLを貼る。

例：

```text
https://www.google.com/maps/place/...
https://maps.app.goo.gl/...
https://www.google.com/maps/@35.681236,139.767125,17z
```

### MVPでの処理

- URLとして保存する
- バリデーションは緩めでよい
- `google.com/maps` または `maps.app.goo.gl` を含む場合にOK表示
- 短縮URLの展開はしない
- 緯度経度抽出はできれば実装、必須ではない

### 緯度経度抽出 対応できれば実装

以下の形式を正規表現で抽出する。

```text
@35.681236,139.767125,17z
?q=35.681236,139.767125
ll=35.681236,139.767125
```

抽出できた場合のみ内部データに保存する。

---

## 9. 画像処理仕様

### 9.1 必須

- 画像アップロード
- 正方形トリミング
- プレビュー表示
- 画像の再選択

### 9.2 強く推奨

- EXIF削除
- 画像圧縮
- WebP変換
- IndexedDB保存

### 9.3 後回し

- HEIC対応
- 明るさ調整
- コントラスト調整
- 高度なフィルター
- AI補正

---

## 10. EXIF・プライバシー

### 必須方針
アップロード画像に含まれるEXIF、特にGPS情報は削除する。

### 実装方針
ブラウザ上でCanvasに描画し直し、Blob化することでEXIFを落とす。

処理例：

1. ユーザーが画像を選択
2. FileReaderで読み込み
3. Imageオブジェクトに読み込み
4. Canvasに描画
5. `canvas.toBlob()` で新しい画像Blobを生成
6. そのBlobを保存・表示に使う

これにより、多くのEXIF情報は除去される。

---

## 11. 画像フィルター

MVPではCSS filterでよい。

### フィルター候補

```ts
export const IMAGE_FILTERS = [
  { key: "none", label: "NONE", css: "none" },
  { key: "classic", label: "CLASSIC", css: "contrast(1.08) saturate(0.9) brightness(0.98)" },
  { key: "memory", label: "MEMORY", css: "contrast(0.95) saturate(0.75) brightness(1.03) sepia(0.12)" },
  { key: "mono", label: "MONO", css: "grayscale(1) contrast(1.05)" },
  { key: "night", label: "NIGHT", css: "brightness(0.82) contrast(1.15) saturate(0.85)" },
  { key: "faded", label: "FADED", css: "contrast(0.9) saturate(0.65) brightness(1.05)" },
];
```

---

## 12. データ構造

```ts
export type PlaceCategoryKey =
  | "origin"
  | "shelter"
  | "memory"
  | "taste"
  | "secret"
  | "pain"
  | "love"
  | "future"
  | "ending"
  | "home"
  | "reset";

export type PlacePrivacy = "exact" | "area" | "blur" | "secret";

export type ImageFilterKey =
  | "none"
  | "classic"
  | "memory"
  | "mono"
  | "night"
  | "faded";

export type MyPlace = {
  id: string;
  index: number;
  title: string;
  category: PlaceCategoryKey;
  comment: string;
  googleMapsUrl?: string;
  lat?: number;
  lng?: number;
  privacy: PlacePrivacy;
  showMapLink: boolean;
  imageDataUrl?: string;
  imageFilter: ImageFilterKey;
  crop?: {
    x: number;
    y: number;
    zoom: number;
    aspect: number;
  };
};

export type My9PlacesProject = {
  id: string;
  title: string;
  subtitle: string;
  ownerName?: string;
  theme: "black" | "white" | "film" | "rpg" | "casefile";
  places: MyPlace[];
  createdAt: string;
  updatedAt: string;
};
```

---

## 13. 推奨技術構成

### フレームワーク

```text
Next.js
React
TypeScript
Tailwind CSS
```

### ライブラリ候補

```text
react-easy-crop        画像トリミング
html-to-image          シェア画像生成
browser-image-compression 画像圧縮
idb-keyval             IndexedDB保存
lucide-react           アイコン
```

### MVPで最低限必要

```text
Next.js
TypeScript
Tailwind CSS
html-to-image
```

画像トリミングをちゃんとやるなら：

```text
react-easy-crop
```

---

## 14. 保存仕様

### MVP

ローカル保存のみ。

- テキスト情報：localStorage
- 画像：可能ならIndexedDB
- 簡易実装なら画像Data URLをlocalStorageに保存してもよいが、容量制限に注意

推奨：

```text
idb-keyvalで画像Data URLまたはBlobをIndexedDBに保存
```

### 将来版

- Supabase Auth
- Supabase Database
- Supabase Storage
- 公開ページ
- OGP生成

---

## 15. 画面構成

### 15.1 Home

役割：サービス説明、作成開始。

要素：

- タイトル
- コンセプトコピー
- サンプル9枚グリッド
- 作成開始ボタン

---

### 15.2 Editor

役割：9枚のカードを編集。

構成：

- 左または中央：9枚グリッドプレビュー
- 右：選択中カードの編集フォーム
- 下部または右上：画像として保存ボタン

---

### 15.3 CardEditor

入力項目：

```text
画像アップロード
カテゴリ
場所名
一言コメント
Google Maps URL
公開レベル
画像フィルター
```

---

### 15.4 ExportPreview

役割：出力画像用のDOM。

注意：

- html-to-imageでキャプチャしやすいよう、独立したコンポーネントにする
- 外部画像URLに依存しない
- すべてローカルData URLまたはBlob URLで表示する
- CSSはできるだけ安定したプロパティを使う

---

## 16. シェア画像仕様

### 推奨サイズ

```text
1080 x 1350 px
```

Instagram / X で見やすい4:5比率。

### グリッド

```text
3列 x 3行
```

### 余白

- 外側余白：48px程度
- カード間余白：16px程度
- ヘッダー：タイトル・サブタイトル・ユーザー名

### 出力画像に入れる情報

```text
MY 9 PLACES
あなたを作った9つの場所
カード9枚
作成日 任意
```

Google Maps URLは画像内に直接入れない方がよい。長くて邪魔なうえ、個人情報リスクもあるため。

---

## 17. テーマ案

### MVPテーマ

まずは1テーマのみ。

```text
BLACK CLASSIC
```

特徴：

- 黒背景
- 白文字
- 細い罫線
- 小さな英字ラベル
- 写真はやや彩度低め

### 将来テーマ

```text
WHITE MINIMAL
RPG SAVE DATA
CASE FILE
FILM CONTACT SHEET
NEON NIGHT
```

---

## 18. コピー案

### メインコピー

```text
あなたを作った9つの場所。
```

### サブコピー

```text
写真、記憶、地図でつくる自己紹介カード。
```

### CTA

```text
9つの場所を選ぶ
```

### 空カード文言

```text
場所を追加
```

### 画像未設定

```text
写真をアップロード
```

### 出力ボタン

```text
画像として保存
```

---

## 19. 投稿テンプレート例

### エモ系

```text
私を作った9つの場所

01 はじまりの駅
02 逃げた川
03 初めて泣いた公園
04 夜中に歩いた道
05 人生で一番うまかった店
06 もう戻れない部屋
07 誰にも教えない場所
08 いつか帰りたい街
09 最後に見たい景色
```

### ゲーム系

```text
人生のセーブポイント9選

Lv.01 START POINT
Lv.05 REST POINT
Lv.12 EVENT POINT
Lv.18 BOSS AREA
Lv.21 LOST PLACE
Lv.25 RECOVERY POINT
Lv.30 SECRET AREA
Lv.35 HOME POINT
Lv.?? ENDING
```

### 闇系

```text
私の地図に残っている9つの傷

01 戻れない場所
02 嘘をついた場所
03 別れた場所
04 逃げた場所
05 壊れた場所
06 隠した場所
07 まだ見られない場所
08 許せない場所
09 それでも好きな場所
```

---

## 20. 実装優先度

### P0 必須

- 9枚カード表示
- カード編集
- 画像アップロード
- 場所名入力
- コメント入力
- カテゴリ選択
- Google Maps URL入力
- 9枚グリッドプレビュー
- PNG出力

### P1 できれば入れる

- 画像トリミング
- CSSフィルター
- EXIF削除
- localStorage保存
- 公開レベル設定
- Google Maps URLの簡易バリデーション

### P2 後回し

- HEIC対応
- IndexedDB保存
- 複数テーマ
- OGP生成
- 公開ページ
- ログイン
- AI診断
- MapLibre / Leaflet地図表示

---

## 21. Cursorへの実装指示例

以下の方針で実装する。

```text
Next.js + TypeScript + Tailwind CSSで、my9placesというWebアプリを作ってください。

目的は、ユーザーが「自分を作った9つの場所」を9枚のカードとして作成し、最終的に1枚のSNS投稿用画像として保存できるようにすることです。

有料APIは使わないでください。Google Places API、Geocoding API、Street View API、Static Maps APIは使わないでください。
Google MapsはURL入力と外部リンクとしてのみ扱ってください。

MVPでは、ログインやサーバー保存は不要です。状態はReact stateとlocalStorageで管理してください。

必須機能：
- 9枚のカードグリッド
- 各カードの編集フォーム
- 画像アップロード
- 場所名入力
- カテゴリ選択
- 一言コメント入力
- Google Maps URL入力
- Google Mapsリンク表示ON/OFF
- 公開レベル選択
- 画像フィルター選択
- 9枚グリッドをPNGとして保存

デザインは黒背景、白文字、細い罫線、小さな英字ラベルを使った高級感のある雑誌風にしてください。

画像出力には html-to-image を使ってください。
```

---

## 22. 注意点

### Google Mapsのスクリーンショットを自動生成しない
Google Mapsの表示内容をサービス側で画像化・再配布する設計は避ける。

### ユーザー画像の位置情報に注意
画像のEXIF GPS情報は削除する。

### 自宅や職場の投稿に注意
公開レベル設定を用意する。

### URLは画像内に入れすぎない
SNS投稿画像には詳細位置を出しすぎない。

### 地図サービスにしすぎない
本質は「場所で自己紹介するカードメーカー」。

---

## 23. 完成イメージ

```text
MY 9 PLACES
あなたを作った9つの場所

┌────────┐ ┌────────┐ ┌────────┐
│01 ORIGIN│ │02 SHELTER│ │03 MEMORY│
│ [PHOTO] │ │ [PHOTO]  │ │ [PHOTO] │
│ 多磨駅  │ │ 多摩川   │ │ あの坂  │
└────────┘ └────────┘ └────────┘

┌────────┐ ┌────────┐ ┌────────┐
│04 TASTE │ │05 SECRET │ │06 WOUND │
│ [PHOTO] │ │ [PHOTO]  │ │ [PHOTO] │
└────────┘ └────────┘ └────────┘

┌────────┐ ┌────────┐ ┌────────┐
│07 LOVE  │ │08 FUTURE │ │09 ENDING│
│ [PHOTO] │ │ [PHOTO]  │ │ [PHOTO] │
└────────┘ └────────┘ └────────┘
```

---

## 24. 最終方針

my9placesは、有料APIなしでも成立する。

理由：

- 実写真はユーザーがアップロードする
- Google MapsはURLリンクとして扱う
- 場所名や記憶はユーザー自身が入力する
- 価値の中心は地図データではなく、ユーザーの記憶と9枚グリッドの見た目にある

最初に作るべきものは、地図検索サービスではなく、**写真付きの高級な9枚場所カード生成ツール**である。
