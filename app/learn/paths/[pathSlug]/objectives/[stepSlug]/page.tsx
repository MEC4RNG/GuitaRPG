import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LearningObjectiveOpening } from "@/components/learning-objective-opening";
import { getLearningPath } from "@/lib/learning-paths/catalog";

type Props = { params: Promise<{ pathSlug: string; stepSlug: string }> };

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

export default async function LearningObjectivePage({ params }: Props) {
  const { path, step } = await resolveObjective(params);
  return <LearningObjectiveOpening path={path} step={step} />;
}
