import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { eventIdInput } from "@/lib/validations/sebem";
import { requireEventForOrg } from "@/server/sebem/guards";
import {
  parseAttendanceData,
  toCsv,
} from "@/server/sebem/report-helpers";

export const sebemReportsRouter = createTRPCRouter({
  /** Totais e agregados para o evento (senhas, serviços, itens do prontuário fechado). */
  dashboard: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    const { event, orgId } = await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);

    const [byStatus, byService, attendancesClosed, totalTickets] = await Promise.all([
      ctx.db.queueTicket.groupBy({
        by: ["status"],
        where: { eventId: event.id },
        _count: { _all: true },
      }),
      ctx.db.queueTicket.groupBy({
        by: ["eventServiceId"],
        where: { eventId: event.id },
        _count: { _all: true },
      }),
      ctx.db.attendance.findMany({
        where: {
          closedAt: { not: null },
          ticket: { eventId: event.id },
        },
        select: { data: true },
      }),
      ctx.db.queueTicket.count({ where: { eventId: event.id } }),
    ]);

    const services = await ctx.db.eventService.findMany({
      where: { eventId: event.id },
      select: { id: true, name: true, code: true },
    });
    const serviceMap = new Map(services.map((s) => [s.id, s]));

    const ticketsByService = byService.map((row) => ({
      eventServiceId: row.eventServiceId,
      name: serviceMap.get(row.eventServiceId)?.name ?? row.eventServiceId,
      code: serviceMap.get(row.eventServiceId)?.code ?? "",
      count: row._count._all,
    }));

    const vaccineCounts = new Map<string, number>();
    const procedureCounts = new Map<string, number>();
    const rapidTestCounts = new Map<string, Map<string, number>>();

    for (const row of attendancesClosed) {
      const d = parseAttendanceData(row.data);
      for (const id of d.vaccineIds ?? []) {
        vaccineCounts.set(id, (vaccineCounts.get(id) ?? 0) + 1);
      }
      for (const id of d.procedureIds ?? []) {
        procedureCounts.set(id, (procedureCounts.get(id) ?? 0) + 1);
      }
      if (d.rapidTests) {
        for (const [testId, result] of Object.entries(d.rapidTests)) {
          const trimmed = result.trim();
          if (!trimmed) continue;
          if (!rapidTestCounts.has(testId)) rapidTestCounts.set(testId, new Map());
          const m = rapidTestCounts.get(testId)!;
          m.set(trimmed, (m.get(trimmed) ?? 0) + 1);
        }
      }
    }

    const [vaccineCatalog, procedureCatalog, rapidCatalog] = await Promise.all([
      ctx.db.vaccineCatalogItem.findMany({
        where: { orgId, id: { in: [...vaccineCounts.keys()] } },
        select: { id: true, name: true, code: true },
      }),
      ctx.db.procedureCatalogItem.findMany({
        where: { orgId, id: { in: [...procedureCounts.keys()] } },
        select: { id: true, name: true, code: true },
      }),
      ctx.db.rapidTestCatalogItem.findMany({
        where: { orgId, id: { in: [...rapidTestCounts.keys()] } },
        select: { id: true, name: true, code: true },
      }),
    ]);

    const vaccineLabel = (id: string) =>
      vaccineCatalog.find((v) => v.id === id)?.name ?? id;
    const procedureLabel = (id: string) =>
      procedureCatalog.find((p) => p.id === id)?.name ?? id;
    const rapidLabel = (id: string) =>
      rapidCatalog.find((t) => t.id === id)?.name ?? id;

    return {
      eventName: event.name,
      totalTickets,
      ticketsByStatus: Object.fromEntries(
        byStatus.map((r) => [r.status, r._count._all])
      ) as Record<string, number>,
      ticketsByService,
      prontuariosFechados: attendancesClosed.length,
      vacinasAplicadas: [...vaccineCounts.entries()].map(([id, count]) => ({
        catalogId: id,
        name: vaccineLabel(id),
        count,
      })),
      procedimentosRealizados: [...procedureCounts.entries()].map(([id, count]) => ({
        catalogId: id,
        name: procedureLabel(id),
        count,
      })),
      testesRapidos: [...rapidTestCounts.entries()].map(([testId, resultMap]) => ({
        catalogId: testId,
        name: rapidLabel(testId),
        porResultado: [...resultMap.entries()].map(([resultado, count]) => ({
          resultado,
          count,
        })),
      })),
    };
  }),

  /** CSV com uma linha por senha do evento (exportação simples). */
  exportTicketsCsv: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    await requireEventForOrg(ctx.db, ctx.userId, input.orgSlug, input.eventId);

    const tickets = await ctx.db.queueTicket.findMany({
      where: { eventId: input.eventId },
      orderBy: [{ createdAt: "asc" }],
      include: {
        service: true,
        tutor: true,
        animal: true,
        assignedRoom: true,
      },
    });

    const headers = [
      "senha",
      "numero",
      "servico",
      "status",
      "prioridade",
      "tutor",
      "telefone_tutor",
      "animal",
      "especie",
      "sala",
      "criado_em",
      "concluido_em",
    ];

    const rows = tickets.map((t) => [
      t.displayCode ?? "",
      String(t.ticketNumber),
      t.service.name,
      t.status,
      String(t.priority),
      t.tutor.fullName,
      t.tutor.phone ?? "",
      t.animal.name,
      t.animal.species,
      t.assignedRoom?.code ?? "",
      t.createdAt.toISOString(),
      t.completedAt?.toISOString() ?? "",
    ]);

    return { filename: `senhas-evento-${input.eventId.slice(0, 8)}.csv`, csv: toCsv(headers, rows) };
  }),
});
