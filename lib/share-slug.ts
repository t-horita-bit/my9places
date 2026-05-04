import { customAlphabet } from "nanoid";

const alphabet = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  12
);

export function generateShareSlug(): string {
  return alphabet();
}

/** 共有パス用スラッグ（12 文字 [a-z0-9]） */
export const SHARE_SLUG_REGEX = /^[a-z0-9]{12}$/;

export function isValidShareSlug(s: string): boolean {
  return SHARE_SLUG_REGEX.test(s);
}
