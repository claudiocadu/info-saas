"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PhoneForwarded,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { trpc } from "@/lib/trpc/client";

type Vitals = {
  temperatureC?: string;
  tpcSeconds?: string;
  hydrationPercent?: string;
  mucosa?: string;
  abdominalPalpation?: string;
};

type Symptoms = {
  ectoparasites?: boolean;
  bodyScore?: string;
  diarrhea?: boolean;
  vomit?: boolean;
  skinLesions?: boolean;
  eyeLesions?: boolean;
};

type FormState = {
  vitals: Vitals;
  symptoms: Symptoms;
  vaccineIds: string[];
  procedureIds: string[];
  rapidTests: Record<string, string>;
};

const emptyForm = (): FormState => ({
  vitals: {},
  symptoms: {},
  vaccineIds: [],
  procedureIds: [],
  rapidTests: {},
});

function parseFormFromJson(raw: unknown): FormState {
  if (!raw || typeof raw !== "object") return emptyForm();
  const o = raw as Record<string, unknown>;
  return {
    vitals: (o.vitals as Vitals) ?? {},
    symptoms: (o.symptoms as Symptoms) ?? {},
    vaccineIds: Array.isArray(o.vaccineIds) ? (o.vaccineIds as string[]) : [],
    procedureIds: Array.isArray(o.procedureIds) ? (o.procedureIds as string[]) : [],
    rapidTests:
      o.rapidTests && typeof o.rapidTests === "object"
        ? (o.rapidTests as Record<string, string>)
        : {},
  };
}

interface AtendimentoPanelProps {
  orgSlug: string;
  eventId: string;
}

export function AtendimentoPanel({ orgSlug, eventId }: AtendimentoPanelProps) {
  const [roomId, setRoomId] = useState("");
  const [serviceForNext, setServiceForNext] = useState("");

  const roomsQ = trpc.sebem.room.list.useQuery(
    { orgSlug, eventId },
    { refetchInterval: 10_000 }
  );

  const activeTicket = trpc.sebem.queue.activeForRoom.useQuery(
    { orgSlug, eventId, roomId },
    { enabled: !!roomId, refetchInterval: 3000 }
  );

  const waitingList = trpc.sebem.queue.listByService.useQuery(
    {
      orgSlug,
      eventId,
      eventServiceId: serviceForNext,
      status: "WAITING",
    },
    { enabled: !!serviceForNext, refetchInterval: 4000 }
  );

  const vaccinesQ = trpc.sebem.catalog.vaccines.useQuery({ orgSlug });
  const proceduresQ = trpc.sebem.catalog.procedures.useQuery({ orgSlug });
  const rapidTestsQ = trpc.sebem.catalog.rapidTests.useQuery({ orgSlug });

  const attendanceQ = trpc.sebem.attendance.get.useQuery(
    { orgSlug, ticketId: activeTicket.data?.id ?? "" },
    {
      enabled: !!activeTicket.data?.id && activeTicket.data.status === "IN_SERVICE",
    }
  );

  const [form, setForm] = useState<FormState>(emptyForm());

  useEffect(() => {
    const t = activeTicket.data;
    if (!t) {
      setForm(emptyForm());
      return;
    }
    if (t.status === "CALLED") {
      setForm(emptyForm());
      return;
    }
    if (t.status === "IN_SERVICE" && attendanceQ.data?.data != null) {
      setForm(parseFormFromJson(attendanceQ.data.data));
    }
  }, [activeTicket.data?.id, activeTicket.data?.status, attendanceQ.data?.data]);

  const roomServices = useMemo(() => {
    const room = roomsQ.data?.find((r) => r.id === roomId);
    if (!room) return [];
    return room.serviceLinks.map((l) => l.service).filter((s) => s.isActive);
  }, [roomsQ.data, roomId]);

  useEffect(() => {
    if (!serviceForNext && roomServices.length === 1) {
      setServiceForNext(roomServices[0].id);
    }
  }, [roomServices, serviceForNext]);

  const utils = trpc.useUtils();

  const nextMutation = trpc.sebem.queue.nextForRoom.useMutation({
    onSuccess: async () => {
      await utils.sebem.queue.activeForRoom.invalidate({ orgSlug, eventId, roomId });
      await utils.sebem.queue.listByService.invalidate({
        orgSlug,
        eventId,
        eventServiceId: serviceForNext,
      });
    },
  });

  const startMutation = trpc.sebem.queue.startAttendance.useMutation({
    onSuccess: async (_, vars) => {
      await utils.sebem.queue.activeForRoom.invalidate({ orgSlug, eventId, roomId });
      await utils.sebem.attendance.get.invalidate({
        orgSlug,
        ticketId: vars.ticketId,
      });
    },
  });

  const completeMutation = trpc.sebem.queue.completeTicket.useMutation({
    onSuccess: async () => {
      setForm(emptyForm());
      await utils.sebem.queue.activeForRoom.invalidate({ orgSlug, eventId, roomId });
    },
  });

  const cancelMutation = trpc.sebem.queue.cancelTicket.useMutation({
    onSuccess: async () => {
      setForm(emptyForm());
      await utils.sebem.queue.activeForRoom.invalidate({ orgSlug, eventId, roomId });
    },
  });

  const patchMutation = trpc.sebem.attendance.patchData.useMutation({
    onSuccess: async (_, vars) => {
      await utils.sebem.attendance.get.invalidate({
        orgSlug,
        ticketId: vars.ticketId,
      });
    },
  });

  const ticket = activeTicket.data;
  const waitingCount = waitingList.data?.length ?? 0;
  const roomBusy = !!ticket;

  function toggleId(list: string[], id: string, on: boolean) {
    const s = new Set(list);
    if (on) s.add(id);
    else s.delete(id);
    return [...s];
  }

  function handleSaveProntuario() {
    if (!ticket?.id || ticket.status !== "IN_SERVICE") return;
    patchMutation.mutate({
      orgSlug,
      ticketId: ticket.id,
      data: {
        vitals: form.vitals,
        symptoms: form.symptoms,
        vaccineIds: form.vaccineIds,
        procedureIds: form.procedureIds,
        rapidTests: form.rapidTests,
      },
    });
  }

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
        <h1 className="text-2xl font-bold tracking-tight">Atendimento na sala</h1>
        <p className="text-muted-foreground">
          Escolha a sala, chame o próximo da fila por serviço, registre o prontuário e conclua.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sala</CardTitle>
          <CardDescription>Consultório ou estação onde você está atendendo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <select
            className="flex h-8 w-full max-w-md rounded-lg border border-input bg-transparent px-2.5 text-sm"
            value={roomId}
            onChange={(e) => {
              setRoomId(e.target.value);
              setServiceForNext("");
            }}
          >
            <option value="">Selecione a sala...</option>
            {(roomsQ.data ?? []).map((r) => (
              <option key={r.id} value={r.id} disabled={!r.isActive}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
          {roomId && roomServices.length === 0 && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Esta sala não tem serviços vinculados. Configure em Configuração do evento.
            </p>
          )}
        </CardContent>
      </Card>

      {roomId && roomServices.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <PhoneForwarded className="h-5 w-5" />
              Fila e chamada
            </CardTitle>
            <CardDescription>
              Serviço para o qual você vai chamar o próximo. Aguardando:{" "}
              <strong>{serviceForNext ? waitingCount : "—"}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="space-y-1.5 min-w-[200px]">
                <Label>Serviço (fila)</Label>
                <select
                  className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  value={serviceForNext}
                  onChange={(e) => setServiceForNext(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {roomServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Button
                  type="button"
                  disabled={
                    !serviceForNext ||
                    nextMutation.isPending ||
                    roomBusy ||
                    !roomId
                  }
                  onClick={() =>
                    nextMutation.mutate({
                      orgSlug,
                      roomId,
                      eventServiceId: serviceForNext,
                    })
                  }
                >
                  {nextMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Chamar próximo"
                  )}
                </Button>
                {nextMutation.error && (
                  <p className="text-sm text-destructive max-w-md">{nextMutation.error.message}</p>
                )}
              </div>
            </div>

            {ticket && (
              <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div>
                    <p className="text-2xl font-mono font-bold tracking-wider">
                      {ticket.displayCode ?? ticket.id.slice(0, 8)}
                    </p>
                    <p className="text-sm text-muted-foreground">{ticket.service.name}</p>
                  </div>
                  <Badge variant={ticket.status === "IN_SERVICE" ? "default" : "secondary"}>
                    {ticket.status === "CALLED"
                      ? "Chamado"
                      : ticket.status === "IN_SERVICE"
                        ? "Em atendimento"
                        : ticket.status}
                  </Badge>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 text-sm">
                  <div className="flex items-start gap-2">
                    <UserRound className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{ticket.tutor.fullName}</p>
                      <p className="text-muted-foreground">{ticket.tutor.phone ?? "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Stethoscope className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{ticket.animal.name}</p>
                      <p className="text-muted-foreground">
                        {ticket.animal.species}
                        {ticket.animal.ageLabel ? ` · ${ticket.animal.ageLabel}` : ""}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {ticket.status === "CALLED" && (
                    <>
                      <Button
                        type="button"
                        onClick={() =>
                          startMutation.mutate({ orgSlug, ticketId: ticket.id })
                        }
                        disabled={startMutation.isPending}
                      >
                        {startMutation.isPending ? "Abrindo..." : "Iniciar atendimento"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          cancelMutation.mutate({ orgSlug, ticketId: ticket.id })
                        }
                        disabled={cancelMutation.isPending}
                      >
                        Cancelar senha
                      </Button>
                    </>
                  )}
                  {ticket.status === "IN_SERVICE" && (
                    <>
                      <Button
                        type="button"
                        variant="default"
                        onClick={() => handleSaveProntuario()}
                        disabled={patchMutation.isPending}
                      >
                        {patchMutation.isPending ? "Salvando..." : "Salvar prontuário"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                          completeMutation.mutate({ orgSlug, ticketId: ticket.id })
                        }
                        disabled={completeMutation.isPending}
                      >
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        {completeMutation.isPending ? "Concluindo..." : "Concluir atendimento"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {!ticket && serviceForNext && (
              <p className="text-sm text-muted-foreground">
                Nenhuma senha ativa nesta sala. Use &quot;Chamar próximo&quot; quando houver fila.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {ticket?.status === "IN_SERVICE" && (
        <>
          <Separator />
          <ProntuarioSections
            form={form}
            setForm={setForm}
            vaccines={vaccinesQ.data ?? []}
            procedures={proceduresQ.data ?? []}
            rapidTests={rapidTestsQ.data ?? []}
            loading={vaccinesQ.isLoading || proceduresQ.isLoading || rapidTestsQ.isLoading}
          />
        </>
      )}
    </div>
  );
}

function ProntuarioSections({
  form,
  setForm,
  vaccines,
  procedures,
  rapidTests,
  loading,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  vaccines: { id: string; name: string; code: string | null }[];
  procedures: { id: string; name: string; code: string | null }[];
  rapidTests: { id: string; name: string; code: string | null }[];
  loading: boolean;
}) {
  if (loading) {
    return <p className="text-sm text-muted-foreground">Carregando catálogos...</p>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Prontuário (ficha SEBEM)</h2>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sinais vitais e exame físico</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Temperatura (°C)</Label>
            <Input
              inputMode="decimal"
              value={form.vitals.temperatureC ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  vitals: { ...f.vitals, temperatureC: e.target.value },
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>TPC (s)</Label>
            <Input
              inputMode="numeric"
              value={form.vitals.tpcSeconds ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  vitals: { ...f.vitals, tpcSeconds: e.target.value },
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Hidratação (%)</Label>
            <Input
              inputMode="decimal"
              value={form.vitals.hydrationPercent ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  vitals: { ...f.vitals, hydrationPercent: e.target.value },
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Mucosa</Label>
            <Input
              value={form.vitals.mucosa ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  vitals: { ...f.vitals, mucosa: e.target.value },
                }))
              }
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Palpação abdominal</Label>
            <Input
              value={form.vitals.abdominalPalpation ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  vitals: { ...f.vitals, abdominalPalpation: e.target.value },
                }))
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sintomas e achados</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label>Score corporal / condição</Label>
            <Input
              value={form.symptoms.bodyScore ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  symptoms: { ...f.symptoms, bodyScore: e.target.value },
                }))
              }
            />
          </div>
          <div className="flex flex-wrap gap-4">
            {(
              [
                ["ectoparasites", "Ectoparasitas"],
                ["diarrhea", "Diarreia"],
                ["vomit", "Vômito"],
                ["skinLesions", "Lesões cutâneas"],
                ["eyeLesions", "Lesões oculares"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!form.symptoms[key]}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      symptoms: { ...f.symptoms, [key]: e.target.checked },
                    }))
                  }
                  className="rounded border-input"
                />
                {label}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Vacinas e procedimentos (catálogo)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Vacinas</p>
            <div className="flex flex-wrap gap-3">
              {vaccines.map((v) => (
                <label key={v.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.vaccineIds.includes(v.id)}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        vaccineIds: toggleId(f.vaccineIds, v.id, e.target.checked),
                      }))
                    }
                    className="rounded border-input"
                  />
                  {v.name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Procedimentos</p>
            <div className="flex flex-wrap gap-3">
              {procedures.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.procedureIds.includes(p.id)}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        procedureIds: toggleId(f.procedureIds, p.id, e.target.checked),
                      }))
                    }
                    className="rounded border-input"
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Testes rápidos (resultado)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rapidTests.map((t) => (
            <div key={t.id} className="space-y-1.5">
              <Label htmlFor={`rt-${t.id}`}>{t.name}</Label>
              <Input
                id={`rt-${t.id}`}
                placeholder="Ex.: Negativo, Positivo, Não realizado"
                value={form.rapidTests[t.id] ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    rapidTests: { ...f.rapidTests, [t.id]: e.target.value },
                  }))
                }
              />
            </div>
          ))}
          {rapidTests.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum teste no catálogo. Cadastre em seed ou banco.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function toggleId(list: string[], id: string, on: boolean) {
  const s = new Set(list);
  if (on) s.add(id);
  else s.delete(id);
  return [...s];
}
