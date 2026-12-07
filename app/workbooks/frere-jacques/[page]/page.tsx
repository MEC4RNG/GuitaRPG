import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StarterWorkbookReader } from "@/components/starter-workbook-reader";
import { starterWorkbook } from "@/lib/workbook/frere-jacques";

export const metadata: Metadata = { title: "Frère Jacques · Starter Workbook" };

export default async function StarterWorkbookPage({
  params,
  searchParams,
}: {
  params: Promise<{ page: string }>;
  searchParams: Promise<{ reader?: string | string[] }>;
}) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { page } = await params;
  const current = starterWorkbook.pages.find((item) => item.slug === page);
  if (!current) notFound();
  const { reader } = await searchParams;
  return (
    <StarterWorkbookReader
      key={current.slug}
      slug={current.slug}
      initialExpanded={reader === "1"}
    />
  );
}
