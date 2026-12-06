import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LockKeyhole, LogOut, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SettingsFrame, TextField, SelectField, FormError } from "../settings/shared";
import { Status } from "../operations/shared";
import { useWorkspace } from "@/lib/pms/store";
import { adminOptions, useAdminWrite } from "@/lib/pms/admin-api";
import type { TenantConfig } from "@/lib/pms/admin-model";
import { ConfirmChange } from "./shared";
export function TenantAdminPage() {
  const id = useWorkspace((s) => s.propertyId),
    { data: db } = useSuspenseQuery(adminOptions(id)),
    w = useAdminWrite();
  const [scope, setScope] = useState<"company" | "property">("company"),
    [form, setForm] = useState<TenantConfig>(db.company),
    [confirm, setConfirm] = useState(false);
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">REQUESTS & FEATURES</span>
          <h2>Tenant settings</h2>
        </div>
        <Building2 className="text-muted-foreground" />
      </div>
      <Tabs
        value={scope}
        onValueChange={(v) => {
          const s = v as "company" | "property";
          setScope(s);
          setForm(db[s]);
          w.setErrors({});
        }}
      >
        <TabsList>
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="property">Current property</TabsTrigger>
        </TabsList>
      </Tabs>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setConfirm(true);
        }}
      >
        <section className="editor-section mt-6">
          <h3>API request limits</h3>
          <div className="editor-grid">
            <TextField
              name="requestLimit"
              label="Requests per minute"
              type="number"
              min={10}
              value={form.requestLimit}
              onChange={(v) => setForm({ ...form, requestLimit: Number(v) })}
              errors={w.errors}
            />
            <TextField
              name="burstLimit"
              label="Burst limit"
              type="number"
              min={1}
              value={form.burstLimit}
              onChange={(v) => setForm({ ...form, burstLimit: Number(v) })}
              errors={w.errors}
            />
          </div>
        </section>
        <section className="editor-section">
          <h3>Feature switches</h3>
          {Object.entries(form.features).map(([key, value]) => (
            <div className="preference-row" key={key}>
              <strong>
                {
                  (
                    {
                      booking: "Bookings",
                      guestMerge: "Guest merging",
                      ai: "AI assistance",
                      exports: "List exports",
                    } as Record<string, string>
                  )[key]
                }
              </strong>
              <Switch
                aria-label={`Feature ${key}`}
                checked={value}
                onCheckedChange={(v) =>
                  setForm({ ...form, features: { ...form.features, [key]: v } })
                }
              />
            </div>
          ))}
        </section>
        <FormError errors={w.errors} />
        <div className="editor-savebar">
          <span className="text-xs text-muted-foreground">
            {scope === "company" ? "Halden Hospitality" : "Selected property"} · mock policy
          </span>
          <Button type="submit" disabled={w.pending}>
            Review changes
          </Button>
        </div>
      </form>
      <ConfirmChange
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Change tenant policy?"
        description={`Apply ${form.requestLimit} requests/minute and the selected features to ${scope === "company" ? "the company" : "this property"}.`}
        pending={w.pending}
        onConfirm={async () => {
          if (
            await w.save(
              "/admin/tenant",
              "PUT",
              { ...form, scope, confirmed: true },
              "Tenant policy saved",
            )
          )
            setConfirm(false);
        }}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
    </SettingsFrame>
  );
}
export function SecurityAdminPage() {
  const id = useWorkspace((s) => s.propertyId),
    { data: db } = useSuspenseQuery(adminOptions(id)),
    w = useAdminWrite();
  const [policy, setPolicy] = useState(db.security.mfaPolicy),
    [minutes, setMinutes] = useState(db.security.sessionMinutes),
    [confirm, setConfirm] = useState(false),
    [session, setSession] = useState<string | null>(null);
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">STAFF SECURITY</span>
          <h2>Security</h2>
        </div>
        <LockKeyhole className="text-muted-foreground" />
      </div>
      <section className="editor-section">
        <h3>MFA policy</h3>
        <div className="editor-grid">
          <SelectField
            name="mfaPolicy"
            label="Require multi-factor authentication"
            value={policy}
            onChange={(v) => setPolicy(v as typeof policy)}
            options={[
              { value: "optional", label: "Optional" },
              { value: "admins", label: "Administrators" },
              { value: "all", label: "All staff" },
            ]}
            errors={w.errors}
          />
          <TextField
            name="sessionMinutes"
            label="Session duration (minutes)"
            type="number"
            value={minutes}
            onChange={(v) => setMinutes(Number(v))}
            errors={w.errors}
          />
        </div>
        <Button className="mt-5" onClick={() => setConfirm(true)}>
          Review policy
        </Button>
      </section>
      <section className="editor-section">
        <h3>Active sessions</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Staff / device</th>
                <th>Location</th>
                <th>Last active</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {db.sessions.map((s) => (
                <tr key={s.id}>
                  <td>
                    {db.users.find((u) => u.id === s.userId)?.name}
                    <p className="table-description">
                      {s.device}
                      {s.current ? " · Current session" : ""}
                    </p>
                  </td>
                  <td>{s.location}</td>
                  <td>{new Date(s.lastActive).toLocaleString("en-GB")}</td>
                  <td>
                    <Status value={s.active ? "Active" : "Signed out"} />
                  </td>
                  <td>
                    {s.active && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          w.setErrors({});
                          setSession(s.id);
                        }}
                      >
                        <LogOut />
                        Sign out
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="editor-section">
        <h3>
          Encryption key status <span className="status-chip ml-2">Read-only</span>
        </h3>
        <div className="detail-grid">
          <span>Status</span>
          <strong>{db.security.encryption.status}</strong>
          <span>Algorithm</span>
          <strong>{db.security.encryption.algorithm}</strong>
          <span>Key reference</span>
          <strong>{db.security.encryption.keyId}</strong>
          <span>Last rotation</span>
          <strong>{db.security.encryption.rotatedAt.slice(0, 10)}</strong>
        </div>
      </section>
      <FormError errors={w.errors} />
      <ConfirmChange
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Change the security policy?"
        description={`MFA: ${policy}. Sessions: ${minutes} minutes. This is a mock policy; no real authentication provider is changed.`}
        pending={w.pending}
        onConfirm={async () => {
          if (
            await w.save(
              "/admin/security",
              "PUT",
              { mfaPolicy: policy, sessionMinutes: minutes, confirmed: true },
              "Security policy saved",
            )
          )
            setConfirm(false);
        }}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
      <ConfirmChange
        open={Boolean(session)}
        onClose={() => setSession(null)}
        title="Sign out this session?"
        description="The selected mock session will be revoked. Signing out the current session returns you to sign-in."
        pending={w.pending}
        onConfirm={async () => {
          const s = db.sessions.find((s) => s.id === session);
          if (
            await w.save(
              `/admin/sessions/${session}/sign-out`,
              "POST",
              { confirmed: true },
              "Session signed out",
            )
          ) {
            setSession(null);
            if (s?.current) useWorkspace.getState().signOut();
          }
        }}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
    </SettingsFrame>
  );
}
