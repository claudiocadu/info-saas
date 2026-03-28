import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderKanban } from "lucide-react";
import { NewProjectDialog } from "@/components/forms/new-project-dialog";
import { EditProjectDialog } from "@/components/forms/edit-project-dialog";
import { DeleteProjectButton } from "@/components/forms/delete-project-button";

interface ProjectsPageProps {
  params: Promise<{ orgSlug: string }>;
}

export default async function ProjectsPage({ params }: ProjectsPageProps) {
  const { orgSlug } = await params;
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");
  if (!supabaseUserId) redirect("/sign-in");

  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  const projects = await db.project.findMany({
    where: { orgId: org.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projetos</h1>
          <p className="text-muted-foreground">
            {projects.length} projeto{projects.length !== 1 ? "s" : ""}
          </p>
        </div>
        <NewProjectDialog orgSlug={orgSlug} />
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <FolderKanban className="h-10 w-10 text-muted-foreground/40" />
          <h3 className="mt-4 text-lg font-medium">Nenhum projeto ainda</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie seu primeiro projeto para começar.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Card key={project.id} className="group relative">
              <CardHeader className="pb-2 pr-20">
                <CardTitle className="text-base truncate">{project.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground font-mono">/{project.slug}</p>
              </CardContent>

              {/* Ações — aparecem no hover */}
              <div className="absolute right-3 top-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <EditProjectDialog orgSlug={orgSlug} project={project} />
                <DeleteProjectButton orgSlug={orgSlug} project={project} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
