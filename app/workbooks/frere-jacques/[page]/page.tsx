import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StarterWorkbookReader } from "@/components/starter-workbook-reader";
import { starterWorkbook } from "@/lib/workbook/frere-jacques";

export const metadata: Metadata = { title: "Frère Jacques · Starter Workbook" };

export default async function StarterWorkbookPage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { page } = await params;
  const current = starterWorkbook.pages.find((item) => item.slug === page);
  if (!current) notFound();
  return <StarterWorkbookReader key={current.slug} slug={current.slug} />;
}
