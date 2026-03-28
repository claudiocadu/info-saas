"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc/client";

const statusPt: Record<string, string> = {
  WAITING: "Aguardando",
  CALLED: "Chamado",
  IN_SERVICE: "Em atendimento",
  DONE: "Concluído",
  CANCELLED: "Cancelado",
};

interface EventRelatoriosProps {
  orgSlug: string;
  eventId: string;
}

export function EventRelatorios({ orgSlug, eventId }: EventRelatoriosProps) {
  const dashboard = trpc.sebem.reports.dashboard.useQuery({ orgSlug, eventId });
  const utils = trpc.useUtils();

  function downloadCsv() {
    void (async () => {
      const data = await utils.sebem.reports.exportTicketsCsv.fetch({ orgSlug, eventId });
      const blob = new Blob(["\uFEFF" + data.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      a.click();
      URL.revokeObjectURL(url);
    })();
  }

  const statusEntries = useMemo(() => {
    const d = dashboard.data?.ticketsByStatus;
    if (!d) return [];
    return Object.entries(d).sort(([a], [b]) => a.localeCompare(b));
  }, [dashboard.data?.ticketsByStatus]);

  if (dashboard.isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando relatórios…</p>;
  }

  if (dashboard.error || !dashboard.data) {
    return <p className="text-sm text-destructive">{dashboard.error?.message ?? "Erro ao carregar."}</p>;
  }

  const r = dashboard.data;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <Link
          href={`/${orgSlug}/eventos/${eventId}`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Evento
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Relatórios do evento</h1>
        <p className="text-muted-foreground">
          Totais em tempo quase real com base nas senhas e nos prontuários fechados.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="default" onClick={downloadCsv}>
          <Download className="mr-2 h-4 w-4" />
          Exportar senhas (CSV)
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total de senhas</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{r.totalTickets}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Prontuários fechados</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{r.prontuariosFechados}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5" />
            Senhas por status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {statusEntries.length === 0 ? (
              <li className="text-muted-foreground">Nenhuma senha ainda.</li>
            ) : (
              statusEntries.map(([status, count]) => (
                <li key={status} className="flex justify-between border-b border-border/60 py-1 last:border-0">
                  <span>{statusPt[status] ?? status}</span>
                  <span className="font-mono font-medium tabular-nums">{count}</span>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Senhas por serviço (fila)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {r.ticketsByService.length === 0 ? (
              <li className="text-muted-foreground">Nenhum dado.</li>
            ) : (
              r.ticketsByService.map((s) => (
                <li
                  key={s.eventServiceId}
                  className="flex justify-between border-b border-border/60 py-1 last:border-0"
                >
                  <span>
                    {s.name}{" "}
                    <span className="font-mono text-xs text-muted-foreground">({s.code})</span>
                  </span>
                  <span className="font-mono font-medium tabular-nums">{s.count}</span>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vacinas registradas no prontuário</CardTitle>
            <CardDescription>
              Contagem com base em prontuários já fechados (itens marcados na ficha).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {r.vacinasAplicadas.length === 0 ? (
                <li className="text-muted-foreground">Nenhum registro fechado com vacina.</li>
              ) : (
                r.vacinasAplicadas.map((v) => (
                  <li key={v.catalogId} className="flex justify-between">
                    <span>{v.name}</span>
                    <span className="font-mono tabular-nums">{v.count}</span>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Procedimentos registrados</CardTitle>
            <CardDescription>Prontuários fechados.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {r.procedimentosRealizados.length === 0 ? (
                <li className="text-muted-foreground">Nenhum registro fechado com procedimento.</li>
              ) : (
                r.procedimentosRealizados.map((p) => (
                  <li key={p.catalogId} className="flex justify-between">
                    <span>{p.name}</span>
                    <span className="font-mono tabular-nums">{p.count}</span>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Testes rápidos (resultados no prontuário)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {r.testesRapidos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum teste registrado em prontuário fechado.</p>
          ) : (
            r.testesRapidos.map((t) => (
              <div key={t.catalogId}>
                <p className="mb-1 text-sm font-medium">{t.name}</p>
                <ul className="ml-2 space-y-1 text-sm text-muted-foreground">
                  {t.porResultado.map((row) => (
                    <li key={row.resultado} className="flex justify-between">
                      <span>{row.resultado}</span>
                      <span className="font-mono tabular-nums">{row.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Printer className="h-5 w-5" />
            Impressão térmica
          </CardTitle>
          <CardDescription>
            A emissão de senha na triagem já oferece impressão pelo navegador. Drivers ESC/POS ou
            spooler local dependem do equipamento no local do evento; podem ser integrados depois sem
            alterar o fluxo principal.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
