"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { CalendarDays, LayoutDashboard, FolderKanban, Settings, Users } from "lucide-react";

interface SidebarProps {
  orgSlug: string;
}

export function Sidebar({ orgSlug }: SidebarProps) {
  const pathname = usePathname();
  const base = `/${orgSlug}`;

  const items = [
    { label: "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard },
    { label: "Eventos", href: `${base}/eventos`, icon: CalendarDays },
    { label: "Projetos", href: `${base}/projects`, icon: FolderKanban },
    { label: "Membros", href: `${base}/members`, icon: Users },
    { label: "Configurações", href: `${base}/settings`, icon: Settings },
  ];

  return (
    <aside className="flex h-full w-60 flex-col border-r bg-background px-3 py-4">
      <div className="mb-6 px-3">
        <span className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">
          {orgSlug}
        </span>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
