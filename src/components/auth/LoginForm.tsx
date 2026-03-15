"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

export function LoginForm({ onToggleRegister }: { onToggleRegister: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleMagicLink() {
    setLoading(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setLoading(false);
    if (error) {
      setMessage("Fehler beim Senden des Links. Bitte versuchen Sie es erneut.");
    } else {
      setMessage("Ein Anmelde-Link wurde an Ihre E-Mail gesendet.");
    }
  }

  async function handlePasswordLogin() {
    setLoading(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      setMessage("E-Mail oder Passwort ist falsch.");
    } else {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email" className="text-base font-semibold">
          E-Mail-Adresse
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="ihre@email.de"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-[48px] text-base"
        />
      </div>

      <Button
        onClick={handleMagicLink}
        disabled={!email || loading}
        className="min-h-[48px] bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Link per E-Mail zuschicken
      </Button>

      <div className="flex items-center gap-4">
        <Separator className="flex-1" />
        <span className="text-[0.9rem] text-muted-foreground">oder</span>
        <Separator className="flex-1" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-base font-semibold">
          Passwort
        </Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-[48px] text-base"
        />
      </div>

      <Button
        onClick={handlePasswordLogin}
        disabled={!email || !password || loading}
        variant="outline"
        className="min-h-[48px] text-base font-semibold"
      >
        Anmelden
      </Button>

      {message && (
        <p className="rounded-lg bg-muted p-3 text-center text-base">{message}</p>
      )}

      <p className="text-center text-base">
        Noch kein Konto?{" "}
        <button
          onClick={onToggleRegister}
          className="font-semibold text-secondary underline"
        >
          Registrieren
        </button>
      </p>
    </div>
  );
}
