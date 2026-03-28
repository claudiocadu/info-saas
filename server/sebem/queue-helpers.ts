import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { QueueTicketStatus } from "@prisma/client";

const ROOM_BUSY_STATUSES: QueueTicketStatus[] = ["CALLED", "IN_SERVICE"];

export async function isRoomBusy(
  db: PrismaClient | Prisma.TransactionClient,
  roomId: string
): Promise<boolean> {
  const n = await db.queueTicket.count({
    where: {
      assignedRoomId: roomId,
      status: { in: ROOM_BUSY_STATUSES },
    },
  });
  return n > 0;
}

export async function roomServesService(
  db: PrismaClient | Prisma.TransactionClient,
  roomId: string,
  eventServiceId: string
): Promise<boolean> {
  const link = await db.eventRoomService.findFirst({
    where: { roomId, serviceId: eventServiceId },
  });
  return !!link;
}

/** Próxima senha aguardando na fila do serviço (prioridade desc, depois ordem de chegada). */
export async function findNextWaitingTicket(
  db: PrismaClient | Prisma.TransactionClient,
  eventServiceId: string
) {
  return db.queueTicket.findFirst({
    where: {
      eventServiceId,
      status: "WAITING",
    },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }, { ticketNumber: "asc" }],
  });
}

export function buildDisplayCode(serviceCode: string, ticketNumber: number): string {
  const n = ticketNumber.toString().padStart(3, "0");
  return `${serviceCode}-${n}`;
}
