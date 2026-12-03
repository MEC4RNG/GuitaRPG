import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import "./learning-paths.css";

export const dynamic = "force-dynamic";

export default function LearningPathsLayout({ children }: { children: ReactNode }) {
  if (!canAccessStudioAtlasPreview()) notFound();
  return children;
}
