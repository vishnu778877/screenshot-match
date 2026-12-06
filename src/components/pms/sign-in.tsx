import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Sunset, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { users, type Role } from "@/mocks/fixtures";
import { useWorkspace } from "@/lib/pms/store";
import { useMocks, startMocks } from "@/lib/pms/queries";
import { settingsRequest } from "@/lib/pms/settings-api";
import { preferenceOptions } from "@/lib/pms/admin-api";
import type { Preferences } from "@/lib/pms/admin-model";
import { apiClient } from "@/lib/pms/api-client";
import type { Staff } from "@/mocks/fixtures";
import { getOidcManager, oidcConfigured } from "@/lib/pms/oidc";
export function SignInPage() {
  const [role, setRole] = useState<Role>("Front Desk");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const setStaffRole = useWorkspace((s) => s.setRole);
  const navigate = useNavigate();
  useEffect(() => {
    if (useMocks() || !new URLSearchParams(window.location.search).has("code")) return;
    setBusy(true);
    getOidcManager()
      .then((m) => m.signinRedirectCallback())
      .then(async () => {
        setStaffRole("Front Desk");
        const staff = await apiClient<Staff>('/api/v1/me');
        const prefs = await apiClient<Preferences>('/api/v1/me/preferences');
        useWorkspace.getState().applyPreferences(prefs);
        useWorkspace.getState().setProperty(staff.propertyIds.includes(prefs.defaultProperty) ? prefs.defaultProperty : staff.propertyIds[0] ?? 'halden');
        await navigate({ to: prefs.landingPage, replace: true });
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Sign-in could not be completed."),
      )
      .finally(() => setBusy(false));
  }, [navigate, setStaffRole]);
  async function signIn() {
    setBusy(true);
    setError("");
    try {
      if (useMocks()) {
        setStaffRole(role);
        await startMocks();
        await apiClient<Staff>('/api/v1/me', {headers:{'X-Mock-Role':role}});
        const prefs = await settingsRequest<Preferences>('/api/v1/me/preferences');
        useWorkspace.getState().applyPreferences(prefs);
        useWorkspace.getState().setProperty(prefs.defaultProperty);
        await navigate({ to: prefs.landingPage });
      } else {
        const manager = await getOidcManager();
        await manager.signinRedirect();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="signin">
      <div className="signin-form">
        <span className="brand-icon">
          <Sunset size={24} />
        </span>
        <h1>The Halden</h1>
        <p>Welcome to your workspace.</p>
        {useMocks() ? (
          <>
            <label htmlFor="staff-role" className="text-sm font-medium block mb-2">
              Staff role
            </label>
            <Select
              value={role}
              onValueChange={(value) => {
                const selected = users.find((u) => u.role === value);
                if (selected) setRole(selected.role);
              }}
            >
              <SelectTrigger id="staff-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.role}>
                    {u.role} · {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="status-chip mt-4">Mock staff account · no live hotel data</span>
          </>
        ) : (
          !oidcConfigured() && (
            <p className="text-destructive">Your identity provider has not been configured yet.</p>
          )
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm mt-4">
            {error}
          </p>
        )}
        <Button
          className="w-full mt-6"
          onClick={signIn}
          disabled={busy || (!useMocks() && !oidcConfigured())}
        >
          {busy ? "Signing in…" : useMocks() ? "Enter workspace" : "Sign in with your organisation"}
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}
