"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Leafletのデフォルトマーカー画像はNext.jsだと壊れるので、CDN画像で差し替える。
const ICON_URL =
  "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png";
const ICON_RETINA_URL =
  "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png";
const SHADOW_URL =
  "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png";

if (typeof window !== "undefined") {
  // 互換性のためデフォルトIconの設定を上書き
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconUrl: ICON_URL,
    iconRetinaUrl: ICON_RETINA_URL,
    shadowUrl: SHADOW_URL,
  });
}

type Props = {
  center: { lat: number; lng: number };
  zoom: number;
  marker?: { lat: number; lng: number } | null;
  onPick: (lat: number, lng: number) => void;
};

function ClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function FlyTo({
  target,
  zoom,
}: {
  target: { lat: number; lng: number } | null | undefined;
  zoom: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), zoom), {
      duration: 0.6,
    });
  }, [target?.lat, target?.lng, zoom, map, target]);
  return null;
}

export default function MapCanvas({ center, zoom, marker, onPick }: Props) {
  const initialCenter = useMemo<[number, number]>(
    () => [center.lat, center.lng],
    // 最初のマウント時のみの初期位置として使う
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const mapRef = useRef<L.Map | null>(null);

  // 念のためアンマウント時にmap.remove()を呼び、_leaflet_idを確実に剥がす。
  // (react-leaflet 内部で実施されているが、Strict Mode等の二重マウント対策)
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {
          // 既に破棄済みでも握りつぶす
        }
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <MapContainer
      center={initialCenter}
      zoom={zoom}
      scrollWheelZoom
      className="h-full w-full"
      worldCopyJump
      ref={(instance) => {
        mapRef.current = instance ?? null;
      }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ClickHandler onPick={onPick} />
      <FlyTo target={marker ?? null} zoom={zoom} />
      {marker && <Marker position={[marker.lat, marker.lng]} />}
    </MapContainer>
  );
}
