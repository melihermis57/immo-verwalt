import { Header } from "./Header";
import { BottomNav } from "./BottomNav";

interface AppShellProps {
  title: string;
  children: React.ReactNode;
}

export function AppShell({ title, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <Header title={title} />
      <main className="mx-auto w-full max-w-[768px] flex-1 px-4 pb-[88px] pt-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
