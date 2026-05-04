import type {
  ImageFilterKey,
  PlacePrivacy,
  SuggestedImageSource,
} from "./types";

export const IMAGE_SOURCE_LABELS: Record<SuggestedImageSource, string> = {
  "wikipedia-ja": "WIKIPEDIA",
  "wikipedia-en": "WIKIPEDIA EN",
  "wikimedia-commons": "COMMONS",
  mapillary: "MAPILLARY",
  pexels: "PEXELS",
  unsplash: "UNSPLASH",
};

export function imageSourceShort(source: SuggestedImageSource): string {
  switch (source) {
    case "wikipedia-ja":
    case "wikipedia-en":
      return "WIKI";
    case "wikimedia-commons":
      return "COMMONS";
    case "mapillary":
      return "STREET";
    case "pexels":
      return "PEXELS";
    case "unsplash":
      return "UNSPLASH";
  }
}

export const IMAGE_FILTERS: ReadonlyArray<{
  key: ImageFilterKey;
  label: string;
  css: string;
}> = [
  { key: "none", label: "NONE", css: "none" },
  {
    key: "classic",
    label: "CLASSIC",
    css: "contrast(1.08) saturate(0.9) brightness(0.98)",
  },
  {
    key: "memory",
    label: "MEMORY",
    css: "contrast(0.95) saturate(0.75) brightness(1.03) sepia(0.12)",
  },
  { key: "mono", label: "MONO", css: "grayscale(1) contrast(1.05)" },
  {
    key: "night",
    label: "NIGHT",
    css: "brightness(0.82) contrast(1.15) saturate(0.85)",
  },
  {
    key: "faded",
    label: "FADED",
    css: "contrast(0.9) saturate(0.65) brightness(1.05)",
  },
];

export const PRIVACY_OPTIONS: ReadonlyArray<{
  key: PlacePrivacy;
  labelJa: string;
  description: string;
}> = [
  { key: "exact", labelJa: "正確に表示", description: "Google Mapsリンクを表示可能" },
  { key: "area", labelJa: "エリアのみ", description: "場所名だけ表示。詳細URLは非表示推奨" },
  { key: "blur", labelJa: "ぼかし", description: "座標や詳細位置は出さない" },
  { key: "secret", labelJa: "非公開", description: "場所名・リンクを隠す" },
];

export const STORAGE_KEY = "my9places::project::v1";

export const PROJECT_DEFAULT_TITLE = "MY 9 PLACES";
export const PROJECT_DEFAULT_SUBTITLE = "あなたを作った9つの場所";
