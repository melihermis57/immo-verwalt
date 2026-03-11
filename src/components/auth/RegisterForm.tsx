"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function RegisterForm({ onToggleLogin }: { onToggleLogin: () => void }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    setLoading(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { first_name: firstName, last_name: lastName },
      },
    });
    setLoading(false);
    if (error) {
      setMessage("Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.");
    } else {
      setMessage("Bitte bestätigen Sie Ihre E-Mail-Adresse über den zugesendeten Link.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="firstName" className="text-base font-semibold">Vorname</Label>
        <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} className="min-h-[48px] text-base" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="lastName" className="text-base font-semibold">Nachname</Label>
        <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} className="min-h-[48px] text-base" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="regEmail" className="text-base font-semibold">E-Mail-Adresse</Label>
        <Input id="regEmail" type="email" placeholder="ihre@email.de" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[48px] text-base" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="regPassword" className="text-base font-semibold">Passwort</Label>
        <Input id="regPassword" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-[48px] text-base" />
      </div>

      <Button
        onClick={handleRegister}
        disabled={!firstName || !lastName || !email || !password || loading}
        className="min-h-[48px] bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Konto erstellen
      </Button>

      {message && (
        <p className="rounded-lg bg-muted p-3 text-center text-base">{message}</p>
      )}

      <p className="text-center text-base">
        Bereits ein Konto?{" "}
        <button onClick={onToggleLogin} className="font-semibold text-secondary underline">
          Anmelden
        </button>
      </p>
    </div>
  );
}
