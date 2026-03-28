import { TRPCError } from "@trpc/server";
import { EventStatus } from "@prisma/client";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure, requireOrgAccess } from "@/server/api/trpc";
import {
  createEventSchema,
  eventIdInput,
  orgSlugInput,
  updateEventSchema,
} from "@/lib/validations/sebem";
import { requireEventForOrg } from "@/server/sebem/guards";
import { generateTvPublicToken } from "@/server/sebem/tv-token";

export const sebemEventRouter = createTRPCRouter({
  list: protectedProcedure.input(orgSlugInput).query(async ({ ctx, input }) => {
    const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
    return ctx.db.event.findMany({
      where: { orgId },
      orderBy: { startsAt: "desc" },
    });
  }),

  get: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    const { event } = await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
    return event;
  }),

  create: protectedProcedure
    .input(orgSlugInput.merge(createEventSchema))
    .mutation(async ({ ctx, input }) => {
      const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
      return ctx.db.event.create({
        data: {
          orgId,
          name: input.name,
          startsAt: input.startsAt ?? undefined,
          endsAt: input.endsAt ?? undefined,
          status: input.status ?? EventStatus.DRAFT,
          tvPublicToken: generateTvPublicToken(),
        },
      });
    }),

  /** Gera token do painel TV se ainda não existir (ou forçar novo link). */
  ensureTvToken: protectedProcedure
    .input(eventIdInput.extend({ rotate: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { event } = await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
      if (!input.rotate && event.tvPublicToken) {
        return { id: event.id, tvPublicToken: event.tvPublicToken };
      }
      const token = generateTvPublicToken();
      return ctx.db.event.update({
        where: { id: event.id },
        data: { tvPublicToken: token },
        select: { id: true, tvPublicToken: true },
      });
    }),

  update: protectedProcedure
    .input(eventIdInput.extend({ data: updateEventSchema }))
    .mutation(async ({ ctx, input }) => {
      await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
      return ctx.db.event.update({
        where: { id: input.eventId },
        data: input.data,
      });
    }),

  delete: protectedProcedure.input(eventIdInput).mutation(async ({ ctx, input }) => {
    const { event } = await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);
    if (event.status !== EventStatus.DRAFT) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Só é possível excluir eventos em rascunho.",
      });
    }
    await ctx.db.event.delete({ where: { id: input.eventId } });
    return { ok: true as const };
  }),
});
