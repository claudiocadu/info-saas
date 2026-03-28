import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, requireOrgAccess } from "@/server/api/trpc";
import { createProjectSchema, updateProjectSchema } from "@/lib/validations";

const orgSlugInput = z.object({ orgSlug: z.string().min(1) });

export const projectRouter = createTRPCRouter({
  list: protectedProcedure
    .input(orgSlugInput)
    .query(async ({ ctx, input }) => {
      const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
      return ctx.db.project.findMany({
        where: { orgId },
        orderBy: { createdAt: "desc" },
      });
    }),

  create: protectedProcedure
    .input(orgSlugInput.merge(createProjectSchema))
    .mutation(async ({ ctx, input }) => {
      const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
      return ctx.db.project.create({
        data: { name: input.name, slug: input.slug, orgId },
      });
    }),

  update: protectedProcedure
    .input(orgSlugInput.extend({ id: z.string(), data: updateProjectSchema }))
    .mutation(async ({ ctx, input }) => {
      const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
      const project = await ctx.db.project.findFirst({
        where: { id: input.id, orgId },
      });
      if (!project) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.project.update({ where: { id: input.id }, data: input.data });
    }),

  delete: protectedProcedure
    .input(orgSlugInput.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
      const project = await ctx.db.project.findFirst({
        where: { id: input.id, orgId },
      });
      if (!project) throw new TRPCError({ code: "NOT_FOUND" });
      return ctx.db.project.delete({ where: { id: input.id } });
    }),
});
