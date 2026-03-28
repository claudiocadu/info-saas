import { headers } from "next/headers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderKanban, Users, Activity } from "lucide-react";
import { db } from "@/server/db";

interface DashboardPageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { orgSlug } = await params;
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");

  const user = supabaseUserId
    ? await db.user.findUnique({ where: { supabaseId: supabaseUserId } })
    : null;

  const org = await db.organization.findUnique({ where: { slug: orgSlug } });

  const [projectCount, memberCount] = await Promise.all([
    org ? db.project.count({ where: { orgId: org.id } }) : Promise.resolve(0),
    org ? db.membership.count({ where: { orgId: org.id } }) : Promise.resolve(0),
  ]);

  const stats = [
    { label: "Projetos", value: projectCount, icon: FolderKanban },
    { label: "Membros", value: memberCount, icon: Users },
    { label: "Atividade", value: "—", icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Visão geral da organização <strong>{orgSlug}</strong>
          {user?.name ? ` · Olá, ${user.name}` : ""}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
