import { BottomNav } from "@/components/bottom-nav";
import { AppHeader } from "@/components/app-header";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col bg-background h-vh">
      <main
        className="relative flex-1 overflow-y-auto overflow-x-hidden pb-24 pt-[calc(env(safe-area-inset-top)+72px)]"
        style={{ minHeight: "100vh" }}
      >
        <AppHeader />
        <div className="mx-auto max-w-lg">{children}</div>
        <BottomNav />
      </main>
    </div>
  );
}
