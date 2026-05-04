"use client";

import { ImageIcon, MapPin } from "lucide-react";
import {
  IMAGE_FILTERS,
  imageSourceShort,
} from "@/lib/constants";
import { buildGoogleMapsUrl } from "@/lib/geocode";
import type { MyPlace } from "@/lib/types";

type Props = {
  place: MyPlace;
  selected?: boolean;
  onClick?: () => void;
  /** 共有閲覧モード: タップで Google Maps を開く */
  mapsLinkOnClick?: boolean;
  /** ExportPreview等から呼ばれる時に「クリック・ホバー演出」を切る */
  inert?: boolean;
};

export function PlaceCard({
  place,
  selected,
  onClick,
  mapsLinkOnClick = false,
  inert = false,
}: Props) {
  const filter = IMAGE_FILTERS.find((f) => f.key === place.imageFilter) ??
    IMAGE_FILTERS[0];

  const number = String(place.index + 1).padStart(2, "0");

  const isSecret = place.privacy === "secret";
  const titleDisplay = isSecret ? "—" : place.title || "";
  const commentDisplay = isSecret ? "" : place.comment;

  const openGoogleMaps = () => {
    if (place.lat !== undefined && place.lng !== undefined) {
      const url = buildGoogleMapsUrl(place.lat, place.lng);
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    const g = place.googleMapsUrl?.trim();
    if (g) window.open(g, "_blank", "noopener,noreferrer");
  };

  const handleActivate = () => {
    if (mapsLinkOnClick) openGoogleMaps();
    else onClick?.();
  };

  const Wrapper: "button" | "div" = inert ? "div" : "button";

  return (
    <Wrapper
      type={inert ? undefined : "button"}
      onClick={inert ? undefined : handleActivate}
      className={[
        "group relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden text-left",
        "bg-ink-950 border transition-colors",
        selected ? "border-ink-50" : "border-ink-500/60",
        inert ? "" : "hover:border-ink-200 cursor-pointer",
      ].join(" ")}
      aria-label={
        mapsLinkOnClick ? "Google Mapsで場所を開く" : undefined
      }
    >
      <div className="flex shrink-0 items-center justify-between px-2 pt-1.5">
        <span className="font-mono text-[9px] text-ink-300 tracking-wide">
          {number}
        </span>
        {place.lat !== undefined && place.lng !== undefined && (
          <MapPin className="w-3 h-3 text-ink-100" aria-hidden />
        )}
      </div>

      <div className="relative mx-1.5 my-1 min-h-0 flex-1 overflow-hidden bg-ink-800/40 border border-ink-500/40">
        {place.imageDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={place.imageDataUrl}
            alt={place.title || `place ${number}`}
            className="h-full w-full object-cover"
            style={{ filter: filter.css }}
            draggable={false}
          />
        ) : place.suggestedImage ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={place.suggestedImage.imageUrl}
              alt={place.suggestedImage.pageTitle}
              className="h-full w-full object-cover"
              style={{ filter: filter.css }}
              crossOrigin="anonymous"
              draggable={false}
            />
            <span className="absolute bottom-1 right-1 px-1 py-0.5 text-[7px] font-mono tracking-ultra-wide bg-black/60 text-white">
              {imageSourceShort(place.suggestedImage.source)}
            </span>
          </>
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center text-ink-400 gap-2">
            <ImageIcon className="w-5 h-5" />
            <span className="font-mono text-[9px] tracking-ultra-wide">
              UPLOAD PHOTO
            </span>
          </div>
        )}
      </div>

      <div className="flex-shrink-0 space-y-0.5 px-2 pb-2 pt-0">
        <div className="min-h-[1.125rem] font-serif text-[13px] leading-tight truncate">
          {titleDisplay || (
            <span className="text-ink-400">場所を追加</span>
          )}
        </div>
        <div
          className={[
            "h-[2.25rem] font-serif text-[10px] text-ink-300 leading-snug line-clamp-2",
            commentDisplay ? "" : "invisible",
          ].join(" ")}
          aria-hidden={!commentDisplay}
        >
          {commentDisplay ? `“${commentDisplay}”` : "\u00a0"}
        </div>
      </div>
    </Wrapper>
  );
}
