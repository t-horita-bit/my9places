import { PROJECT_DEFAULT_SUBTITLE, PROJECT_DEFAULT_TITLE } from "./constants";
import type { My9PlacesProject, MyPlace } from "./types";
import { uuid } from "./uuid";

export function createEmptyPlaces(): MyPlace[] {
  return Array.from({ length: 9 }, (_, i) => ({
    id: uuid(),
    index: i,
    title: "",
    comment: "",
    googleMapsUrl: "",
    privacy: "area",
    showMapLink: false,
    imageDataUrl: undefined,
    imageFilter: "classic",
  }));
}

export function createEmptyProject(): My9PlacesProject {
  const now = new Date().toISOString();
  return {
    id: uuid(),
    title: PROJECT_DEFAULT_TITLE,
    subtitle: PROJECT_DEFAULT_SUBTITLE,
    ownerName: "",
    theme: "black",
    places: createEmptyPlaces(),
    createdAt: now,
    updatedAt: now,
  };
}
