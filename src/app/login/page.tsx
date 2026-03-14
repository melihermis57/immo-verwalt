"use client";

import { useState } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Home } from "lucide-react";

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2">
          <Home className="h-12 w-12 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">ImmoVerwalt</h1>
        </div>

        {isRegister ? (
          <RegisterForm onToggleLogin={() => setIsRegister(false)} />
        ) : (
          <LoginForm onToggleRegister={() => setIsRegister(true)} />
        )}
      </div>
    </div>
  );
}
