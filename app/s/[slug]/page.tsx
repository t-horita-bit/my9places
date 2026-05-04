import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { My9PlacesApp } from "@/components/My9PlacesApp";
import { loadSharedBoardBySlug } from "@/lib/server/shared-board";
import { isValidShareSlug } from "@/lib/share-slug";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidShareSlug(slug)) {
    return { title: "Not found — MY9PLACES" };
  }
  const project = await loadSharedBoardBySlug(slug);
  if (!project) return { title: "Not found — MY9PLACES" };
  return {
    title: `${project.subtitle} — MY9PLACES`,
    description: `${project.title} · 9つの場所`,
  };
}

export default async function SharedBoardPage({ params }: Props) {
  const { slug } = await params;
  if (!isValidShareSlug(slug)) notFound();
  const project = await loadSharedBoardBySlug(slug);
  if (!project) notFound();
  return (
    <My9PlacesApp
      mode="hosted-share"
      serverProject={project}
      hostedSlug={slug}
    />
  );
}
