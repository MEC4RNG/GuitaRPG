import Image from "next/image";

const workbookCovers = ["fretboard", "waveform", "harmony"] as const;
const workbookRibbons = ["brass", "teal", "wine", "slate"] as const;

export function WorkbookCover({ id, kind }: { id: string; kind: string }) {
  // Workbook UUIDs keep these details stable across edits and changes in recency.
  const seed = Number.parseInt(id.slice(-8), 16);
  const quickNotes = kind === "QUICK_NOTES";
  const cover = quickNotes ? "quill" : workbookCovers[seed % workbookCovers.length];
  const ribbon = quickNotes
    ? "brass"
    : workbookRibbons[Math.floor(seed / workbookCovers.length) % workbookRibbons.length];

  return (
    <span
      className="sa-home-workbook-cover"
      data-cover={cover}
      data-ribbon={ribbon}
      aria-hidden="true"
    >
      <Image
        src={`/images/studio-atlas/workbooks/${cover}.webp`}
        alt=""
        width={228}
        height={312}
        unoptimized
      />
    </span>
  );
}
