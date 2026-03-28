import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/server/db";
import { Sidebar } from "@/components/layout/sidebar";
import { TopNav } from "@/components/layout/top-nav";

interface DashboardLayoutProps {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}

export default async function DashboardLayout({ children, params }: DashboardLayoutProps) {
  const { orgSlug } = await params;
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");

  if (!supabaseUserId) redirect("/sign-in");

  const user = await db.user.findUnique({
    where: { supabaseId: supabaseUserId },
    include: {
      memberships: {
        include: { organization: true },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!user) redirect("/sign-in");

  const currentMembership = user.memberships.find((m) => m.organization.slug === orgSlug);
  if (!currentMembership) redirect("/dashboard");

  const orgs = user.memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    slug: m.organization.slug,
  }));

  return (
    <div className="flex h-screen flex-col">
      <TopNav
        currentOrg={{ name: currentMembership.organization.name, slug: orgSlug }}
        orgs={orgs}
      />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar orgSlug={orgSlug} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
