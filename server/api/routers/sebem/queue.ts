import { TRPCError } from "@trpc/server";
import { EventStatus, QueueTicketStatus } from "@prisma/client";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { eventIdInput, orgSlugInput, tutorAnimalForTicketSchema } from "@/lib/validations/sebem";
import { requireEventForOrg, requireRoomForOrg, requireTicketForOrg } from "@/server/sebem/guards";
import {
  buildDisplayCode,
  findNextWaitingTicket,
  isRoomBusy,
  roomServesService,
} from "@/server/sebem/queue-helpers";

const createTicketInput = eventIdInput
  .extend({
    eventServiceId: z.string().cuid(),
  })
  .merge(tutorAnimalForTicketSchema);

const listByServiceInput = eventIdInput.extend({
  eventServiceId: z.string().cuid(),
  status: z.nativeEnum(QueueTicketStatus).optional(),
});

const nextForRoomInput = orgSlugInput.extend({
  roomId: z.string().cuid(),
  eventServiceId: z.string().cuid(),
});

const ticketIdInput = orgSlugInput.extend({
  ticketId: z.string().cuid(),
});

export const sebemQueueRouter = createTRPCRouter({
  /** Emissão de senha na triagem (cria tutor + animal + ticket). */
  createTicket: protectedProcedure.input(createTicketInput).mutation(async ({ ctx, input }) => {
    const { event, orgId } = await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);

    if (event.status !== EventStatus.ACTIVE && event.status !== EventStatus.SCHEDULED) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "O evento precisa estar agendado ou ativo para emitir senhas.",
      });
    }

    const service = await ctx.db.eventService.findFirst({
      where: { id: input.eventServiceId, eventId: event.id, isActive: true },
    });
    if (!service) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Serviço não encontrado ou inativo neste evento.",
      });
    }

    return ctx.db.$transaction(async (tx) => {
      const tutor = await tx.tutor.create({
        data: {
          orgId,
          fullName: input.tutor.fullName,
          address: input.tutor.address ?? undefined,
          phone: input.tutor.phone ?? undefined,
        },
      });

      const animal = await tx.animal.create({
        data: {
          tutorId: tutor.id,
          name: input.animal.name,
          species: input.animal.species,
          sex: input.animal.sex ?? "UNKNOWN",
          ageLabel: input.animal.ageLabel ?? undefined,
          weightKg: input.animal.weightKg ?? undefined,
        },
      });

      const last = await tx.queueTicket.findFirst({
        where: { eventServiceId: service.id },
        orderBy: { ticketNumber: "desc" },
        select: { ticketNumber: true },
      });
      const ticketNumber = (last?.ticketNumber ?? 0) + 1;
      const displayCode = buildDisplayCode(service.code, ticketNumber);

      const ticket = await tx.queueTicket.create({
        data: {
          eventId: event.id,
          eventServiceId: service.id,
          tutorId: tutor.id,
          animalId: animal.id,
          ticketNumber,
          displayCode,
          status: "WAITING",
        },
        include: {
          service: true,
          animal: true,
          tutor: true,
        },
      });

      return ticket;
    });
  }),

  listByService: protectedProcedure.input(listByServiceInput).query(async ({ ctx, input }) => {
    await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);

    const service = await ctx.db.eventService.findFirst({
      where: { id: input.eventServiceId, eventId: input.eventId },
    });
    if (!service) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Serviço não encontrado neste evento." });
    }

    return ctx.db.queueTicket.findMany({
      where: {
        eventServiceId: input.eventServiceId,
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      include: { animal: true, tutor: true, service: true, assignedRoom: true },
    });
  }),

  /** Lista todas as senhas do evento (painel / coordenação). */
  listByEvent: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
    return ctx.db.queueTicket.findMany({
      where: { eventId: input.eventId },
      orderBy: [{ createdAt: "desc" }],
      include: { animal: true, tutor: true, service: true, assignedRoom: true },
    });
  }),

  /** Senha atualmente na sala (chamada ou em atendimento). */
  activeForRoom: protectedProcedure
    .input(
      orgSlugInput.extend({
        eventId: z.string().cuid(),
        roomId: z.string().cuid(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { room } = await requireRoomForOrg(ctx.db, ctx.userId, input.orgSlug, input.roomId);
      if (room.eventId !== input.eventId) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Sala não pertence a este evento.",
        });
      }
      return ctx.db.queueTicket.findFirst({
        where: {
          eventId: input.eventId,
          assignedRoomId: room.id,
          status: { in: ["CALLED", "IN_SERVICE"] },
        },
        orderBy: { calledAt: "desc" },
        include: { animal: true, tutor: true, service: true, assignedRoom: true },
      });
    }),

  /**
   * Próximo da fila do serviço para uma sala elegível.
   * Sala não pode ter outra senha em CHAMADO ou EM_ATENDIMENTO.
   */
  nextForRoom: protectedProcedure.input(nextForRoomInput).mutation(async ({ ctx, input }) => {
    const { room, event } = await requireRoomForOrg(ctx.db, ctx.userId, input.orgSlug, input.roomId);

    const service = await ctx.db.eventService.findFirst({
      where: { id: input.eventServiceId, eventId: event.id },
    });
    if (!service) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Serviço não encontrado neste evento." });
    }

    const serves = await roomServesService(ctx.db, room.id, service.id);
    if (!serves) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Esta sala não atende este serviço.",
      });
    }

    if (await isRoomBusy(ctx.db, room.id)) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "A sala ainda possui atendimento em andamento ou chamado.",
      });
    }

    const waiting = await findNextWaitingTicket(ctx.db, service.id);
    if (!waiting) {
      return { ticket: null };
    }

    const ticket = await ctx.db.queueTicket.update({
      where: { id: waiting.id },
      data: {
        status: "CALLED",
        assignedRoomId: room.id,
        calledAt: new Date(),
      },
      include: { animal: true, tutor: true, service: true, assignedRoom: true },
    });

    return { ticket };
  }),

  /** Inicia atendimento (CALLED → IN_SERVICE) e abre prontuário vazio se necessário. */
  startAttendance: protectedProcedure.input(ticketIdInput).mutation(async ({ ctx, input }) => {
    const { ticket } = await requireTicketForOrg(ctx.db, ctx.userId, input.orgSlug, input.ticketId);

    if (ticket.status !== "CALLED") {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "A senha precisa estar em estado chamado para iniciar o atendimento.",
      });
    }

    return ctx.db.$transaction(async (tx) => {
      const updated = await tx.queueTicket.update({
        where: { id: ticket.id },
        data: {
          status: "IN_SERVICE",
          serviceStartedAt: new Date(),
        },
        include: { animal: true, tutor: true, service: true, assignedRoom: true },
      });

      await tx.attendance.upsert({
        where: { ticketId: ticket.id },
        create: {
          ticketId: ticket.id,
          animalId: ticket.animalId,
          data: {},
        },
        update: {},
      });

      return updated;
    });
  }),

  /** Encerra atendimento (IN_SERVICE → DONE) e fecha prontuário. */
  completeTicket: protectedProcedure.input(ticketIdInput).mutation(async ({ ctx, input }) => {
    const { ticket } = await requireTicketForOrg(ctx.db, ctx.userId, input.orgSlug, input.ticketId);

    if (ticket.status !== "IN_SERVICE") {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Só é possível concluir uma senha em atendimento.",
      });
    }

    const now = new Date();
    return ctx.db.$transaction(async (tx) => {
      const updated = await tx.queueTicket.update({
        where: { id: ticket.id },
        data: {
          status: "DONE",
          completedAt: now,
        },
        include: { animal: true, tutor: true, service: true, assignedRoom: true },
      });

      await tx.attendance.updateMany({
        where: { ticketId: ticket.id },
        data: { closedAt: now },
      });

      return updated;
    });
  }),

  cancelTicket: protectedProcedure
    .input(ticketIdInput.extend({ reason: z.string().max(500).optional() }))
    .mutation(async ({ ctx, input }) => {
      const { ticket } = await requireTicketForOrg(ctx.db, ctx.userId, input.orgSlug, input.ticketId);

      if (ticket.status === "DONE" || ticket.status === "CANCELLED") {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Esta senha já foi finalizada ou cancelada.",
        });
      }

      return ctx.db.queueTicket.update({
        where: { id: ticket.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
        },
        include: { animal: true, tutor: true, service: true, assignedRoom: true },
      });
    }),
});
