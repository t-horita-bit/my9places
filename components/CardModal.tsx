"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { MapPin, Search, Sparkles, Trash2, Upload, X } from "lucide-react";
import {
  IMAGE_SOURCE_LABELS,
  imageSourceShort as sourceShort,
} from "@/lib/constants";
import {
  buildGoogleMapsUrl,
  reverseGeocode,
  searchPlaces,
  type GeocodeResult,
} from "@/lib/geocode";
import { cropCenterSquare, sanitizeAndCompressImage } from "@/lib/image";
import type { MyPlace, SuggestedImage } from "@/lib/types";
import { findPlaceImages } from "@/lib/wikipedia";
import type { WikipediaImage } from "@/lib/wikipedia";

const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center text-ink-400 font-mono text-[10px] tracking-ultra-wide">
      LOADING MAP…
    </div>
  ),
});

const DEFAULT_CENTER = { lat: 35.681236, lng: 139.767125 }; // 東京駅

function imageFetchKey(title: string, lat?: number, lng?: number): string {
  const t = title.trim();
  if (lat === undefined || lng === undefined) return `${t}||`;
  return `${t}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
}

type Props = {
  open: boolean;
  place: MyPlace | null;
  onClose: () => void;
  onSave: (next: MyPlace) => void;
};

export function CardModal({ open, place, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<MyPlace | null>(null);
  const [marker, setMarker] = useState<{ lat: number; lng: number } | null>(
    null
  );

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [reverseLoading, setReverseLoading] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const suggestGen = useRef(0);
  /** 最後に画像取得に成功した title+座標 キー。同一条件での再フェッチを抑止。 */
  const lastFetchedImageKey = useRef<string>("");

  const mapToCandidates = (found: WikipediaImage[]): SuggestedImage[] =>
    found.map((f) => ({
      imageUrl: f.imageUrl,
      pageTitle: f.pageTitle,
      pageUrl: f.pageUrl,
      source: f.source,
      attribution: f.attribution,
    }));

  const fetchSuggestedImage = async (
    title: string,
    coords?: { lat?: number; lng?: number }
  ) => {
    const t = title.trim();
    // タイトル無しでも座標があれば近隣探索で画像を探す
    if (!t && coords?.lat === undefined) return;
    suggestAbortRef.current?.abort();
    const ctrl = new AbortController();
    suggestAbortRef.current = ctrl;
    const myGen = suggestGen.current;
    setSuggestLoading(true);
    try {
      const found = await findPlaceImages(t, {
        lat: coords?.lat,
        lng: coords?.lng,
        signal: ctrl.signal,
        onPartial: (partial) => {
          if (ctrl.signal.aborted || partial.length === 0) return;
          const candidates = mapToCandidates(partial);
          setDraft((d) =>
            d
              ? {
                  ...d,
                  suggestedImage: candidates[0],
                  suggestedImageCandidates: candidates,
                }
              : d
          );
        },
      });
      if (ctrl.signal.aborted) return;
      if (found.length === 0) {
        setDraft((d) =>
          d
            ? {
                ...d,
                suggestedImage: undefined,
                suggestedImageCandidates: undefined,
              }
            : d
        );
        lastFetchedImageKey.current = imageFetchKey(t, coords?.lat, coords?.lng);
        return;
      }
      const candidates = mapToCandidates(found);
      setDraft((d) =>
        d
          ? {
              ...d,
              suggestedImage: candidates[0],
              suggestedImageCandidates: candidates,
            }
          : d
      );
      lastFetchedImageKey.current = imageFetchKey(t, coords?.lat, coords?.lng);
    } catch (err) {
      if ((err as Error).name !== "AbortError") console.warn(err);
    } finally {
      if (myGen === suggestGen.current) setSuggestLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !place) return;
    setDraft({ ...place });
    setMarker(
      place.lat !== undefined && place.lng !== undefined
        ? { lat: place.lat, lng: place.lng }
        : null
    );
    setQuery("");
    setResults([]);
    setSearchError(null);
    setImgError(null);
    // 既に候補が保存されていてキーが一致する場合は再フェッチしない。
    lastFetchedImageKey.current =
      place.suggestedImageCandidates && place.suggestedImageCandidates.length > 0
        ? imageFetchKey(place.title, place.lat, place.lng)
        : "";
    // place.id の変化のたびに初期化する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, place?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /**
   * 場所名(title) または 座標(lat/lng) の変化を監視して自動で画像取得。
   * 連続更新時はdebounceで最後の値だけフェッチする。
   */
  useEffect(() => {
    if (!open || !draft) return;
    const t = draft.title.trim();
    const hasCoords =
      draft.lat !== undefined && draft.lng !== undefined;
    if (!t && !hasCoords) {
      if (draft.suggestedImage || draft.suggestedImageCandidates) {
        setDraft((d) =>
          d
            ? {
                ...d,
                suggestedImage: undefined,
                suggestedImageCandidates: undefined,
              }
            : d
        );
      }
      setSuggestLoading(false);
      return;
    }
    const key = imageFetchKey(t, draft.lat, draft.lng);
    if (
      draft.suggestedImageCandidates &&
      draft.suggestedImageCandidates.length > 0 &&
      key === lastFetchedImageKey.current
    ) {
      return;
    }

    setSuggestLoading(true);
    const handle = window.setTimeout(() => {
      void fetchSuggestedImage(t, { lat: draft.lat, lng: draft.lng });
    }, 180);
    return () => {
      clearTimeout(handle);
      suggestGen.current += 1;
      suggestAbortRef.current?.abort();
      setSuggestLoading(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft?.title, draft?.lat, draft?.lng]);

  if (!open || !draft || !place) return null;

  const number = String(draft.index + 1).padStart(2, "0");
  const initialCenter = marker ?? DEFAULT_CENTER;

  const runSearch = async () => {
    const q = query.trim();
    if (!q) return;
    searchAbortRef.current?.abort();
    const ctrl = new AbortController();
    searchAbortRef.current = ctrl;
    setSearching(true);
    setSearchError(null);
    try {
      const list = await searchPlaces(q, ctrl.signal);
      setResults(list);
      if (list.length === 0) {
        setSearchError("該当する場所が見つかりませんでした。");
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      console.error(err);
      setSearchError("検索に失敗しました。");
    } finally {
      setSearching(false);
    }
  };

  const applyGeoResult = (r: GeocodeResult) => {
    setMarker({ lat: r.lat, lng: r.lng });
    setDraft((d) =>
      d
        ? {
            ...d,
            lat: r.lat,
            lng: r.lng,
            // ピン/検索結果から取得した名前で必ず上書き
            title: r.shortName,
            googleMapsUrl: buildGoogleMapsUrl(r.lat, r.lng),
            showMapLink: true,
          }
        : d
    );
    // useEffect (draft.title 監視) が画像フェッチを担当
  };

  const handleMapClick = async (lat: number, lng: number) => {
    setMarker({ lat, lng });
    setDraft((d) =>
      d
        ? {
            ...d,
            lat,
            lng,
            googleMapsUrl: buildGoogleMapsUrl(lat, lng),
            showMapLink: true,
          }
        : d
    );
    reverseAbortRef.current?.abort();
    const ctrl = new AbortController();
    reverseAbortRef.current = ctrl;
    setReverseLoading(true);
    try {
      const r = await reverseGeocode(lat, lng, ctrl.signal);
      if (r && !ctrl.signal.aborted) {
        setDraft((d) =>
          d
            ? {
                ...d,
                // ピンを立てるたびに必ず上書き
                title: r.shortName,
                googleMapsUrl: buildGoogleMapsUrl(lat, lng),
              }
            : d
        );
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") console.warn(err);
    } finally {
      setReverseLoading(false);
    }
    // useEffect (draft.title 監視) が画像フェッチを担当
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImgError(null);
    setUploading(true);
    try {
      const sanitized = await sanitizeAndCompressImage(file);
      const square = await cropCenterSquare(sanitized.dataUrl);
      setDraft((d) => (d ? { ...d, imageDataUrl: square } : d));
    } catch (err) {
      console.error(err);
      setImgError("画像の読み込みに失敗しました。");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = () => {
    if (!draft) return;
    onSave(draft);
  };

  const handleClear = () => {
    if (!confirm("このカードの内容をすべて消去しますか？")) return;
    onSave({
      ...place,
      title: "",
      comment: "",
      googleMapsUrl: "",
      lat: undefined,
      lng: undefined,
      imageDataUrl: undefined,
      suggestedImage: undefined,
      suggestedImageCandidates: undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-stretch md:items-center md:justify-center bg-ink-50/40 backdrop-blur-sm p-0 md:p-6">
      <div className="relative flex flex-col w-full md:max-w-6xl md:h-[92vh] h-full bg-ink-950 border border-ink-500/60 shadow-xl overflow-hidden">
        <header className="flex items-center justify-between px-4 py-3 border-b border-ink-500/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-[10px] tracking-ultra-wide text-ink-300">
              CARD {number}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-300 hover:text-ink-50"
            aria-label="close"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* 2カラム: 左=地図 / 右=フォーム */}
        <div className="flex-1 grid md:grid-cols-[1.15fr_1fr] md:divide-x md:divide-ink-500/60 min-h-0 overflow-y-auto md:overflow-hidden">
          {/* LEFT: 場所選択 */}
          <section className="flex flex-col p-4 gap-3 min-h-0">
            <div className="flex items-center justify-between shrink-0">
              <p className="label-en">PICK A LOCATION</p>
              {marker && (
                <span className="flex items-center gap-1 text-[10px] font-mono text-ink-300">
                  <MapPin className="w-3 h-3" />
                  {marker.lat.toFixed(5)}, {marker.lng.toFixed(5)}
                  {reverseLoading && (
                    <span className="ml-2 text-ink-400">取得中…</span>
                  )}
                </span>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runSearch();
              }}
              className="flex gap-2 shrink-0 items-center"
            >
              <input
                className="input-base flex-1"
                placeholder="場所名や住所で検索"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button
                type="submit"
                className="btn-ghost px-3 shrink-0"
                disabled={searching || query.trim().length === 0}
                aria-label="search"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
              {searching && (
                <span className="text-[10px] font-mono text-ink-400 whitespace-nowrap">
                  検索中…
                </span>
              )}
            </form>
            {results.length > 0 && (
              <p className="text-[10px] font-mono text-ink-400 shrink-0 leading-snug">
                候補 {results.length} 件（地図上の一覧からタップして選択）
              </p>
            )}
            <div className="relative flex-1 min-h-[260px] border border-ink-500/40 overflow-hidden isolate">
              <MapCanvas
                center={initialCenter}
                zoom={14}
                marker={marker}
                onPick={handleMapClick}
              />
              {/* Leaflet .leaflet-container は z-index:400 付近のため、未指定だと一覧がタイルの下に隠れる */}
              {results.length > 0 && (
                <ul className="pointer-events-auto absolute left-2 right-2 top-2 z-[1000] max-h-48 overflow-y-auto divide-y divide-ink-500/30 rounded border border-ink-500/60 bg-ink-950/95 shadow-md backdrop-blur-sm">
                  {results.map((r) => {
                    const active =
                      !!marker &&
                      Math.abs(marker.lat - r.lat) < 1e-6 &&
                      Math.abs(marker.lng - r.lng) < 1e-6;
                    return (
                      <li key={`${r.lat}-${r.lng}-${r.displayName}`}>
                        <button
                          type="button"
                          onClick={() => {
                            applyGeoResult(r);
                            setResults([]);
                          }}
                          className={[
                            "w-full text-left px-3 py-2 transition-colors",
                            active
                              ? "bg-ink-50 text-ink-900"
                              : "text-ink-100 hover:bg-ink-800/60",
                          ].join(" ")}
                        >
                          <div className="font-serif text-sm leading-snug truncate">
                            {r.shortName}
                          </div>
                          <div
                            className={[
                              "text-[10px] leading-snug line-clamp-2 mt-0.5",
                              active ? "text-ink-700" : "text-ink-400",
                            ].join(" ")}
                          >
                            {r.displayName}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {searchError && (
              <p className="text-[10px] text-amber-500 shrink-0">
                {searchError}
              </p>
            )}
          </section>

          {/* RIGHT: テキスト + 写真 */}
          <section className="flex flex-col p-4 gap-3 min-h-0 md:overflow-y-auto">
            <div className="shrink-0">
              <label className="label-en mb-1 block" htmlFor="modal-title">
                PLACE NAME
              </label>
              <input
                id="modal-title"
                className="input-base"
                placeholder="場所名(地図から自動入力)"
                value={draft.title}
                maxLength={40}
                onChange={(e) =>
                  setDraft((d) => (d ? { ...d, title: e.target.value } : d))
                }
              />
            </div>
            <div className="shrink-0">
              <label className="label-en mb-1 block" htmlFor="modal-comment">
                ONE LINE
              </label>
              <textarea
                id="modal-comment"
                className="input-base resize-none"
                rows={2}
                placeholder="ここから全部始まった"
                value={draft.comment}
                maxLength={60}
                onChange={(e) =>
                  setDraft((d) =>
                    d ? { ...d, comment: e.target.value } : d
                  )
                }
              />
              <div className="mt-0.5 text-right text-[10px] text-ink-400 font-mono">
                {draft.comment.length}/60
              </div>
            </div>

            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between mb-1 shrink-0">
                <p className="label-en">PHOTO</p>
                {!draft.imageDataUrl && suggestLoading && (
                  <span className="flex items-center gap-1 text-[10px] font-mono tracking-ultra-wide text-ink-400">
                    <Sparkles className="w-3 h-3 animate-pulse" />
                    AUTO FETCHING…
                  </span>
                )}
              </div>
              <div className="hairline aspect-square w-full max-h-[42vh] overflow-hidden bg-ink-900/60 relative shrink-0 mx-auto">
                {draft.imageDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.imageDataUrl}
                    alt={draft.title || "preview"}
                    className="h-full w-full object-cover"
                  />
                ) : draft.suggestedImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.suggestedImage.imageUrl}
                    alt={draft.suggestedImage.pageTitle}
                    className="h-full w-full object-cover"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-ink-400 text-xs font-mono tracking-ultra-wide">
                    {suggestLoading ? (
                      <>
                        <Sparkles className="w-4 h-4 animate-pulse" />
                        SEARCHING IMAGE…
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        NO IMAGE
                      </>
                    )}
                  </div>
                )}
                {!draft.imageDataUrl && draft.suggestedImage && (
                  <div className="absolute bottom-0 inset-x-0 bg-black/70 px-2 py-1 text-[9px] font-mono tracking-ultra-wide text-white flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 shrink-0">
                      <Sparkles className="w-3 h-3" />
                      AUTO · {IMAGE_SOURCE_LABELS[draft.suggestedImage.source]}
                    </span>
                    <a
                      href={draft.suggestedImage.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline truncate min-w-0"
                    >
                      {draft.suggestedImage.attribution
                        ? `© ${draft.suggestedImage.attribution}`
                        : draft.suggestedImage.pageTitle}
                    </a>
                  </div>
                )}
              </div>

              {/* 候補カルーセル */}
              {!draft.imageDataUrl &&
                draft.suggestedImageCandidates &&
                draft.suggestedImageCandidates.length > 1 && (
                  <div className="mt-2 shrink-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] font-mono tracking-ultra-wide text-ink-400">
                        CANDIDATES ({draft.suggestedImageCandidates.length})
                      </span>
                    </div>
                    <ul className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                      {draft.suggestedImageCandidates.map((cand) => {
                        const active =
                          draft.suggestedImage?.imageUrl === cand.imageUrl;
                        return (
                          <li key={cand.imageUrl} className="shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) =>
                                  d ? { ...d, suggestedImage: cand } : d
                                )
                              }
                              className={[
                                "relative block w-12 h-12 overflow-hidden border transition-all",
                                active
                                  ? "border-ink-50 ring-1 ring-ink-50"
                                  : "border-ink-500/50 hover:border-ink-200 opacity-70 hover:opacity-100",
                              ].join(" ")}
                              title={`${cand.source} · ${cand.pageTitle}`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={cand.imageUrl}
                                alt={cand.pageTitle}
                                className="w-full h-full object-cover"
                                crossOrigin="anonymous"
                                loading="lazy"
                              />
                              <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[7px] font-mono tracking-wider text-white leading-tight py-[1px] text-center truncate">
                                {sourceShort(cand.source)}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

              <div className="mt-2 flex flex-wrap items-center gap-2 shrink-0">
                {draft.imageDataUrl ? (
                  <>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? "処理中…" : "差し替え"}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        setDraft((d) =>
                          d ? { ...d, imageDataUrl: undefined } : d
                        )
                      }
                      title="自動画像に戻す"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      自動画像に戻す
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="text-[10px] font-mono tracking-ultra-wide text-ink-400 hover:text-ink-50 underline-offset-2 hover:underline"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? "処理中…" : "自分の写真でアップロードして上書き"}
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </div>
              {imgError && (
                <p className="mt-1 text-[10px] text-red-500 shrink-0">
                  {imgError}
                </p>
              )}
            </div>
          </section>
        </div>

        <footer className="border-t border-ink-500/60 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            className="text-[11px] font-mono tracking-ultra-wide text-ink-400 hover:text-red-500"
            onClick={handleClear}
          >
            CLEAR
          </button>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>
              キャンセル
            </button>
            <button type="button" className="btn-solid" onClick={handleSave}>
              保存
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
