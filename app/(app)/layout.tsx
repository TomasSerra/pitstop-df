import { BottomNav } from "@/components/bottom-nav";
import { AppHeader } from "@/components/app-header";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-svh bg-background">
      <AppHeader />
      <main className="mx-auto max-w-lg pb-20 mb-[env(safe-area-inset-bottom)]">{children}</main>
      <BottomNav />
    </div>
  );
}
