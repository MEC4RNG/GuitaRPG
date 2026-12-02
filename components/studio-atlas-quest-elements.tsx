import Image from "next/image";
import { AtlasDomainArtwork } from "./atlas-domain-artwork";
import Link from "next/link";
import {
  AtlasCompass,
  AtlasDomainIcon,
  AtlasStageMarker,
  type AtlasDomain,
} from "./studio-atlas-primitives";
import { questDomainIdentity } from "@/lib/ux/quest-discovery";
import type { QuestJourneyStage } from "@/lib/quest/journey-runtime";
import type { Quest } from "@/lib/quest/runtime";

export function AtlasQuestIdentity({
  quest,
  savedStage,
  journeyHeader = false,
}: {
  quest: Quest;
  savedStage?: QuestJourneyStage;
  journeyHeader?: boolean;
}) {
  const domain = questDomainIdentity(quest);
  const name = domain?.name ?? "Domain unavailable";
  const emblem = (
    <span className="sa-domain-icon" aria-hidden="true">
      {domain ? <AtlasDomainIcon domain={domain.slug as AtlasDomain} /> : <AtlasCompass />}
    </span>
  );

  if (savedStage || journeyHeader) {
    return (
      <div
        className={
          journeyHeader ? "atlas-journey-domain" : "atlas-quest-identity atlas-library-banner"
        }
        data-domain={domain?.slug}
      >
        {domain ? (
          <AtlasDomainArtwork
            slug={domain.slug}
            sizes={
              journeyHeader
                ? "(max-width: 38rem) 100vw, (max-width: 75rem) 65vw, 58rem"
                : "auto, (max-width: 40rem) 100vw, 24rem"
            }
            eager={journeyHeader}
          />
        ) : null}
        <span className="atlas-library-domain">
          {emblem}
          <span className="sr-only">Musical domain: </span>
          <strong>{name}</strong>
        </span>
        {savedStage ? (
          <span className="atlas-library-stage">
            <span className="sr-only">Saved stage: </span>
            <AtlasStageMarker stage={savedStage} />
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="atlas-quest-identity" data-domain={domain?.slug}>
      {emblem}
      <div>
        <span className="sa-eyebrow">Musical domain</span>
        <strong>{name}</strong>
      </div>
    </div>
  );
}

function DiscoveryCard({
  scene,
  title,
  description,
  action,
}: {
  scene: "ridge" | "archive" | "canyon";
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  const imagePath = `/images/studio-atlas/discovery/${scene}`;
  return (
    <article className="atlas-discovery-option" data-current={!action || undefined}>
      <div className="atlas-discovery-scene" data-scene={scene}>
        <picture>
          <source
            type="image/webp"
            srcSet={`${imagePath}-480.webp 480w, ${imagePath}-960.webp 960w`}
            sizes="auto, (max-width: 44rem) 100vw, 30vw"
          />
          <Image
            src={`${imagePath}-480.webp`}
            alt=""
            width={480}
            height={270}
            loading="lazy"
            unoptimized
          />
        </picture>
        {!action && <span className="atlas-discovery-current">Selected mode</span>}
      </div>
      <div className="atlas-discovery-copy">
        <h3>{title}</h3>
        <p>{description}</p>
        {action ? (
          <Link className="sa-button sa-button--secondary" href={action.href}>
            {action.label}
          </Link>
        ) : (
          <span className="atlas-mode-label">Generate using the action above</span>
        )}
      </div>
    </article>
  );
}

export function AtlasQuestDiscovery({ daily }: { daily: boolean }) {
  return (
    <section className="atlas-discovery" aria-labelledby="atlas-discovery-title">
      <h2 id="atlas-discovery-title">Choose your direction</h2>
      <div className="atlas-discovery-grid">
        <DiscoveryCard
          scene="ridge"
          title="Quick Quest"
          description="Generate a musical challenge, then choose whether to save it or start playing."
          action={daily ? { href: "/generate", label: "Open Quick Quest" } : undefined}
        />
        <DiscoveryCard
          scene="archive"
          title="Recommended Training"
          description="Choose a practice target based on your Skills, goals and preferred challenge level."
          action={{ href: "/training", label: "Explore Training" }}
        />
        <DiscoveryCard
          scene="canyon"
          title={daily ? "Daily challenge" : "Boredom Buster"}
          description="Give one Skill a few minutes of focused guitar practice with today's challenge."
          action={daily ? undefined : { href: "/generate?daily=1", label: "Open daily challenge" }}
        />
      </div>
      <Link className="sa-button sa-button--quiet" href="/quests">
        Browse your Quest library
      </Link>
    </section>
  );
}
