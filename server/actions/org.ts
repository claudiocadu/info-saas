"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/server/db";
import { slugify } from "@/lib/utils";
import { createOrganizationSchema } from "@/lib/validations";

export async function createOrganization(formData: FormData) {
  const headersList = await headers();
  const supabaseUserId = headersList.get("x-user-id");

  if (!supabaseUserId) redirect("/sign-in");

  const user = await db.user.findUnique({ where: { supabaseId: supabaseUserId } });
  if (!user) redirect("/sign-in");

  const name = formData.get("name") as string;
  const rawSlug = (formData.get("slug") as string) || slugify(name);

  const parsed = createOrganizationSchema.safeParse({ name, slug: rawSlug });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const existing = await db.organization.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) {
    return { error: "Esse slug já está em uso. Tente outro nome." };
  }

  const org = await db.organization.create({
    data: {
      name: parsed.data.name,
      slug: parsed.data.slug,
      memberships: {
        create: { userId: user.id, role: "OWNER" },
      },
      subscriptions: {
        create: { plan: "FREE", status: "ACTIVE" },
      },
    },
  });

  redirect(`/${org.slug}/dashboard`);
}
