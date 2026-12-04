import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GET_READY_HREF } from "@/lib/learning-paths/get-ready";
import { firstNotesLessons as parts } from "@/lib/learning-paths/first-notes-lessons";
import { learningPathHref } from "@/lib/learning-paths/href";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";
import "./first-notes.css";

export const metadata: Metadata = { title: "First notes" };
export const dynamic = "force-dynamic";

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
          Play Your First Melody
        </Link>
        <Link href={GET_READY_HREF} className="sa-button sa-button--quiet">
          Get Ready to Play
        </Link>
      </div>
    </article>
  );
}
