"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogout() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border-[1.5px] border-urgent/30 bg-urgent/5 px-4 py-3 font-semibold text-urgent transition-colors hover:bg-urgent/10 disabled:opacity-50"
    >
      <LogOut className="h-5 w-5" />
      {loading ? "Wird abgemeldet..." : "Abmelden"}
    </button>
  );
}
