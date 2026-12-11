import { notFound } from "next/navigation";
import { ALL_ITEMS, isBuilt } from "@/lib/nav";
import { ComingSoonView } from "@/views/coming-soon";

export function generateStaticParams() {
  return ALL_ITEMS.filter((i) => !isBuilt(i)).map((i) => ({ slug: i.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!ALL_ITEMS.some((i) => i.slug === slug && !isBuilt(i))) notFound();
  return <ComingSoonView slug={slug} />;
}
