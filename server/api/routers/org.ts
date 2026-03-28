import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

export const orgRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.user.findUnique({
      where: { supabaseId: ctx.userId },
      include: {
        memberships: {
          include: { organization: true },
          orderBy: { joinedAt: "asc" },
        },
      },
    });

    return user?.memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role,
    })) ?? [];
  }),
});
