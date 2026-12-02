import Image from "next/image";

const focalPoints: Readonly<Record<string, string>> = {
  technique: "52% 54%",
  fretboard: "54% 54%",
  harmony_theory: "53% 41%",
  rhythm: "50% 49%",
  ear_musicianship: "27% 40%",
  creativity_expression: "35% 43%",
};

export function AtlasDomainArtwork({
  slug,
  sizes,
  eager = false,
}: {
  slug: string;
  sizes: string;
  eager?: boolean;
}) {
  const path = `/images/studio-atlas/domains/${slug}`;
  return (
    <picture className="atlas-domain-picture">
      <source
        type="image/webp"
        srcSet={`${path}-640.webp 640w, ${path}.webp 1280w`}
        sizes={sizes}
      />
      <Image
        src={`${path}.webp`}
        alt=""
        width={1280}
        height={801}
        className="atlas-domain-art"
        style={{ objectPosition: focalPoints[slug] }}
        loading={eager ? "eager" : "lazy"}
        unoptimized
      />
    </picture>
  );
}
