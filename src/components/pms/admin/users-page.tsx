import { useState, Fragment } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Shield, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SettingsFrame, TextField, SelectField, Field, FormError } from "../settings/shared";
import { Status } from "../operations/shared";
import { useWorkspace } from "@/lib/pms/store";
import { adminOptions, useAdminWrite } from "@/lib/pms/admin-api";
import { propertyListOptions } from "@/lib/pms/settings-api";
import { modules, type StaffInput, type AdminUser } from "@/lib/pms/admin-model";
import { ConfirmChange } from "./shared";
const blank: StaffInput = { name: "", email: "", role: "Front Desk", propertyIds: ["halden"] };
export function UsersAdminPage() {
  const id = useWorkspace((s) => s.propertyId),
    { data: db } = useSuspenseQuery(adminOptions(id)),
    { data: properties } = useSuspenseQuery(propertyListOptions()),
    w = useAdminWrite();
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<AdminUser | null>(null),
    [form, setForm] = useState<StaffInput>(blank),
    [enabled, setEnabled] = useState(true),
    [confirm, setConfirm] = useState(false);
  const edit = (user?: AdminUser) => {
    w.setErrors({});
    setEditing(user ?? null);
    setForm(
      user
        ? {
            name: user.name,
            email: user.email,
            role: db.assignments[user.id] ?? "Front Desk",
            propertyIds: user.propertyIds,
          }
        : { ...blank, propertyIds: [id] },
    );
    setEnabled(user?.enabled ?? true);
    setOpen(true);
  };
  const save = async () => {
    const result = await w.save(
      `/admin/users${editing ? `/${editing.id}` : ""}`,
      editing ? "PUT" : "POST",
      editing ? { ...form, enabled, confirmed: true } : form,
      editing ? "Staff account updated" : "Staff account created",
    );
    if (result) {
      setOpen(false);
      setConfirm(false);
    }
  };
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">COMPANY ACCESS</span>
          <h2>Users & roles</h2>
        </div>
        <Button onClick={() => edit()}>
          <Plus />
          Create user
        </Button>
      </div>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Permission matrix</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-6">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Staff member</th>
                  <th>Role</th>
                  <th>Properties</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {db.users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <p className="table-description">{u.email}</p>
                    </td>
                    <td>
                      <span className="status-chip">{db.assignments[u.id]}</span>
                    </td>
                    <td>
                      {u.propertyIds
                        .map((id) => properties.find((p) => p.id === id)?.name)
                        .join(", ")}
                    </td>
                    <td>
                      <Status value={u.enabled ? "Active" : "Disabled"} />
                    </td>
                    <td>
                      <Button variant="outline" size="sm" onClick={() => edit(u)}>
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="roles" className="mt-6">
          <div className="table-wrap">
            <table className="data-table permission-matrix">
              <thead>
                <tr>
                  <th>Module / permission</th>
                  {db.roles.map((r) => (
                    <th key={r.name}>{r.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modules.map((module) => (
                  <Fragment key={module.name}>
                    <tr className="matrix-module">
                      <th colSpan={5}>{module.name}</th>
                    </tr>
                    {module.permissions.map((p) => (
                      <tr key={p}>
                        <td>{p}</td>
                        {db.roles.map((r) => (
                          <td key={r.name}>
                            <Checkbox
                              checked={r.permissions.includes(p)}
                              disabled
                              aria-label={`${r.name}: ${p}`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Phase 0 roles are fixed. Assign a role on the staff account.
          </p>
        </TabsContent>
      </Tabs>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>{editing ? "Manage staff account" : "Create staff account"}</DialogTitle>
            <DialogDescription>Company role and allowed properties</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editing ? setConfirm(true) : void save();
            }}
          >
            <div className="editor-grid">
              <TextField
                name="name"
                label="Name"
                value={form.name}
                onChange={(name) => setForm({ ...form, name })}
                errors={w.errors}
              />
              <TextField
                name="email"
                label="Email"
                value={form.email}
                onChange={(email) => setForm({ ...form, email })}
                errors={w.errors}
              />
              <SelectField
                name="role"
                label="Role"
                value={form.role}
                onChange={(role) => setForm({ ...form, role: role as StaffInput["role"] })}
                options={db.roles.map((r) => ({ value: r.name, label: r.name }))}
                errors={w.errors}
              />
            </div>
            <Field name="propertyIds" label="Allowed properties" errors={w.errors}>
              <div className="flex flex-wrap gap-5 my-3">
                {properties.map((p) => (
                  <label key={p.id} className="flex gap-2 items-center text-sm">
                    <Checkbox
                      checked={form.propertyIds.includes(p.id)}
                      onCheckedChange={(v) =>
                        setForm({
                          ...form,
                          propertyIds: v
                            ? [...form.propertyIds, p.id]
                            : form.propertyIds.filter((id) => id !== p.id),
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </Field>
            {editing && (
              <div className="preference-row">
                <strong>Account enabled</strong>
                <Switch
                  aria-label="Account enabled"
                  checked={enabled}
                  onCheckedChange={setEnabled}
                />
              </div>
            )}
            <FormError errors={w.errors} />
            <div className="editor-savebar">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={w.pending}>
                {editing ? "Review changes" : "Create user"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmChange
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Update this staff account?"
        description={`${form.name} · ${form.role} · ${enabled ? "enabled" : "disabled"}. Access changes affect this staff member's mock account.`}
        onConfirm={() => void save()}
        pending={w.pending}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
    </SettingsFrame>
  );
}
