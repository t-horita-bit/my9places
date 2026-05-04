export type PlacePrivacy = "exact" | "area" | "blur" | "secret";

export type ImageFilterKey =
  | "none"
  | "classic"
  | "memory"
  | "mono"
  | "night"
  | "faded";

export type ProjectTheme = "black" | "white" | "film" | "rpg" | "casefile";

export type SuggestedImageSource =
  | "wikipedia-ja"
  | "wikipedia-en"
  | "wikimedia-commons"
  | "mapillary"
  | "pexels"
  | "unsplash";

export type SuggestedImage = {
  imageUrl: string;
  pageTitle: string;
  pageUrl: string;
  source: SuggestedImageSource;
  attribution?: string;
};

export type MyPlace = {
  id: string;
  index: number;
  title: string;
  comment: string;
  googleMapsUrl?: string;
  lat?: number;
  lng?: number;
  privacy: PlacePrivacy;
  showMapLink: boolean;
  imageDataUrl?: string;
  /** ユーザーがアップロードしていない場合のフォールバック画像（自動取得）。現在「選択中」の1枚。 */
  suggestedImage?: SuggestedImage;
  /** 自動取得した複数候補（カルーセル切り替え用）。 */
  suggestedImageCandidates?: SuggestedImage[];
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
  theme: ProjectTheme;
  places: MyPlace[];
  createdAt: string;
  updatedAt: string;
};
