import { BottomNav } from "@/components/bottom-nav";
import { AppHeader } from "@/components/app-header";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      <AppHeader />
      <main className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto max-w-lg">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
