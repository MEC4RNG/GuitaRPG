import type { Metadata } from "next";
import { QuestWorkshop } from "@/components/quest-workshop";

export const metadata: Metadata = { title: "Quest Journey" };

export default async function QuestJourneyPage({
  params,
}: {
  params: Promise<{ questId: string }>;
}) {
  const { questId } = await params;
  return <QuestWorkshop questId={questId} fromWorkshop={false} />;
}
