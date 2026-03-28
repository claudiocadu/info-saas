import { createTRPCRouter, protectedProcedure, requireOrgAccess } from "@/server/api/trpc";
import { orgSlugInput } from "@/lib/validations/sebem";

export const sebemCatalogRouter = createTRPCRouter({
  vaccines: protectedProcedure.input(orgSlugInput).query(async ({ ctx, input }) => {
    const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
    return ctx.db.vaccineCatalogItem.findMany({
      where: { orgId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }),

  procedures: protectedProcedure.input(orgSlugInput).query(async ({ ctx, input }) => {
    const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
    return ctx.db.procedureCatalogItem.findMany({
      where: { orgId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }),

  rapidTests: protectedProcedure.input(orgSlugInput).query(async ({ ctx, input }) => {
    const { orgId } = await requireOrgAccess(ctx.db, ctx.userId, input.orgSlug);
    return ctx.db.rapidTestCatalogItem.findMany({
      where: { orgId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }),
});
