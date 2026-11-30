import Image from "next/image";
import { CODEX_SKILL_ART } from "@/lib/ux/codex-artwork";

const sizes = {
  card: "(max-width: 47.99rem) 95vw, (max-width: 72rem) 45vw, 24rem",
  entry: "(max-width: 47.99rem) 100vw, 23rem",
  lesson: "7.25rem",
};

export function CodexSkillArtwork({
  slug,
  placement,
}: {
  slug: string;
  placement: keyof typeof sizes;
}) {
  if (!Object.hasOwn(CODEX_SKILL_ART, slug)) return null;
  const base = `/images/studio-atlas/codex/${slug.replaceAll("_", "-")}`;
  return (
    <picture className={`cv2-${placement}-artwork`}>
      <source srcSet={`${base}-640.webp 640w, ${base}-1280.webp 1280w`} sizes={sizes[placement]} />
      <Image
        src={`${base}-640.webp`}
        width={640}
        height={400}
        alt=""
        loading={placement === "entry" ? "eager" : "lazy"}
        unoptimized
      />
    </picture>
  );
}
