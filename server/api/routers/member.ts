import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, requireOrgAccess } from "@/server/api/trpc";

const orgSlugInput = z.object({ orgSlug: z.string().min(1) });

export const memberRouter = createTRPCRouter({
  invite: protectedProcedure
    .input(orgSlugInput.extend({ email: z.string().email() }))
    .mutation(async ({ ctx, input }) => {
      const { orgId, role } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);

      if (role === "MEMBER") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Apenas admins podem convidar membros" });
      }

      const targetUser = await ctx.db.user.findUnique({ where: { email: input.email } });
      if (!targetUser) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Usuário não encontrado. Peça para ele criar uma conta primeiro.",
        });
      }

      const existing = await ctx.db.membership.findFirst({
        where: { userId: targetUser.id, orgId },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Este usuário já é membro da organização." });
      }

      return ctx.db.membership.create({
        data: { userId: targetUser.id, orgId, role: "MEMBER" },
        include: { user: true },
      });
    }),

  remove: protectedProcedure
    .input(orgSlugInput.extend({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { orgId, role, dbUserId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);

      if (role === "MEMBER") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Apenas admins podem remover membros" });
      }

      // Não pode remover a si mesmo
      if (input.userId === dbUserId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode remover a si mesmo" });
      }

      const target = await ctx.db.membership.findFirst({
        where: { userId: input.userId, orgId },
      });
      if (!target) throw new TRPCError({ code: "NOT_FOUND" });

      // OWNER não pode ser removido por ADMIN
      if (target.role === "OWNER" && role !== "OWNER") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Não é possível remover o proprietário" });
      }

      return ctx.db.membership.delete({ where: { id: target.id } });
    }),
});
