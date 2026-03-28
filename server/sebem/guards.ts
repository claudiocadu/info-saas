import "server-only";
import { TRPCError } from "@trpc/server";
import type { PrismaClient } from "@prisma/client";
import { requireOrgAccess } from "@/server/api/trpc";

export async function requireEventForOrg(
  db: PrismaClient,
  supabaseUserId: string,
  orgSlug: string,
  eventId: string
) {
  const access = await requireOrgAccess(db, supabaseUserId, orgSlug);
  const event = await db.event.findFirst({
    where: { id: eventId, orgId: access.orgId },
  });
  if (!event) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Evento não encontrado." });
  }
  return { ...access, event };
}

export async function requireRoomForOrg(
  db: PrismaClient,
  supabaseUserId: string,
  orgSlug: string,
  roomId: string
) {
  const access = await requireOrgAccess(db, supabaseUserId, orgSlug);
  const room = await db.eventRoom.findFirst({
    where: { id: roomId },
    include: { event: true },
  });
  if (!room || room.event.orgId !== access.orgId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Sala não encontrada." });
  }
  return { ...access, room, event: room.event };
}

export async function requireServiceForOrg(
  db: PrismaClient,
  supabaseUserId: string,
  orgSlug: string,
  serviceId: string
) {
  const access = await requireOrgAccess(db, supabaseUserId, orgSlug);
  const service = await db.eventService.findFirst({
    where: { id: serviceId },
    include: { event: true },
  });
  if (!service || service.event.orgId !== access.orgId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Serviço não encontrado." });
  }
  return { ...access, service, event: service.event };
}

export async function requireTicketForOrg(
  db: PrismaClient,
  supabaseUserId: string,
  orgSlug: string,
  ticketId: string
) {
  const access = await requireOrgAccess(db, supabaseUserId, orgSlug);
  const ticket = await db.queueTicket.findFirst({
    where: { id: ticketId },
    include: { event: true, service: true, animal: true, tutor: true },
  });
  if (!ticket || ticket.event.orgId !== access.orgId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Senha não encontrada." });
  }
  return { ...access, ticket };
}
