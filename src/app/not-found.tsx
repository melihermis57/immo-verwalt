import Link from "next/link";
import { Home, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-sm space-y-6">
        <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-full bg-muted">
          <SearchX className="h-8 w-8 text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-[1.5rem] font-bold">Seite nicht gefunden</h1>
          <p className="mt-2 text-muted-foreground">
            Die angeforderte Seite existiert nicht oder wurde verschoben.
          </p>
        </div>
        <Link
          href="/"
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Home className="h-5 w-5" />
          Zur Übersicht
        </Link>
      </div>
    </div>
  );
}
