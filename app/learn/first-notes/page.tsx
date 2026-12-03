import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { learningPathHref } from "@/lib/learning-paths/href";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import "./first-notes.css";

export const metadata: Metadata = { title: "First notes" };
export const dynamic = "force-dynamic";

const parts = [
  {
    slug: "open",
    name: "Open string",
    title: "Play your first note",
    intro:
      "An open string makes a note all by itself. You only need your picking hand for this one.",
    steps: [
      "Sit with the guitar body resting on your leg and the neck pointing to the side. Find the thinnest string.",
      "Leave the neck hand relaxed. Use a fingertip or a pick to pluck just that string once.",
      "Let the sound fade. Pluck it again, a little more softly, and listen to the difference.",
    ],
    frets: [0, 0],
    listen: "Two open-string plucks",
    next: "Try a fretted note",
  },
  {
    slug: "fret",
    name: "Fretted note",
    title: "Make the note go higher",
    intro:
      "The thin metal strips across the neck are frets. You change the note by holding a string against one of them.",
    steps: [
      "On the thinnest string, count two metal frets from the headstock, where the tuning pegs are.",
      "Put one fingertip in the space just before the second metal fret, on the headstock side. Press lightly and pluck the string.",
      "Lift your finger and pluck again. Alternate open, fretted, open, fretted. If it buzzes, move closer to the metal strip.",
    ],
    frets: [0, 2, 0, 2],
    listen: "Open string and second fret",
    next: "Try a short melody",
  },
  {
    slug: "melody",
    name: "First melody",
    title: "Play the opening of Frère Jacques",
    intro: "The first two phrases of this traditional tune use just three notes on one string.",
    steps: [
      "Use the thinnest string. Play it open, then at fret 2, then fret 4, then open again.",
      "Play one note for each count: one, two, three, four. Repeat that same phrase once.",
      "Try it slowly without the example. Then change the final note and listen to the ending you made.",
    ],
    frets: [0, 2, 4, 0],
    listen: "Opening phrase, played twice",
    next: "",
  },
] as const;

function partHref(index: number) {
  return index === 0 ? "/learn/first-notes" : `/learn/first-notes?part=${parts[index].slug}`;
}

export default async function FirstNotes({
  searchParams,
}: {
  searchParams: Promise<{ part?: string | string[] }>;
}) {
  if (!canAccessStudioAtlasPreview()) notFound();
  const { part } = await searchParams;
  const index = Math.max(
    0,
    parts.findIndex((item) => item.slug === part),
  );
  const current = parts[index];
  return (
    <article className="studio-atlas first-notes" aria-labelledby="first-notes-title">
      <Link className="text-link" href="/">
        ← Home
      </Link>
      <header className="first-notes-hero">
        <p className="sa-eyebrow">
          First notes · Step {index + 1} of {parts.length}
        </p>
        <h1 id="first-notes-title">{current.title}</h1>
        <p>{current.intro}</p>
      </header>
      <nav className="first-notes-parts" aria-label="First notes lessons">
        {parts.map((lesson, i) => (
          <Link
            key={lesson.slug}
            href={partHref(i)}
            aria-current={i === index ? "step" : undefined}
          >
            {lesson.name}
          </Link>
        ))}
      </nav>
      <div className="first-notes-grid">
        <section className="first-notes-instructions" aria-labelledby="first-notes-play">
          <h2 id="first-notes-play">With your guitar</h2>
          <ol>
            {current.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section className="sa-panel first-notes-example" aria-labelledby="first-notes-example">
          <h2 id="first-notes-example">Hear the example</h2>
          <p>{current.listen}</p>
          <ol className="first-notes-frets" aria-label="Fret numbers in playing order">
            {current.frets.map((fret, i) => (
              <li key={i}>
                <span className="sr-only">Fret </span>
                {fret}
              </li>
            ))}
          </ol>
          <p>0 means open. The example uses the high E string in standard tuning.</p>
          <audio
            key={current.slug}
            controls
            preload="none"
            src={`/audio/first-notes/${current.slug}.mp3`}
            aria-label={current.listen}
          />
        </section>
      </div>
      <div className="sa-actions first-notes-actions">
        {index < parts.length - 1 ? (
          <Link href={partHref(index + 1)} className="sa-button sa-button--primary">
            {current.next}
          </Link>
        ) : (
          <>
            <Link href="/workshop" className="sa-button sa-button--primary">
              Try this melody in Workshop
            </Link>
            <Link href="/profile#profile-learning-title" className="sa-button sa-button--secondary">
              Choose your next focus
            </Link>
          </>
        )}
        <Link href={learningPathHref("first-notes")} className="sa-button sa-button--quiet">
          Open the First Notes path
        </Link>
      </div>
    </article>
  );
}
