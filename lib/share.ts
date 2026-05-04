import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from "lz-string";
import { createEmptyPlaces } from "@/lib/project";
import type {
  ImageFilterKey,
  My9PlacesProject,
  MyPlace,
  PlacePrivacy,
  ProjectTheme,
  SuggestedImage,
  SuggestedImageSource,
} from "@/lib/types";
import { uuid } from "@/lib/uuid";

export const SHARE_HASH_PREFIX = "s=";

/**
 * React Strict Mode（開発時の二重マウント）で #s= を 1 回目が消したあと
 * 2 回目で localStorage に落ちないよう、エンコードを短時間だけ退避する。
 */
export const MY9PLACES_PENDING_SHARE_STORAGE_KEY =
  "my9places:pendingShareEncoded";
export const MAX_SHARE_CANDIDATES_PER_PLACE = 10;
/** これを超えると一部ブラウザでclipboardやURLが失敗しやすい */
export const MAX_SHARE_URL_LENGTH = 45000;

const SOURCES: SuggestedImageSource[] = [
  "wikipedia-ja",
  "wikipedia-en",
  "wikimedia-commons",
  "mapillary",
  "pexels",
  "unsplash",
];

function isSuggestedImage(v: unknown): v is SuggestedImage {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.imageUrl === "string" &&
    typeof o.pageTitle === "string" &&
    typeof o.pageUrl === "string" &&
    typeof o.source === "string" &&
    SOURCES.includes(o.source as SuggestedImageSource)
  );
}

function isPrivacy(v: unknown): v is PlacePrivacy {
  return v === "exact" || v === "area" || v === "blur" || v === "secret";
}

function isImageFilter(v: unknown): v is ImageFilterKey {
  return (
    v === "none" ||
    v === "classic" ||
    v === "memory" ||
    v === "mono" ||
    v === "night" ||
    v === "faded"
  );
}

function isTheme(v: unknown): v is ProjectTheme {
  return (
    v === "black" ||
    v === "white" ||
    v === "film" ||
    v === "rpg" ||
    v === "casefile"
  );
}

export type SharePayloadV1 = {
  v: 1;
  title: string;
  subtitle: string;
  ownerName?: string;
  theme: ProjectTheme;
  places: Array<{
    index: number;
    title: string;
    comment: string;
    googleMapsUrl?: string;
    lat?: number;
    lng?: number;
    privacy: PlacePrivacy;
    showMapLink: boolean;
    imageFilter: ImageFilterKey;
    suggestedImage?: SuggestedImage;
    suggestedImageCandidates?: SuggestedImage[];
  }>;
};

export function canShareProject(project: My9PlacesProject): boolean {
  if (!project.places || project.places.length !== 9) return false;
  return project.places.every(
    (p) =>
      p.title.trim().length > 0 &&
      p.lat !== undefined &&
      p.lng !== undefined
  );
}

/** API 受信 JSON 用。緯度経度・タイトルが揃っているか（canShareProject と同条件）。 */
export function canSharePayload(payload: SharePayloadV1): boolean {
  if (!payload.places || payload.places.length !== 9) return false;
  return payload.places.every(
    (p) =>
      typeof p.title === "string" &&
      p.title.trim().length > 0 &&
      typeof p.lat === "number" &&
      Number.isFinite(p.lat) &&
      typeof p.lng === "number" &&
      Number.isFinite(p.lng)
  );
}

/**
 * 不正な JSON を弾く。通れば sharePayloadToProject へ渡せる。
 */
export function safeParseSharePayload(raw: unknown): SharePayloadV1 | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.v !== 1) return null;
  if (typeof data.title !== "string" || typeof data.subtitle !== "string") {
    return null;
  }
  if (
    data.ownerName !== undefined &&
    typeof data.ownerName !== "string"
  ) {
    return null;
  }
  if (!isTheme(data.theme)) return null;
  if (!Array.isArray(data.places) || data.places.length !== 9) return null;
  const seen = new Set<number>();
  for (const pl of data.places) {
    if (!pl || typeof pl !== "object") return null;
    const p = pl as Record<string, unknown>;
    if (typeof p.index !== "number" || p.index < 0 || p.index > 8) {
      return null;
    }
    if (seen.has(p.index)) return null;
    seen.add(p.index);
    if (typeof p.title !== "string" || typeof p.comment !== "string") {
      return null;
    }
    if (
      p.googleMapsUrl !== undefined &&
      typeof p.googleMapsUrl !== "string"
    ) {
      return null;
    }
    if (p.lat !== undefined && typeof p.lat !== "number") return null;
    if (p.lng !== undefined && typeof p.lng !== "number") return null;
    if (!isPrivacy(p.privacy)) return null;
    if (typeof p.showMapLink !== "boolean") return null;
    if (!isImageFilter(p.imageFilter)) return null;
    if (
      p.suggestedImage !== undefined &&
      !isSuggestedImage(p.suggestedImage)
    ) {
      return null;
    }
    if (p.suggestedImageCandidates !== undefined) {
      if (!Array.isArray(p.suggestedImageCandidates)) return null;
      const n = p.suggestedImageCandidates.length;
      if (n > MAX_SHARE_CANDIDATES_PER_PLACE) return null;
      for (const c of p.suggestedImageCandidates) {
        if (!isSuggestedImage(c)) return null;
      }
    }
  }
  if (seen.size !== 9) return null;
  return data as unknown as SharePayloadV1;
}

export function projectToSharePayload(
  project: My9PlacesProject
): SharePayloadV1 {
  return {
    v: 1,
    title: project.title,
    subtitle: project.subtitle,
    ownerName: project.ownerName,
    theme: project.theme,
    places: project.places.map((p) => ({
      index: p.index,
      title: p.title,
      comment: p.comment,
      googleMapsUrl: p.googleMapsUrl,
      lat: p.lat,
      lng: p.lng,
      privacy: p.privacy,
      showMapLink: p.showMapLink,
      imageFilter: p.imageFilter,
      suggestedImage: p.suggestedImage,
      suggestedImageCandidates: p.suggestedImageCandidates?.slice(
        0,
        MAX_SHARE_CANDIDATES_PER_PLACE
      ),
    })),
  };
}

export function sharePayloadToProject(data: SharePayloadV1): My9PlacesProject {
  const now = new Date().toISOString();
  const empty = createEmptyPlaces();
  const places: MyPlace[] = empty.map((slot, i) => {
    const p = data.places.find((x) => x.index === i);
    if (!p) return slot;
    const candidates = Array.isArray(p.suggestedImageCandidates)
      ? p.suggestedImageCandidates
          .filter(isSuggestedImage)
          .slice(0, MAX_SHARE_CANDIDATES_PER_PLACE)
      : undefined;
    const sug =
      p.suggestedImage && isSuggestedImage(p.suggestedImage)
        ? p.suggestedImage
        : undefined;
    return {
      id: uuid(),
      index: i,
      title: typeof p.title === "string" ? p.title : "",
      comment: typeof p.comment === "string" ? p.comment : "",
      googleMapsUrl: typeof p.googleMapsUrl === "string" ? p.googleMapsUrl : "",
      lat: typeof p.lat === "number" ? p.lat : undefined,
      lng: typeof p.lng === "number" ? p.lng : undefined,
      privacy: isPrivacy(p.privacy) ? p.privacy : "area",
      showMapLink: Boolean(p.showMapLink),
      imageDataUrl: undefined,
      suggestedImage: sug,
      suggestedImageCandidates:
        candidates && candidates.length > 0 ? candidates : undefined,
      imageFilter: isImageFilter(p.imageFilter) ? p.imageFilter : "classic",
    };
  });

  return {
    id: uuid(),
    title: typeof data.title === "string" ? data.title : "",
    subtitle: typeof data.subtitle === "string" ? data.subtitle : "",
    ownerName: typeof data.ownerName === "string" ? data.ownerName : "",
    theme: isTheme(data.theme) ? data.theme : "black",
    places,
    createdAt: now,
    updatedAt: now,
  };
}

export function decodeShareHash(encoded: string): My9PlacesProject | null {
  const trimmed = encoded.trim();
  if (!trimmed) return null;
  try {
    const json = decompressFromEncodedURIComponent(trimmed);
    if (!json) return null;
    const data = JSON.parse(json) as SharePayloadV1;
    if (
      data.v !== 1 ||
      !Array.isArray(data.places) ||
      data.places.length !== 9
    ) {
      return null;
    }
    return sharePayloadToProject(data);
  } catch {
    return null;
  }
}

export function encodeProjectForShare(project: My9PlacesProject): string {
  const payload = projectToSharePayload(project);
  const compressed = compressToEncodedURIComponent(JSON.stringify(payload));
  if (!compressed) throw new Error("compress failed");
  return compressed;
}

export function buildShareUrl(project: My9PlacesProject): string {
  const encoded = encodeProjectForShare(project);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#${SHARE_HASH_PREFIX}${encoded}`;
}

/** 本番用: DB に紐づく短いパス（先頭スラッシュ付き） */
export const HOSTED_SHARE_PATH_PREFIX = "/s";

export function buildHostedSharePath(slug: string): string {
  return `${HOSTED_SHARE_PATH_PREFIX}/${slug}`;
}

export function buildHostedShareUrl(slug: string): string {
  if (typeof window === "undefined") {
    return buildHostedSharePath(slug);
  }
  return `${window.location.origin}${buildHostedSharePath(slug)}`;
}

/** #s=... または #share=... をパース */
export function parseShareHashFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#/, "");
  if (raw.startsWith(SHARE_HASH_PREFIX)) {
    return raw.slice(SHARE_HASH_PREFIX.length);
  }
  if (raw.startsWith("share=")) {
    return raw.slice("share=".length);
  }
  return null;
}
