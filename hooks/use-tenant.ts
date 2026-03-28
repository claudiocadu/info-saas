"use client";

import { skipToken } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc/client";

export function useTenant() {
  const params = useParams<{ orgSlug?: string }>();
  const orgSlug = params?.orgSlug;

  const { data: projects } = trpc.project.list.useQuery(
    orgSlug ? { orgSlug } : skipToken
  );

  return {
    orgSlug,
    projects: projects ?? [],
  };
}
