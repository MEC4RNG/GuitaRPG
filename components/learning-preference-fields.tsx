import { learningFocusOptions, type LearningFocus } from "@/lib/onboarding/learning-preferences";

type Props = {
  experience: string;
  onExperience: (value: string) => void;
  focus: LearningFocus | null;
  onFocus: (focus: LearningFocus | null) => void;
  interest: string;
  onInterest: (value: string) => void;
};

export function LearningPreferenceFields({
  experience,
  onExperience,
  focus,
  onFocus,
  interest,
  onInterest,
}: Props) {
  return (
    <>
      <label>
        How much guitar have you played?
        <select value={experience} onChange={(event) => onExperience(event.target.value)}>
          <option value="UNSPECIFIED">Choose later</option>
          <option value="NEW_TO_GUITAR">I’m starting from the beginning</option>
          <option value="SOME_EXPERIENCE">I know some basics</option>
          <option value="EXPERIENCED">I’ve been playing for a while</option>
        </select>
      </label>
      <label>
        What would you like to do first?
        <select
          value={focus ?? ""}
          onChange={(event) =>
            onFocus(
              learningFocusOptions.find((option) => option.id === event.target.value)?.id ?? null,
            )
          }
        >
          <option value="">Help me choose</option>
          {learningFocusOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="onboarding__wide">
        A song, artist, or style you like (optional)
        <input
          value={interest}
          onChange={(event) => onInterest(event.target.value)}
          maxLength={160}
          placeholder="For example, blues rhythm guitar"
        />
      </label>
    </>
  );
}
