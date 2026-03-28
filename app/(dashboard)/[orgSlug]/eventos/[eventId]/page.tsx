import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { EventHub } from "@/components/sebem/event-hub";

interface PageProps {
  params: Promise<{ orgSlug: string; eventId: string }>;
}

export default async function EventoDetailPage({ params }: PageProps) {
  const { orgSlug, eventId } = await params;
  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  const event = await db.event.findFirst({
    where: { id: eventId, orgId: org.id },
    select: { id: true },
  });
  if (!event) redirect(`/${orgSlug}/eventos`);

  return <EventHub orgSlug={orgSlug} eventId={eventId} />;
}
