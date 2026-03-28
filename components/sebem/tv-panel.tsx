"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc/client";

function playChime() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    o.type = "sine";
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
    o.start(ctx.currentTime);
    o.stop(ctx.currentTime + 0.35);
  } catch {
    // autoplay / AudioContext bloqueado
  }
}

interface TvPanelProps {
  token: string;
}

export function TvPanel({ token }: TvPanelProps) {
  const [soundOn, setSoundOn] = useState(false);
  const lastSig = useRef<string>("");

  const q = trpc.tvDisplay.snapshot.useQuery(
    { token },
    {
      refetchInterval: 4000,
      retry: 2,
    }
  );

  const signature = useCallback((data: NonNullable<typeof q.data>) => {
    return JSON.stringify(
      data.activeCalls.map((a) => `${a.id}:${a.status}:${a.calledAt?.toString() ?? ""}`)
    );
  }, []);

  useEffect(() => {
    if (!q.data || !soundOn) return;
    const s = signature(q.data);
    if (lastSig.current && lastSig.current !== s) {
      playChime();
    }
    lastSig.current = s;
  }, [q.data, soundOn, signature]);

  function enableSound() {
    setSoundOn(true);
    try {
      const ctx = new AudioContext();
      if (ctx.state === "suspended") void ctx.resume();
    } catch {
      /* ignore */
    }
  }

  if (q.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-100">
        <p className="text-2xl font-medium">Carregando painel…</p>
      </div>
    );
  }

  if (q.error || !q.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-950 px-6 text-center text-zinc-100">
        <p className="text-2xl font-semibold">Painel indisponível</p>
        <p className="max-w-md text-zinc-400">
          {q.error?.message ?? "Link inválido ou evento encerrado."}
        </p>
      </div>
    );
  }

  const { eventName, activeCalls, recentDone } = q.data;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-emerald-400/90">
            SEBEM · fila
          </p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{eventName}</h1>
        </div>
        <div className="flex items-center gap-2">
          {!soundOn ? (
            <Button
              type="button"
              variant="outline"
              className="border-zinc-600 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
              onClick={enableSound}
            >
              <Volume2 className="mr-2 h-4 w-4" />
              Ativar som
            </Button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-300">
              <Volume2 className="h-4 w-4" />
              Som ativo
            </span>
          )}
        </div>
      </header>

      <main className="grid gap-6 p-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
            Chamadas atuais
          </h2>
          {activeCalls.length === 0 ? (
            <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50">
              <p className="text-xl text-zinc-500">Aguardando próxima chamada…</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {activeCalls.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/80 to-zinc-900 p-6 shadow-lg shadow-emerald-950/40"
                >
                  <p className="font-mono text-4xl font-bold tracking-widest text-emerald-300 md:text-5xl">
                    {c.displayCode ?? "—"}
                  </p>
                  <p className="mt-2 text-lg font-medium text-white">{c.animalName}</p>
                  <p className="text-sm text-zinc-400">{c.tutorName}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-zinc-300">
                    <span className="rounded border border-zinc-600 px-2 py-0.5">{c.serviceName}</span>
                    <span className="rounded border border-zinc-600 px-2 py-0.5">
                      Sala {c.roomCode}
                    </span>
                    <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                      {c.status === "IN_SERVICE" ? "Em atendimento" : "Chamado"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500">
            Últimos atendidos
          </h2>
          <ul className="space-y-2">
            {recentDone.length === 0 ? (
              <li className="text-sm text-zinc-500">Nenhum ainda.</li>
            ) : (
              recentDone.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/50 px-3 py-2 text-sm"
                >
                  <span className="font-mono font-semibold text-emerald-400/90">
                    {r.displayCode ?? "—"}
                  </span>
                  <span className="truncate text-zinc-300">{r.animalName}</span>
                  <span className="shrink-0 text-xs text-zinc-500">{r.roomCode}</span>
                </li>
              ))
            )}
          </ul>
        </aside>
      </main>

      <footer className="fixed bottom-0 left-0 right-0 border-t border-zinc-800/80 bg-zinc-950/90 px-4 py-2 text-center text-xs text-zinc-600">
        Atualização automática a cada poucos segundos · use &quot;Ativar som&quot; na TV para ouvir novas chamadas
      </footer>
    </div>
  );
}
