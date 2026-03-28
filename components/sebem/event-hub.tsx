"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ClipboardList,
  Copy,
  DoorOpen,
  Monitor,
  PlayCircle,
  RefreshCw,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc/client";
import { EventStatus } from "@prisma/client";

const statusLabel: Record<EventStatus, string> = {
  DRAFT: "Rascunho",
  SCHEDULED: "Agendado",
  ACTIVE: "Ativo",
  ENDED: "Encerrado",
};

interface EventHubProps {
  orgSlug: string;
  eventId: string;
}

export function EventHub({ orgSlug, eventId }: EventHubProps) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [origin, setOrigin] = useState("");
  const { data: event, isLoading, error } = trpc.sebem.event.get.useQuery({
    orgSlug,
    eventId,
  });

  useEffect(() => {
    setOrigin(typeof window !== "undefined" ? window.location.origin : "");
  }, []);

  const ensureTv = trpc.sebem.event.ensureTvToken.useMutation({
    onSuccess: async () => {
      await utils.sebem.event.get.invalidate({ orgSlug, eventId });
    },
  });

  const update = trpc.sebem.event.update.useMutation({
    onSuccess: async () => {
      await utils.sebem.event.get.invalidate({ orgSlug, eventId });
      await utils.sebem.event.list.invalidate({ orgSlug });
      router.refresh();
    },
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando evento...</p>;
  }

  if (error || !event) {
    return <p className="text-sm text-destructive">Evento não encontrado.</p>;
  }

  const canTriage = event.status === "ACTIVE" || event.status === "SCHEDULED";
  const canActivate = event.status === "DRAFT" || event.status === "SCHEDULED";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href={`/${orgSlug}/eventos`}
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Eventos
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{event.name}</h1>
            <Badge variant="secondary">{statusLabel[event.status]}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {event.startsAt
              ? `Início: ${new Date(event.startsAt).toLocaleString("pt-BR")}`
              : "Sem data de início"}
            {event.endsAt
              ? ` · Fim: ${new Date(event.endsAt).toLocaleString("pt-BR")}`
              : ""}
          </p>
        </div>
        {canActivate && event.status !== "ACTIVE" && (
          <Button
            onClick={() =>
              update.mutate({
                orgSlug,
                eventId,
                data: { status: EventStatus.ACTIVE },
              })
            }
            disabled={update.isPending}
          >
            <PlayCircle className="mr-2 h-4 w-4" />
            {update.isPending ? "Ativando..." : "Colocar evento ativo"}
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href={`/${orgSlug}/eventos/${eventId}/configuracao`}>
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DoorOpen className="h-5 w-5" />
                Configuração
              </CardTitle>
              <CardDescription>
                Salas de atendimento, serviços (filas) e quais salas atendem cada serviço.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link
          href={`/${orgSlug}/eventos/${eventId}/atendimento`}
          className={!canTriage ? "pointer-events-none opacity-50" : undefined}
          aria-disabled={!canTriage}
        >
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Stethoscope className="h-5 w-5" />
                Atendimento (sala)
              </CardTitle>
              <CardDescription>
                {canTriage
                  ? "Chamar próximo, prontuário e conclusão do atendimento."
                  : "Disponível quando o evento estiver agendado ou ativo."}
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link
          href={`/${orgSlug}/eventos/${eventId}/recepcao`}
          className={!canTriage ? "pointer-events-none opacity-50" : undefined}
          aria-disabled={!canTriage}
        >
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardList className="h-5 w-5" />
                Triagem e senha
              </CardTitle>
              <CardDescription>
                {canTriage
                  ? "Cadastro do tutor, animal e emissão de senha por serviço."
                  : "Disponível quando o evento estiver agendado ou ativo."}
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href={`/${orgSlug}/eventos/${eventId}/relatorios`}>
          <Card className="h-full transition-colors hover:bg-muted/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-5 w-5" />
                Relatórios
              </CardTitle>
              <CardDescription>Totais, exportação CSV e visão por serviço.</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Monitor className="h-5 w-5" />
            Painel de TV (área de espera)
          </CardTitle>
          <CardDescription>
            Link público para exibir em smart TV ou monitor — sem login. Atualização automática.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {event.tvPublicToken && origin ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 truncate rounded-md border bg-muted/50 px-3 py-2 text-xs sm:text-sm">
                {`${origin}/tv/${event.tvPublicToken}`}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void navigator.clipboard.writeText(`${origin}/tv/${event.tvPublicToken}`)
                }
              >
                <Copy className="mr-1.5 h-4 w-4" />
                Copiar
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={ensureTv.isPending}
                onClick={() => {
                  if (confirm("Isso invalida o link antigo. Continuar?")) {
                    ensureTv.mutate({ orgSlug, eventId, rotate: true });
                  }
                }}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Novo link
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              disabled={ensureTv.isPending}
              onClick={() => ensureTv.mutate({ orgSlug, eventId })}
            >
              {ensureTv.isPending ? "Gerando..." : "Gerar link do painel"}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            Eventos antigos sem token: use &quot;Gerar link&quot;. Na TV, toque em &quot;Ativar som&quot; para ouvir novas
            chamadas.
          </p>
        </CardContent>
        {event.tvPublicToken && origin && (
          <CardFooter className="pt-0">
            <Link
              href={`/tv/${encodeURIComponent(event.tvPublicToken)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Abrir painel em nova aba
            </Link>
          </CardFooter>
        )}
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-5 w-5" />
            Resumo
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Configure salas e serviços antes de liberar a triagem. Cada senha entra na fila do serviço
          escolhido.
        </CardContent>
      </Card>
    </div>
  );
}
