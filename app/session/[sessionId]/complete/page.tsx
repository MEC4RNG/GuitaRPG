import { ResultCompletionSurface } from "@/components/result-completion-surface";

import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";

export default async function CompleteSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return (
    <ResultCompletionSurface
      sessionId={sessionId}
      learningPathsEnabled={canAccessStudioAtlasPreview()}
    />
  );
}
