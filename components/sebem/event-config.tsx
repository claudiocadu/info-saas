"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { trpc } from "@/lib/trpc/client";

interface EventConfigProps {
  orgSlug: string;
  eventId: string;
}

export function EventConfig({ orgSlug, eventId }: EventConfigProps) {
  const roomsQ = trpc.sebem.room.list.useQuery({ orgSlug, eventId });
  const servicesQ = trpc.sebem.service.list.useQuery({ orgSlug, eventId });

  const [roomSelections, setRoomSelections] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!roomsQ.data) return;
    const next: Record<string, string[]> = {};
    for (const r of roomsQ.data) {
      next[r.id] = r.serviceLinks.map((l) => l.serviceId);
    }
    setRoomSelections(next);
  }, [roomsQ.data]);

  const setLinks = trpc.sebem.room.setServiceLinks.useMutation({
    onSuccess: async () => {
      await roomsQ.refetch();
      await servicesQ.refetch();
    },
  });

  const createRoom = trpc.sebem.room.create.useMutation({
    onSuccess: async () => {
      await roomsQ.refetch();
    },
  });

  const createService = trpc.sebem.service.create.useMutation({
    onSuccess: async () => {
      await servicesQ.refetch();
    },
  });

  function toggleService(roomId: string, serviceId: string, checked: boolean) {
    setRoomSelections((prev) => {
      const cur = new Set(prev[roomId] ?? []);
      if (checked) cur.add(serviceId);
      else cur.delete(serviceId);
      return { ...prev, [roomId]: [...cur] };
    });
  }

  function saveRoomLinks(roomId: string) {
    const serviceIds = roomSelections[roomId] ?? [];
    setLinks.mutate({ orgSlug, roomId, serviceIds });
  }

  const services = servicesQ.data ?? [];
  const rooms = roomsQ.data ?? [];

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
        <h1 className="text-2xl font-bold tracking-tight">Configuração do evento</h1>
        <p className="text-muted-foreground">
          Cadastre salas e serviços (filas). Depois indique quais salas atendem cada serviço.
        </p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Serviços (filas na triagem)</h2>
          <CreateServiceDialog
            onCreate={(input) => createService.mutate({ orgSlug, eventId, ...input })}
            pending={createService.isPending}
          />
        </div>
        {servicesQ.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : services.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum serviço. Adicione pelo menos um.</p>
        ) : (
          <ul className="space-y-2 rounded-lg border p-3">
            {services.map((s) => (
              <li key={s.id} className="flex items-center justify-between text-sm">
                <span className="font-medium">{s.name}</span>
                <span className="font-mono text-muted-foreground">{s.code}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Separator />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Salas de atendimento</h2>
          <CreateRoomDialog
            onCreate={(input) => createRoom.mutate({ orgSlug, eventId, ...input })}
            pending={createRoom.isPending}
          />
        </div>
        {roomsQ.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sala. Adicione consultórios ou estações.</p>
        ) : (
          <div className="space-y-6">
            {rooms.map((room) => (
              <Card key={room.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {room.name}{" "}
                    <span className="font-mono text-muted-foreground">({room.code})</span>
                  </CardTitle>
                  <CardDescription>
                    Marque quais serviços esta sala pode atender (próximo livre entre salas elegíveis).
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {services.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Cadastre serviços acima primeiro.</p>
                  ) : (
                    <div className="flex flex-wrap gap-4">
                      {services.map((s) => {
                        const selected = new Set(roomSelections[room.id] ?? []);
                        const checked = selected.has(s.id);
                        return (
                          <label
                            key={s.id}
                            className="flex cursor-pointer items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => toggleService(room.id, s.id, e.target.checked)}
                              className="rounded border-input"
                            />
                            {s.name}
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => saveRoomLinks(room.id)}
                    disabled={setLinks.isPending || services.length === 0}
                  >
                    {setLinks.isPending ? "Salvando..." : "Salvar vínculos desta sala"}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function CreateRoomDialog({
  onCreate,
  pending,
}: {
  onCreate: (input: { name: string; code: string }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Plus className="mr-1 h-4 w-4" />
        Nova sala
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova sala</DialogTitle>
          <DialogDescription>Código único dentro do evento (ex.: S1, A2).</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate({ name, code: code.trim().toUpperCase() });
            setName("");
            setCode("");
            setOpen(false);
          }}
        >
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Consultório 1" />
          </div>
          <div className="space-y-1.5">
            <Label>Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="S1" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : "Criar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateServiceDialog({
  onCreate,
  pending,
}: {
  onCreate: (input: { name: string; code: string }) => void;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Plus className="mr-1 h-4 w-4" />
        Novo serviço
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo serviço</DialogTitle>
          <DialogDescription>
            Aparece na triagem como opção de fila (ex.: Vacinação, Consulta).
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate({ name, code: code.trim().toUpperCase() });
            setName("");
            setCode("");
            setOpen(false);
          }}
        >
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="VAC" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : "Criar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
