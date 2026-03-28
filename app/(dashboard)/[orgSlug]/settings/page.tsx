import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SettingsPageProps {
  params: Promise<{ orgSlug: string }>;
}

const planLabel: Record<string, string> = {
  FREE: "Gratuito",
  PRO: "Pro",
  ENTERPRISE: "Enterprise",
};

export default async function SettingsPage({ params }: SettingsPageProps) {
  const { orgSlug } = await params;
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");
  if (!supabaseUserId) redirect("/sign-in");

  const org = await db.organization.findUnique({
    where: { slug: orgSlug },
    include: { subscriptions: { take: 1 } },
  });
  if (!org) redirect("/dashboard");

  const plan = org.subscriptions[0]?.plan ?? "FREE";
  const createdAt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(org.createdAt);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-muted-foreground">Informações da organização</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informações gerais</CardTitle>
          <CardDescription>Dados da sua organização</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Nome</p>
              <p className="font-medium mt-0.5">{org.name}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Slug</p>
              <p className="font-medium mt-0.5 font-mono">{org.slug}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Plano</p>
              <Badge variant="secondary" className="mt-0.5">{planLabel[plan] ?? plan}</Badge>
            </div>
            <div>
              <p className="text-muted-foreground">Criada em</p>
              <p className="font-medium mt-0.5">{createdAt}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ID da organização</CardTitle>
          <CardDescription>Use este ID para integrações com APIs</CardDescription>
        </CardHeader>
        <CardContent>
          <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{org.id}</code>
        </CardContent>
      </Card>
    </div>
  );
}
