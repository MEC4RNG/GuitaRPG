import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { LearningPathPage } from "@/components/learning-path-page";
import { getLearningPath, TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";
import { learningPathHref } from "@/lib/learning-paths/href";

type Props = { params: Promise<{ pathSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { pathSlug } = await params;
  return { title: getLearningPath(pathSlug)?.title ?? "Learning Paths" };
}

export default async function LearningPathDetail({ params }: Props) {
  const { pathSlug } = await params;
  const path = getLearningPath(pathSlug);
  if (!path) notFound();
  if (path.slug === TRIAD_NAVIGATOR.slug) redirect(learningPathHref(path.slug));
  return <LearningPathPage path={path} />;
}
