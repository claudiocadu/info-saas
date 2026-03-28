import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Users } from "lucide-react";
import { InviteMemberDialog } from "@/components/forms/invite-member-dialog";
import { RemoveMemberButton } from "@/components/forms/remove-member-button";

interface MembersPageProps {
  params: Promise<{ orgSlug: string }>;
}

const roleLabel: Record<string, string> = {
  OWNER: "Proprietário",
  ADMIN: "Admin",
  MEMBER: "Membro",
};

const roleVariant: Record<string, "default" | "secondary" | "outline"> = {
  OWNER: "default",
  ADMIN: "secondary",
  MEMBER: "outline",
};

export default async function MembersPage({ params }: MembersPageProps) {
  const { orgSlug } = await params;
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");
  if (!supabaseUserId) redirect("/sign-in");

  const org = await db.organization.findUnique({ where: { slug: orgSlug } });
  if (!org) redirect("/dashboard");

  const currentUser = await db.user.findUnique({ where: { supabaseId: supabaseUserId } });
  const currentMembership = currentUser
    ? await db.membership.findFirst({ where: { userId: currentUser.id, orgId: org.id } })
    : null;

  const canManage = currentMembership?.role === "OWNER" || currentMembership?.role === "ADMIN";

  const memberships = await db.membership.findMany({
    where: { orgId: org.id },
    include: { user: true },
    orderBy: { joinedAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Membros</h1>
          <p className="text-muted-foreground">
            {memberships.length} membro{memberships.length !== 1 ? "s" : ""}
          </p>
        </div>
        {canManage && <InviteMemberDialog orgSlug={orgSlug} />}
      </div>

      {memberships.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <Users className="h-10 w-10 text-muted-foreground/40" />
          <h3 className="mt-4 text-lg font-medium">Nenhum membro</h3>
        </div>
      ) : (
        <div className="space-y-2">
          {memberships.map((m) => {
            const initials = (m.user.name ?? m.user.email).slice(0, 2).toUpperCase();
            const isCurrentUser = m.user.supabaseId === supabaseUserId;
            const canRemove = canManage && !isCurrentUser && m.role !== "OWNER";

            return (
              <Card key={m.id}>
                <CardContent className="flex items-center gap-4 py-4">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {m.user.name ?? "—"}
                      {isCurrentUser && (
                        <span className="ml-2 text-xs text-muted-foreground">(você)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{m.user.email}</p>
                  </div>
                  <Badge variant={roleVariant[m.role] ?? "outline"}>
                    {roleLabel[m.role] ?? m.role}
                  </Badge>
                  {canRemove && (
                    <RemoveMemberButton
                      orgSlug={orgSlug}
                      userId={m.user.id}
                      memberName={m.user.name ?? m.user.email}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
