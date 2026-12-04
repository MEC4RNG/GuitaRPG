const pathsHref = "/learn/paths";

export function learningObjectiveHref(pathSlug: string, stepSlug: string) {
  return `${pathsHref}/${encodeURIComponent(pathSlug)}/objectives/${encodeURIComponent(stepSlug)}`;
}

export function learningPathHref(pathSlug: string, stepSlug?: string) {
  // Keep the published Triad Navigator route and step links working.
  const pathHref =
    pathSlug === "triad-navigator" ? pathsHref : `${pathsHref}/${encodeURIComponent(pathSlug)}`;
  return stepSlug ? `${pathHref}#${encodeURIComponent(stepSlug)}` : pathHref;
}
