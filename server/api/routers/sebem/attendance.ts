import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { orgSlugInput } from "@/lib/validations/sebem";
import { requireTicketForOrg } from "@/server/sebem/guards";

const ticketIdInput = orgSlugInput.extend({
  ticketId: z.string().cuid(),
});

export const sebemAttendanceRouter = createTRPCRouter({
  get: protectedProcedure.input(ticketIdInput).query(async ({ ctx, input }) => {
    const { ticket } = await requireTicketForOrg(ctx.db, ctx.userId, input.orgSlug, input.ticketId);
    return ctx.db.attendance.findUnique({
      where: { ticketId: ticket.id },
      include: { animal: true, ticket: { include: { service: true, tutor: true } } },
    });
  }),

  /** Mescla JSON no prontuário (rascunho incremental). */
  patchData: protectedProcedure
    .input(
      ticketIdInput.extend({
        data: z.record(z.string(), z.unknown()),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { ticket } = await requireTicketForOrg(ctx.db, ctx.userId, input.orgSlug, input.ticketId);

      const existing = await ctx.db.attendance.findUnique({ where: { ticketId: ticket.id } });
      if (!existing) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Inicie o atendimento antes de editar o prontuário.",
        });
      }

      const prev = (existing.data as Record<string, unknown>) ?? {};
      const merged = { ...prev, ...input.data };
      const asJson = JSON.parse(JSON.stringify(merged)) as Prisma.InputJsonValue;

      return ctx.db.attendance.update({
        where: { ticketId: ticket.id },
        data: { data: asJson },
      });
    }),
});
