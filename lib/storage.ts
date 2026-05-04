"use client";

import { STORAGE_KEY } from "./constants";
import type { My9PlacesProject, MyPlace } from "./types";

/** 旧バージョンの category などを落として現在の MyPlace に合わせる */
function normalizePlace(raw: Record<string, unknown>): MyPlace {
  const { category: _removed, ...rest } = raw;
  return rest as MyPlace;
}

export function loadProject(): My9PlacesProject | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as My9PlacesProject & {
      places?: Record<string, unknown>[];
    };
    if (!parsed || !Array.isArray(parsed.places)) return null;
    return {
      ...parsed,
      places: parsed.places.map((p) => normalizePlace(p)),
    };
  } catch {
    return null;
  }
}

export function saveProject(project: My9PlacesProject): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch (err) {
    // 多くは画像Data URLによるQuotaExceededError。
    console.warn("[my9places] localStorage保存に失敗しました:", err);
  }
}

export function clearProject(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}
