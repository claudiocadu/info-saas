import { createTRPCRouter, createCallerFactory } from "@/server/api/trpc";
import { projectRouter } from "@/server/api/routers/project";
import { memberRouter } from "@/server/api/routers/member";
import { orgRouter } from "@/server/api/routers/org";
import { sebemRouter } from "@/server/api/routers/sebem";
import { tvDisplayRouter } from "@/server/api/routers/tv-display";

export const appRouter = createTRPCRouter({
  project: projectRouter,
  member: memberRouter,
  org: orgRouter,
  sebem: sebemRouter,
  tvDisplay: tvDisplayRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
