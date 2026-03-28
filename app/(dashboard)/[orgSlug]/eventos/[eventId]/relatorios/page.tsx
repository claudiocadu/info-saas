import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { EventRelatorios } from "@/components/sebem/event-relatorios";

interface PageProps {
  params: Promise<{ orgSlug: string; eventId: string }>;
}

export default async function EventoRelatoriosPage({ params }: PageProps) {
  const { orgSlug, eventId } = await params;
  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  const event = await db.event.findFirst({
    where: { id: eventId, orgId: org.id },
    select: { id: true },
  });
  if (!event) redirect(`/${orgSlug}/eventos`);

  return <EventRelatorios orgSlug={orgSlug} eventId={eventId} />;
}
