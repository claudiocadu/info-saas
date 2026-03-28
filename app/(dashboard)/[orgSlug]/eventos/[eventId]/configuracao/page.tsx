import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { EventConfig } from "@/components/sebem/event-config";

interface PageProps {
  params: Promise<{ orgSlug: string; eventId: string }>;
}

export default async function EventoConfigPage({ params }: PageProps) {
  const { orgSlug, eventId } = await params;
  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  const event = await db.event.findFirst({
    where: { id: eventId, orgId: org.id },
    select: { id: true },
  });
  if (!event) redirect(`/${orgSlug}/eventos`);

  return <EventConfig orgSlug={orgSlug} eventId={eventId} />;
}
