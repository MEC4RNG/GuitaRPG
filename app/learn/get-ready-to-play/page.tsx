import type { Metadata } from "next";
import Link from "next/link";

import { GetReadyTopicContent } from "@/components/get-ready-topic-content";
import { getReadyTopics, type GetReadyTopic } from "@/lib/learning-paths/get-ready";
import { learningPathHref } from "@/lib/learning-paths/href";
import { canAccessStudioAtlasPreview } from "@/lib/ux/studio-atlas-preview";

import "../first-notes/first-notes.css";
import "./get-ready.css";

export const metadata: Metadata = {
  title: "Get Ready to Play",
  description: "Learn how to hold, tune, and start playing a six-string guitar.",
};
export const dynamic = "force-dynamic";

const topics = Object.keys(getReadyTopics) as GetReadyTopic[];

function Topic({ topic, children }: { topic: GetReadyTopic; children: React.ReactNode }) {
  const titleId = topic + "-title";
  return (
    <section
      className="sa-panel get-ready-topic"
      id={topic}
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <h2 id={titleId}>{getReadyTopics[topic]}</h2>
      {children}
    </section>
  );
}

export default function GetReadyToPlay() {
  const pathsAvailable = canAccessStudioAtlasPreview();
  return (
    <article className="studio-atlas first-notes get-ready" aria-labelledby="get-ready-title">
      <header className="first-notes-hero">
        <h1 id="get-ready-title">Get Ready to Play</h1>
        <p>
          Get to know your guitar, tune it, and make your first notes ring. Jump to the topics you
          need.
        </p>
        {pathsAvailable ? (
          <Link className="sa-button sa-button--primary" href={learningPathHref("first-notes")}>
            Play Your First Melody
          </Link>
        ) : null}
      </header>
      <div className="get-ready-body">
        <nav className="get-ready-index" aria-label="Get Ready to Play topics">
          <ul>
            {topics.map((topic) => (
              <li key={topic}>
                <a href={"#" + topic}>{getReadyTopics[topic]}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="get-ready-lessons">
          {topics.map((topic) => (
            <Topic key={topic} topic={topic}>
              <GetReadyTopicContent topic={topic} />
            </Topic>
          ))}
        </div>
      </div>
    </article>
  );
}
