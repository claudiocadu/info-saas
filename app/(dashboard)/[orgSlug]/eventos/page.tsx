import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { EventosList } from "@/components/sebem/eventos-list";

interface PageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function EventosPage({ params }: PageProps) {
  const { orgSlug } = await params;
  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  return <EventosList orgSlug={orgSlug} />;
}
