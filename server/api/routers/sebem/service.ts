import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  createEventServiceSchema,
  eventIdInput,
  orgSlugInput,
  updateEventServiceSchema,
} from "@/lib/validations/sebem";
import { requireEventForOrg, requireServiceForOrg } from "@/server/sebem/guards";

const serviceIdInput = orgSlugInput.extend({ serviceId: z.string().cuid() });

export const sebemServiceRouter = createTRPCRouter({
  list: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
    return ctx.db.eventService.findMany({
      where: { eventId: input.eventId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        roomLinks: { include: { room: true } },
      },
    });
  }),

  create: protectedProcedure
    .input(eventIdInput.merge(createEventServiceSchema))
    .mutation(async ({ ctx, input }) => {
      await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
      try {
        return await ctx.db.eventService.create({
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
          message: "Já existe serviço com este código neste evento.",
        });
      }
    }),

  update: protectedProcedure
    .input(serviceIdInput.extend({ data: updateEventServiceSchema }))
    .mutation(async ({ ctx, input }) => {
      await requireServiceForOrg(ctx.db, ctx.userId, input.orgSlug, input.serviceId);
      try {
        return await ctx.db.eventService.update({
          where: { id: input.serviceId },
          data: input.data,
        });
      } catch {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Código de serviço em conflito.",
        });
      }
    }),

  delete: protectedProcedure.input(serviceIdInput).mutation(async ({ ctx, input }) => {
    await requireServiceForOrg(ctx.db, ctx.userId, input.orgSlug, input.serviceId);
    await ctx.db.eventService.delete({ where: { id: input.serviceId } });
    return { ok: true as const };
  }),
});
