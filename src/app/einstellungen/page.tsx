import { AppShell } from "@/components/layout/AppShell";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { createClient } from "@/lib/supabase/server";
import { User, Mail, Calendar } from "lucide-react";
import { TextSizeSelector } from "@/components/einstellungen/TextSizeSelector";

export default async function EinstellungenPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AppShell title="Einstellungen">
        <p className="text-muted-foreground">Bitte melden Sie sich an.</p>
      </AppShell>
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .single();

  const firstName = profile?.first_name || "—";
  const lastName = profile?.last_name || "—";
  const email = user.email || "—";
  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("de-DE", {
        year: "numeric",
        month: "long",
      })
    : "—";

  return (
    <AppShell title="Einstellungen">
      <div className="space-y-6">
        {/* Profile Card */}
        <div className="rounded-2xl border-[1.5px] border-border bg-card p-5">
          <div className="mb-4 flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-[1.5rem] font-bold text-primary-foreground">
              {firstName.charAt(0)}{lastName.charAt(0)}
            </div>
            <div>
              <h2 className="text-[1.25rem] font-bold">
                {firstName} {lastName}
              </h2>
              <p className="text-base text-muted-foreground">Vermieter</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">E-Mail</p>
                <p className="font-medium">{email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Mitglied seit</p>
                <p className="font-medium">{memberSince}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Text Size */}
        <TextSizeSelector />

        {/* App Info */}
        <div className="rounded-2xl border-[1.5px] border-border bg-card p-5">
          <h3 className="mb-3 text-[1.1rem] font-semibold">Über ImmoVerwalt</h3>
          <div className="space-y-2 text-base text-muted-foreground">
            <div className="flex justify-between">
              <span>Version</span>
              <span className="font-medium text-foreground">1.0.0 (MVP)</span>
            </div>
            <div className="flex justify-between">
              <span>Support</span>
              <span className="font-medium text-foreground">support@immoverwalt.de</span>
            </div>
          </div>
        </div>

        {/* Logout */}
        <LogoutButton />
      </div>
    </AppShell>
  );
}
