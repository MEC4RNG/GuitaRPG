import type { Metadata } from "next";

import { SkillsProgressionSurface } from "@/components/skills-progression-surface";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";

export const metadata: Metadata = { title: "Skills" };

export default function SkillsPage() {
  return <SkillsProgressionSurface pathsAvailable={canAccessStudioAtlasPreview()} />;
}
