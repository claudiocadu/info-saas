import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/server/db";

export default async function DashboardHubPage() {
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");

  if (!supabaseUserId) redirect("/sign-in");

  const user = await db.user.findUnique({
    where: { supabaseId: supabaseUserId },
    include: {
      memberships: {
        include: { organization: true },
        orderBy: { joinedAt: "asc" },
        take: 1,
      },
    },
  });

  if (!user) redirect("/sign-in");

  const firstOrg = user.memberships[0]?.organization;

  if (firstOrg) {
    redirect(`/${firstOrg.slug}/dashboard`);
  }

  redirect("/onboarding");
}
