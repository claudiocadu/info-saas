import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure, requireOrgAccess } from "@/server/api/trpc";
import {
  createRoomSchema,
  eventIdInput,
  orgSlugInput,
  setRoomServiceLinksSchema,
  updateRoomSchema,
} from "@/lib/validations/sebem";
import { requireEventForOrg, requireRoomForOrg } from "@/server/sebem/guards";

const roomIdInput = orgSlugInput.extend({ roomId: z.string().cuid() });

export const sebemRoomRouter = createTRPCRouter({
  list: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
    return ctx.db.eventRoom.findMany({
      where: { eventId: input.eventId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        serviceLinks: { include: { service: true } },
      },
    });
  }),

  create: protectedProcedure
    .input(eventIdInput.merge(createRoomSchema))
    .mutation(async ({ ctx, input }) => {
      await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
      try {
        return await ctx.db.eventRoom.create({
          data: {
            eventId: input.eventId,
            name: input.name,
            code: input.code,
            sortOrder: input.sortOrder ?? 0,
            isActive: input.isActive ?? true,
          },
        });
      } catch {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Já existe sala com este código neste evento.",
        });
      }
    }),

  update: protectedProcedure
    .input(roomIdInput.extend({ data: updateRoomSchema }))
    .mutation(async ({ ctx, input }) => {
      await requireRoomForOrg(ctx.db, ctx.userId, input.orgSlug, input.roomId);
      try {
        return await ctx.db.eventRoom.update({
          where: { id: input.roomId },
          data: input.data,
        });
      } catch {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Código de sala em conflito.",
        });
      }
    }),

  delete: protectedProcedure.input(roomIdInput).mutation(async ({ ctx, input }) => {
    await requireRoomForOrg(ctx.db, ctx.userId, input.orgSlug, input.roomId);
    await ctx.db.eventRoom.delete({ where: { id: input.roomId } });
    return { ok: true as const };
  }),

  /** Substitui vínculos sala ↔ serviços (coordenação). Todos os serviços devem ser do mesmo evento da sala. */
  setServiceLinks: protectedProcedure
    .input(roomIdInput.merge(setRoomServiceLinksSchema))
    .mutation(async ({ ctx, input }) => {
      const { room, event } = await requireRoomForOrg(ctx.db, ctx.userId, input.orgSlug, input.roomId);

      if (input.serviceIds.length > 0) {
        const services = await ctx.db.eventService.findMany({
          where: { id: { in: input.serviceIds }, eventId: event.id },
        });
        if (services.length !== input.serviceIds.length) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Um ou mais serviços não pertencem a este evento.",
          });
        }
      }

      await ctx.db.$transaction(async (tx) => {
        await tx.eventRoomService.deleteMany({ where: { roomId: room.id } });
        if (input.serviceIds.length > 0) {
          await tx.eventRoomService.createMany({
            data: input.serviceIds.map((serviceId) => ({
              roomId: room.id,
              serviceId,
            })),
          });
        }
      });

      return ctx.db.eventRoom.findUniqueOrThrow({
        where: { id: room.id },
        include: { serviceLinks: { include: { service: true } } },
      });
    }),
});
