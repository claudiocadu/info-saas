import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "@/server/api/trpc";

const snapshotInput = z.object({
  token: z.string().min(16).max(200),
});

export const tvDisplayRouter = createTRPCRouter({
  /** Dados para o painel de TV (sem autenticação; token opaco por evento). */
  snapshot: publicProcedure.input(snapshotInput).query(async ({ ctx, input }) => {
    const event = await ctx.db.event.findFirst({
      where: { tvPublicToken: input.token },
      select: { id: true, name: true, status: true },
    });
    if (!event) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Painel não encontrado." });
    }

    const activeTickets = await ctx.db.queueTicket.findMany({
      where: {
        eventId: event.id,
        status: { in: ["CALLED", "IN_SERVICE"] },
      },
      orderBy: [{ calledAt: "desc" }],
      include: {
        animal: true,
        tutor: true,
        service: true,
        assignedRoom: true,
      },
    });

    const recentDone = await ctx.db.queueTicket.findMany({
      where: {
        eventId: event.id,
        status: "DONE",
      },
      orderBy: { completedAt: "desc" },
      take: 12,
      include: {
        animal: true,
        tutor: true,
        service: true,
        assignedRoom: true,
      },
    });

    return {
      eventName: event.name,
      eventStatus: event.status,
      activeCalls: activeTickets.map((t) => ({
        id: t.id,
        displayCode: t.displayCode,
        status: t.status,
        calledAt: t.calledAt,
        serviceName: t.service.name,
        roomCode: t.assignedRoom?.code ?? "—",
        roomName: t.assignedRoom?.name ?? "—",
        animalName: t.animal.name,
        tutorName: t.tutor.fullName,
      })),
      recentDone: recentDone.map((t) => ({
        id: t.id,
        displayCode: t.displayCode,
        completedAt: t.completedAt,
        serviceName: t.service.name,
        roomCode: t.assignedRoom?.code ?? "—",
        animalName: t.animal.name,
      })),
    };
  }),
});
