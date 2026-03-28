"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc/client";
import { digitsFromBrazilPhoneInput, formatBrazilPhoneInput } from "@/lib/utils";
import { AnimalSex } from "@prisma/client";

const sexOptions: { value: AnimalSex; label: string }[] = [
  { value: "UNKNOWN", label: "Não informado" },
  { value: "MALE", label: "Macho" },
  { value: "FEMALE", label: "Fêmea" },
];

interface RecepcaoFormProps {
  orgSlug: string;
  eventId: string;
}

export function RecepcaoForm({ orgSlug, eventId }: RecepcaoFormProps) {
  const utils = trpc.useUtils();
  const servicesQ = trpc.sebem.service.list.useQuery({ orgSlug, eventId });
  const createTicket = trpc.sebem.queue.createTicket.useMutation({
    onSuccess: async () => {
      await utils.sebem.queue.listByEvent.invalidate({ orgSlug, eventId });
    },
  });

  const [eventServiceId, setEventServiceId] = useState("");
  const [tutorName, setTutorName] = useState("");
  const [tutorAddress, setTutorAddress] = useState("");
  const [tutorPhone, setTutorPhone] = useState("");
  const [animalName, setAnimalName] = useState("");
  const [species, setSpecies] = useState("");
  const [sex, setSex] = useState<AnimalSex>("UNKNOWN");
  const [ageLabel, setAgeLabel] = useState("");
  const [weightKg, setWeightKg] = useState<string>("");

  const [lastTicket, setLastTicket] = useState<{
    displayCode: string | null;
    serviceName: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  const activeServices = (servicesQ.data ?? []).filter((s) => s.isActive);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!eventServiceId) {
      setError("Selecione o serviço de atendimento.");
      return;
    }
    const w = weightKg.trim() === "" ? undefined : Number(weightKg.replace(",", "."));
    const phoneDigits = digitsFromBrazilPhoneInput(tutorPhone);
    createTicket.mutate(
      {
        orgSlug,
        eventId,
        eventServiceId,
        tutor: {
          fullName: tutorName,
          address: tutorAddress || null,
          phone: phoneDigits.length > 0 ? phoneDigits : null,
        },
        animal: {
          name: animalName,
          species,
          sex,
          ageLabel: ageLabel || null,
          weightKg: w !== undefined && !Number.isNaN(w) ? w : null,
        },
      },
      {
        onSuccess: (ticket) => {
          setLastTicket({
            displayCode: ticket.displayCode,
            serviceName: ticket.service.name,
          });
          setAnimalName("");
          setSpecies("");
          setSex("UNKNOWN");
          setAgeLabel("");
          setWeightKg("");
        },
        onError: (err) => setError(err.message),
      }
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href={`/${orgSlug}/eventos/${eventId}`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Evento
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">Triagem e emissão de senha</h1>
        <p className="text-muted-foreground">
          Dados do tutor e do animal; a senha entra na fila do serviço escolhido.
        </p>
      </div>

      {lastTicket && (
        <Card className="border-primary/30 bg-primary/5 print:border print:bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Ticket className="h-6 w-6" />
              Senha emitida
            </CardTitle>
            <CardDescription>{lastTicket.serviceName}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-4xl font-bold tracking-widest font-mono">
              {lastTicket.displayCode ?? "—"}
            </p>
            <div className="flex justify-center print:hidden">
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 max-w-xl">
        <div className="space-y-1.5">
          <Label htmlFor="svc">Serviço (fila)</Label>
          <select
            id="svc"
            className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            value={eventServiceId}
            onChange={(e) => setEventServiceId(e.target.value)}
            required
          >
            <option value="">Selecione...</option>
            {activeServices.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>
          {servicesQ.isSuccess && activeServices.length === 0 && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Cadastre serviços em Configuração antes de emitir senhas.
            </p>
          )}
        </div>

        <fieldset className="space-y-3 rounded-lg border p-4">
          <legend className="px-1 text-sm font-medium">Tutor</legend>
          <div className="space-y-1.5">
            <Label htmlFor="tutor-name">Nome completo</Label>
            <Input
              id="tutor-name"
              value={tutorName}
              onChange={(e) => setTutorName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tutor-addr">Endereço</Label>
            <Input id="tutor-addr" value={tutorAddress} onChange={(e) => setTutorAddress(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tutor-phone">Telefone</Label>
            <Input
              id="tutor-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(11) 98765-4321"
              value={tutorPhone}
              onChange={(e) => setTutorPhone(formatBrazilPhoneInput(e.target.value))}
            />
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-lg border p-4">
          <legend className="px-1 text-sm font-medium">Animal</legend>
          <div className="space-y-1.5">
            <Label htmlFor="an-name">Nome</Label>
            <Input id="an-name" value={animalName} onChange={(e) => setAnimalName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="an-species">Espécie</Label>
            <Input
              id="an-species"
              placeholder="Ex.: canino, felino"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="an-sex">Sexo</Label>
              <select
                id="an-sex"
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                value={sex}
                onChange={(e) => setSex(e.target.value as AnimalSex)}
              >
                {sexOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="an-age">Idade</Label>
              <Input
                id="an-age"
                placeholder="Ex.: 2 anos"
                value={ageLabel}
                onChange={(e) => setAgeLabel(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="an-weight">Peso (kg)</Label>
            <Input
              id="an-weight"
              type="text"
              inputMode="decimal"
              placeholder="Opcional"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </div>
        </fieldset>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" disabled={createTicket.isPending || activeServices.length === 0}>
          {createTicket.isPending ? "Emitindo..." : "Emitir senha"}
        </Button>
      </form>
    </div>
  );
}
