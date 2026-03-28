"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col">
      <nav className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <span className="text-xl font-bold">Info SaaS</span>
          <div className="flex gap-3">
            <Link
              href="/sign-in"
              className={cn(buttonVariants({ variant: "ghost" }))}
            >
              Entrar
            </Link>
            <Link
              href="/sign-up"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              Começar grátis
            </Link>
          </div>
        </div>
      </nav>

      <section className="container mx-auto flex flex-1 flex-col items-center justify-center gap-6 px-4 py-24 text-center">
        <Badge variant="secondary">Multi-tenant SaaS</Badge>
        <h1 className="max-w-3xl text-5xl font-bold tracking-tight">
          A plataforma que escala com o seu negócio
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Gerencie suas organizações, projetos e recursos em um único lugar.
          Seguro, rápido e pronto para produção.
        </p>
        <div className="flex gap-3">
          <Link
            href="/sign-up"
            className={cn(buttonVariants({ size: "lg" }))}
          >
            Criar conta gratuita
          </Link>
          <Link
            href="/sign-in"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
          >
            Fazer login
          </Link>
        </div>
      </section>
    </main>
  );
}
