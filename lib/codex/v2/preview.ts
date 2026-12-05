import draftExcerpts from "@/domain/codex/v2/preview-excerpts.json";
import expansionR6 from "@/domain/codex/v2/draft-expansion-r6.json";
import expansionR7 from "@/domain/codex/v2/draft-expansion-r7.json";
import expansionR8 from "@/domain/codex/v2/draft-expansion-r8.json";
import foundations from "@/domain/codex/v2/draft-foundations-qa005.json";
import { parseCodexV2 } from "./content";

/** Non-production preview only. Never import this module from a public Codex resolver. */
export function readCodexV2DraftPreview() {
  const expansions = [expansionR6, expansionR7, expansionR8, foundations];
  for (const expansion of expansions) {
    if (
      expansion.schema !== draftExcerpts.schema ||
      expansion.content_version !== draftExcerpts.content_version
    ) {
      throw new Error("Invalid CODEX_CONTENT_V2: draft expansion version mismatch");
    }
  }
  return parseCodexV2(
    {
      schema: draftExcerpts.schema,
      content_version: draftExcerpts.content_version,
      entries: [
        ...draftExcerpts.entries,
        ...expansionR6.entries,
        ...expansionR7.entries,
        ...expansionR8.entries,
        ...foundations.entries,
      ],
      terms: [
        ...draftExcerpts.terms,
        ...expansionR6.terms,
        ...expansionR7.terms,
        ...expansionR8.terms,
        ...foundations.terms,
      ],
    },
    true,
  );
}
