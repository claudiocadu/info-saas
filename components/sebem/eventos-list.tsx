"use client";

import Link from "next/link";
import { CalendarDays, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc/client";
import { CreateEventDialog } from "@/components/sebem/create-event-dialog";

const statusLabel: Record<string, string> = {
  DRAFT: "Rascunho",
  SCHEDULED: "Agendado",
  ACTIVE: "Ativo",
  ENDED: "Encerrado",
};

interface EventosListProps {
  orgSlug: string;
}

export function EventosList({ orgSlug }: EventosListProps) {
  const { data: events, isLoading, error } = trpc.sebem.event.list.useQuery({ orgSlug });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando eventos...</p>;
  }

  if (error) {
    return <p className="text-sm text-destructive">{error.message}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Eventos</h1>
          <p className="text-muted-foreground">
            {events?.length ?? 0} evento{(events?.length ?? 0) !== 1 ? "s" : ""}
          </p>
        </div>
        <CreateEventDialog orgSlug={orgSlug} />
      </div>

      {!events?.length ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <CalendarDays className="h-10 w-10 text-muted-foreground/40" />
          <h3 className="mt-4 text-lg font-medium">Nenhum evento ainda</h3>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Crie um evento para configurar salas, serviços e usar a triagem.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <Link key={ev.id} href={`/${orgSlug}/eventos/${ev.id}`}>
              <Card className="h-full transition-colors hover:bg-muted/40">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-tight">{ev.name}</CardTitle>
                    <Badge variant="secondary">{statusLabel[ev.status] ?? ev.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {ev.startsAt
                      ? new Date(ev.startsAt).toLocaleString("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })
                      : "Sem data"}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
