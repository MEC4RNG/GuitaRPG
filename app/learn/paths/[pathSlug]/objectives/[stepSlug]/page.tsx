import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LearningObjectiveOpening } from "@/components/learning-objective-opening";
import { getLearningPath } from "@/lib/learning-paths/catalog";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";

type Props = {
  params: Promise<{ pathSlug: string; stepSlug: string }>;
  searchParams: Promise<{ stage?: string | string[] }>;
};

async function resolveObjective(params: Props["params"]) {
  const { pathSlug, stepSlug } = await params;
  const path = getLearningPath(pathSlug);
  const step = path?.steps.find((item) => item.slug === stepSlug);
  if (!path || !step) notFound();
  return { path, step };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { step } = await resolveObjective(params);
  return { title: step.title };
}

export default async function LearningObjectivePage({ params, searchParams }: Props) {
  const { path, step } = await resolveObjective(params);
  const { stage } = await searchParams;
  const selected =
    canAccessStudioAtlasPreview() && (stage === "map" || stage === "explore" || stage === "craft")
      ? stage
      : undefined;
  return <LearningObjectiveOpening path={path} step={step} stage={selected} />;
}
