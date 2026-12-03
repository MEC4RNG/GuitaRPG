import type { Metadata } from "next";

import { LearningPathPage } from "@/components/learning-path-page";
import { TRIAD_NAVIGATOR } from "@/lib/learning-paths/catalog";

export const metadata: Metadata = { title: "Learning Paths" };

export default function LearningPathsPage() {
  return <LearningPathPage path={TRIAD_NAVIGATOR} />;
}
