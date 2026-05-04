import { NextResponse } from "next/server";
import { Prisma } from "@/lib/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import {
  canSharePayload,
  safeParseSharePayload,
  type SharePayloadV1,
} from "@/lib/share";
import { generateShareSlug, isValidShareSlug } from "@/lib/share-slug";

export const runtime = "nodejs";

const MAX_SOURCE_KEY_LEN = 64;
const CREATE_ATTEMPTS = 8;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: Request) {
  const prisma = getPrisma();
  if (!prisma) {
    return jsonError("データベースが設定されていません。", 503);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("JSON で送信してください。", 400);
  }

  if (!body || typeof body !== "object") {
    return jsonError("不正なリクエストです。", 400);
  }

  const o = body as Record<string, unknown>;
  const payloadRaw = o.payload;
  const sourceKey =
    typeof o.sourceKey === "string"
      ? o.sourceKey.trim().slice(0, MAX_SOURCE_KEY_LEN)
      : undefined;

  if (sourceKey === "") {
    return jsonError("sourceKey が不正です。", 400);
  }

  const payload = safeParseSharePayload(payloadRaw);
  if (!payload || !canSharePayload(payload)) {
    return jsonError(
      "共有データの形式が違うか、9 枚すべてに場所名と座標がありません。",
      422
    );
  }

  const jsonPayload = JSON.parse(JSON.stringify(payload)) as SharePayloadV1;

  try {
    if (sourceKey) {
      const existing = await prisma.sharedProject.findUnique({
        where: { sourceKey },
      });
      if (existing) {
        await prisma.sharedProject.update({
          where: { sourceKey },
          data: {
            payload: jsonPayload as unknown as Prisma.InputJsonValue,
          },
        });
        return NextResponse.json({
          slug: existing.slug,
          path: `/s/${existing.slug}`,
        });
      }
    }

    for (let i = 0; i < CREATE_ATTEMPTS; i++) {
      const slug = generateShareSlug();
      if (!isValidShareSlug(slug)) continue;
      try {
        await prisma.sharedProject.create({
          data: {
            slug,
            sourceKey: sourceKey ?? null,
            payload: jsonPayload as unknown as Prisma.InputJsonValue,
          },
        });
        return NextResponse.json({ slug, path: `/s/${slug}` });
      } catch (e: unknown) {
        const code =
          e && typeof e === "object" && "code" in e
            ? String((e as { code: string }).code)
            : "";
        if (code === "P2002") continue;
        console.error("[api/share] create failed", e);
        return jsonError("保存に失敗しました。", 500);
      }
    }
    return jsonError("共有用 ID の確保に失敗しました。しばらく後にお試しください。", 500);
  } catch (e) {
    console.error("[api/share]", e);
    return jsonError("保存に失敗しました。", 500);
  }
}
