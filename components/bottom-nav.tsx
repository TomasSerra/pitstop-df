"use client";

import { Home, Calendar, Folder, Car } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", icon: Home, label: "Inicio" },
  { href: "/calendar", icon: Calendar, label: "Calendario" },
  { href: "/collections", icon: Folder, label: "Colecciones" },
  { href: "/profile", icon: Car, label: "Perfil" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="z-50 liquid-glass rounded-full py-1 w-[95%] fixed bottom-6 left-0 right-0 mx-auto border border-border/50 transform-gpu">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-between px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 rounded-full py-4 transition-all active:scale-[1.1]",
                isActive ? "text-primary bg-accent/60" : "text-muted-foreground"
              )}
            >
              <Icon className="h-6 w-6" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
