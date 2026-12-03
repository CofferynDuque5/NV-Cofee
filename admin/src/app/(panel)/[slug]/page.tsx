import { notFound } from "next/navigation";
import { ALL_ITEMS } from "@/lib/nav";
import { ComingSoonView } from "@/views/coming-soon";

export function generateStaticParams() {
  return ALL_ITEMS.filter((i) => i.phase > 1).map((i) => ({ slug: i.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ALL_ITEMS.some((i) => i.slug === slug && i.phase > 1)) notFound();
  return <ComingSoonView slug={slug} />;
}
