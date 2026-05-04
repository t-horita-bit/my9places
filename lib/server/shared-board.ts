import { getPrisma } from "@/lib/prisma";
import {
  canSharePayload,
  safeParseSharePayload,
  sharePayloadToProject,
} from "@/lib/share";
import type { My9PlacesProject } from "@/lib/types";

export async function loadSharedBoardBySlug(
  slug: string
): Promise<My9PlacesProject | null> {
  const prisma = getPrisma();
  if (!prisma) return null;
  const row = await prisma.sharedProject.findUnique({ where: { slug } });
  if (!row) return null;
  const parsed = safeParseSharePayload(row.payload);
  if (!parsed || !canSharePayload(parsed)) return null;
  return sharePayloadToProject(parsed);
}
