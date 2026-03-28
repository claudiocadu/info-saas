import { createTRPCRouter } from "@/server/api/trpc";
import { sebemAttendanceRouter } from "@/server/api/routers/sebem/attendance";
import { sebemCatalogRouter } from "@/server/api/routers/sebem/catalog";
import { sebemEventRouter } from "@/server/api/routers/sebem/event";
import { sebemQueueRouter } from "@/server/api/routers/sebem/queue";
import { sebemReportsRouter } from "@/server/api/routers/sebem/reports";
import { sebemRoomRouter } from "@/server/api/routers/sebem/room";
import { sebemServiceRouter } from "@/server/api/routers/sebem/service";

export const sebemRouter = createTRPCRouter({
  event: sebemEventRouter,
  room: sebemRoomRouter,
  service: sebemServiceRouter,
  queue: sebemQueueRouter,
  attendance: sebemAttendanceRouter,
  catalog: sebemCatalogRouter,
  reports: sebemReportsRouter,
});
