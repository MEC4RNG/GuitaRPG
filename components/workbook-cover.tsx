import Image from "next/image";

type WorkbookIdentity = { id: string; kind: string };

const covers = ["fretboard", "scales", "composition", "ear-training"] as const;

export function WorkbookCover({ id, kind, sizes = "96px" }: WorkbookIdentity & { sizes?: string }) {
  // Use identity rather than the editable title or the position on the shelf.
  const seed = Number.parseInt(id.slice(-8), 16) || 0;
  const cover = kind === "QUICK_NOTES" ? "quill" : covers[seed % covers.length];
  const base = `/images/studio-atlas/workbooks/${cover}`;

  return (
    <span className="sa-home-workbook-cover" data-cover={cover} aria-hidden="true">
      <picture>
        <source srcSet={`${base}-300.webp 300w, ${base}-600.webp 600w`} sizes={sizes} />
        <Image src={`${base}-300.webp`} alt="" width={300} height={400} unoptimized />
      </picture>
    </span>
  );
}

export function WorkbookShelfJacket({ id, kind, title }: WorkbookIdentity & { title: string }) {
  return (
    <span className="wb-shelf-jacket">
      <span className="wb-shelf-display">
        <WorkbookCover id={id} kind={kind} sizes="144px" />
      </span>
      <span className="wb-shelf-title" dir="auto">
        {title}
      </span>
    </span>
  );
}
