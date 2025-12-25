import { BottomNav } from "@/components/bottom-nav";
import { AppHeader } from "@/components/app-header";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-svh flex-col bg-background">
      <AppHeader />
      <main className="flex-1 overflow-auto">
        <div className="mx-auto max-w-lg pb-4">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
