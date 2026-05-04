"use client";

import { forwardRef } from "react";
import {
  IMAGE_FILTERS,
  imageSourceShort,
} from "@/lib/constants";
import type { My9PlacesProject, MyPlace } from "@/lib/types";

type Props = {
  project: My9PlacesProject;
};

const EXPORT_WIDTH = 1080;
const EXPORT_HEIGHT = 1350;
const OUTER_PADDING = 48;
const HEADER_HEIGHT = 168;
const FOOTER_HEIGHT = 56;
const GAP = 16;
/** タイトル1行＋コメント最大2行ぶんを常に確保（行ごとの写真エリア高さを揃える） */
const EXPORT_CARD_CAPTION_HEIGHT = 54;

/**
 * 出力画像用DOM。1080×1350pxの実寸で描画する。
 * html-to-imageでこのDOMを直接キャプチャする。
 */
export const ExportPreview = forwardRef<HTMLDivElement, Props>(
  function ExportPreview({ project }, ref) {
    const gridSize = EXPORT_WIDTH - OUTER_PADDING * 2;
    const gridHeight =
      EXPORT_HEIGHT - HEADER_HEIGHT - FOOTER_HEIGHT - OUTER_PADDING * 2;

    return (
      <div
        ref={ref}
        style={{
          width: EXPORT_WIDTH,
          height: EXPORT_HEIGHT,
          padding: OUTER_PADDING,
          background: "#ffffff",
          color: "#0a0a0a",
          fontFamily:
            "'Noto Serif JP', 'Times New Roman', Georgia, serif",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          letterSpacing: "0.01em",
        }}
      >
        <div
          style={{
            height: HEADER_HEIGHT,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            borderBottom: "1px solid rgba(0,0,0,0.18)",
            paddingBottom: 16,
          }}
        >
          <div
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 14,
              letterSpacing: "0.32em",
              color: "#6a6a6a",
            }}
          >
            {project.title}
          </div>
          <div
            style={{
              fontSize: 36,
              lineHeight: 1.15,
              marginTop: 12,
              color: "#0a0a0a",
            }}
          >
            {project.subtitle}
          </div>
          {project.ownerName && (
            <div
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12,
                letterSpacing: "0.32em",
                color: "#9a9a9a",
                marginTop: 10,
              }}
            >
              by {project.ownerName.toUpperCase()}
            </div>
          )}
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gridTemplateRows: "repeat(3, minmax(0, 1fr))",
            gap: GAP,
            paddingTop: 24,
            paddingBottom: 24,
            width: gridSize,
            height: gridHeight,
            boxSizing: "border-box",
          }}
        >
          {project.places.map((place) => (
            <ExportCard key={place.id} place={place} />
          ))}
        </div>

        <div
          style={{
            height: FOOTER_HEIGHT,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(0,0,0,0.18)",
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
            letterSpacing: "0.32em",
            color: "#9a9a9a",
          }}
        >
          <span>MY9PLACES</span>
          <span>
            {new Date(project.updatedAt).toLocaleDateString("ja-JP", {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            })}
          </span>
        </div>
      </div>
    );
  }
);

function ExportCard({ place }: { place: MyPlace }) {
  const filter =
    IMAGE_FILTERS.find((f) => f.key === place.imageFilter)?.css ?? "none";
  const number = String(place.index + 1).padStart(2, "0");
  const isSecret = place.privacy === "secret";

  return (
    <div
      style={{
        border: "1px solid rgba(0,0,0,0.18)",
        background: "#fafafa",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        padding: 10,
        minHeight: 0,
        height: "100%",
      }}
    >
      <div
        style={{
          flexShrink: 0,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 10,
          letterSpacing: "0.32em",
          color: "#9a9a9a",
        }}
      >
        {number}
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          marginTop: 8,
          marginBottom: 8,
          background: "#ededed",
          border: "1px solid rgba(0,0,0,0.12)",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {place.imageDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={place.imageDataUrl}
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter,
              display: "block",
            }}
          />
        ) : place.suggestedImage ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={place.suggestedImage.imageUrl}
              alt=""
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                filter,
                display: "block",
              }}
              crossOrigin="anonymous"
            />
            <div
              style={{
                position: "absolute",
                bottom: 4,
                right: 4,
                padding: "2px 4px",
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 7,
                letterSpacing: "0.2em",
                background: "rgba(0,0,0,0.55)",
                color: "#ffffff",
              }}
            >
              {imageSourceShort(place.suggestedImage.source)}
            </div>
          </>
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10,
              letterSpacing: "0.32em",
              color: "#b8b8b8",
            }}
          >
            NO PHOTO
          </div>
        )}
      </div>

      <div
        style={{
          flexShrink: 0,
          height: EXPORT_CARD_CAPTION_HEIGHT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            fontSize: 14,
            lineHeight: 1.2,
            color: "#0a0a0a",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {isSecret ? "—" : place.title || ""}
        </div>
        <div
          style={{
            marginTop: 4,
            fontSize: 10,
            lineHeight: 1.3,
            color: "#6a6a6a",
            flex: 1,
            minHeight: 0,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            visibility: !isSecret && place.comment ? "visible" : "hidden",
          }}
        >
          {place.comment ? `“${place.comment}”` : " "}
        </div>
      </div>
    </div>
  );
}
