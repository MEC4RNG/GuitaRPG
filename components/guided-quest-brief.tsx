import type { LearningPathStep } from "@/lib/learning-paths/catalog";

export function GuidedQuestBrief({ step }: { step: LearningPathStep }) {
  return (
    <section className="guided-quest-brief" aria-labelledby="guided-exercise-title">
      <h2 id="guided-exercise-title">With your guitar</h2>
      <ol>
        {step.instructions.map((instruction) => (
          <li key={instruction}>{instruction}</li>
        ))}
      </ol>
      <h3>Complete this Objective when you can</h3>
      <ul>
        {step.criteria.map((criterion) => (
          <li key={criterion.metric}>{criterion.label}</li>
        ))}
      </ul>
    </section>
  );
}
