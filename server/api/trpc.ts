import "server-only";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import { db } from "@/server/db";
import type { PrismaClient } from "@prisma/client";

export async function createTRPCContext(opts: { headers: Headers }) {
  const userId = opts.headers.get("x-user-id");

  return { db, userId };
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;

export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.userId) throw new TRPCError({ code: "UNAUTHORIZED" });
  return next({ ctx: { ...ctx, userId: ctx.userId } });
});

/**
 * Verifica que o usuário tem acesso à org e retorna orgId + role.
 * Chamar no início de cada procedure que precise de contexto de tenant.
 */
export async function requireOrgAccess(
  db: PrismaClient,
  supabaseUserId: string,
  orgSlug: string
) {
  const user = await db.user.findUnique({ where: { supabaseId: supabaseUserId } });
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });

  const membership = await db.membership.findFirst({
    where: { userId: user.id, organization: { slug: orgSlug } },
    include: { organization: true },
  });
  if (!membership) throw new TRPCError({ code: "FORBIDDEN" });

  return {
    dbUserId: user.id,
    orgId: membership.organization.id,
    role: membership.role,
  };
}
