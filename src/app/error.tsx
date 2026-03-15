"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-sm space-y-6">
        <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-full bg-urgent/10">
          <AlertTriangle className="h-8 w-8 text-urgent" />
        </div>
        <div>
          <h1 className="text-[1.5rem] font-bold">Etwas ist schiefgelaufen</h1>
          <p className="mt-2 text-muted-foreground">
            Es ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder
            laden Sie die Seite neu.
          </p>
        </div>
        <Button onClick={reset} className="min-h-[48px] w-full">
          <RotateCcw className="mr-2 h-5 w-5" />
          Erneut versuchen
        </Button>
      </div>
    </div>
  );
}
