// Quest slugs have an underscore-based grammar and are unique per Player.
export function learningPathQuestSlug(pathSlug: string, stepSlug: string, version: number) {
  return `path_${pathSlug}_v${version}_step_${stepSlug}`.replaceAll("-", "_");
}
