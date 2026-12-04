export const GET_READY_HREF = "/learn/get-ready-to-play";

export const getReadyTopics = {
  "get-to-know-your-guitar": "Get to Know Your Guitar",
  "get-comfortable": "Get Comfortable",
  "tune-your-guitar": "Tune Your Guitar",
  "prepare-your-hands": "Prepare Your Hands",
  "read-guitar-tablature": "Read Guitar Tablature",
} as const;

export type GetReadyTopic = keyof typeof getReadyTopics;

export function getReadyTopicHref(topic: GetReadyTopic) {
  return `${GET_READY_HREF}#${topic}`;
}

const firstMelodyTopics = new Map<string, GetReadyTopic>([
  ["your-first-clean-notes", "prepare-your-hands"],
  ["find-a-steady-pulse", "read-guitar-tablature"],
  ["play-frere-jacques", "read-guitar-tablature"],
  ["make-the-phrase-your-own", "read-guitar-tablature"],
]);

export function firstMelodyReadyTopic(stepSlug: string): GetReadyTopic | undefined {
  return firstMelodyTopics.get(stepSlug);
}
