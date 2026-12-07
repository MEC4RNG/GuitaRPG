import Image from "next/image";

import type { InstructionalImage } from "@/lib/learning-paths/get-ready";
import styles from "./instructional-figure.module.css";

export function InstructionalFigure({
  image,
  sizes = "(max-width: 48rem) 90vw, (max-width: 75rem) 45vw, 34rem",
}: {
  image: InstructionalImage;
  sizes?: string;
}) {
  return (
    <figure className={styles.figure}>
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes={sizes}
      />
      {image.caption && <figcaption>{image.caption}</figcaption>}
    </figure>
  );
}
