import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { SettingsFrame, TextField, SelectField } from "../settings/shared";
import { ListActions } from "../operations/list-actions";
import { useWorkspace } from "@/lib/pms/store";
import { auditOptions } from "@/lib/pms/admin-api";
import type { AuditRecord } from "@/lib/pms/admin-model";
export function AuditAdminPage() {
  const id = useWorkspace((s) => s.propertyId),
    [filters, setFilters] = useState({
      user: "",
      recordType: "",
      recordId: "",
      action: "",
      from: "",
      to: "",
    }),
    { data: records } = useSuspenseQuery(auditOptions(id, filters)),
    [selected, setSelected] = useState<AuditRecord | null>(null);
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">TRACEABLE CHANGES</span>
          <h2>Audit log</h2>
        </div>
        <ListActions kind="audit" filters={filters} />
      </div>
      <div className="operation-filters">
        {(["user", "recordType", "recordId"] as const).map((key) => (
          <TextField
            key={key}
            name={`audit-${key}`}
            label={key === "recordType" ? "Record type" : key === "recordId" ? "Record ID" : "User"}
            value={filters[key]}
            onChange={(v) => setFilters({ ...filters, [key]: v })}
            errors={{}}
          />
        ))}
        <SelectField
          name="audit-action"
          label="Action"
          value={filters.action || "all"}
          onChange={(v) => setFilters({ ...filters, action: v === "all" ? "" : v })}
          options={["all", "POST", "PUT", "DELETE"].map((v) => ({
            value: v,
            label:
              v === "all"
                ? "All actions"
                : v === "POST"
                  ? "Create / action"
                  : v === "PUT"
                    ? "Update"
                    : "Delete",
          }))}
          errors={{}}
        />
        <TextField
          name="audit-from"
          label="From"
          type="date"
          value={filters.from}
          onChange={(from) => setFilters({ ...filters, from })}
          errors={{}}
        />
        <TextField
          name="audit-to"
          label="To"
          type="date"
          value={filters.to}
          onChange={(to) => setFilters({ ...filters, to })}
          errors={{}}
        />
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              <th>User</th>
              <th>Record</th>
              <th>Action</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.at).toLocaleString("en-GB")}</td>
                <td>{r.user}</td>
                <td>
                  {r.recordType}
                  <p className="table-description">{r.recordId}</p>
                </td>
                <td>
                  <span className="status-chip">{r.action}</span>
                </td>
                <td>
                  <Button variant="outline" size="sm" onClick={() => setSelected(r)}>
                    View change
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {records.length === 0 && (
        <div className="empty-state">
          <Clock />
          <h2>No matching changes</h2>
          <p>Changes made in this mock session appear here.</p>
        </div>
      )}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <SheetContent className="operation-sheet audit-sheet">
          <SheetHeader>
            <SheetTitle>
              {selected?.recordType} · {selected?.action}
            </SheetTitle>
            <SheetDescription>
              {selected?.user} · {selected?.at}
            </SheetDescription>
          </SheetHeader>
          <p className="text-xs text-muted-foreground mt-4">Record ID: {selected?.recordId}</p>
          <div className="audit-values">
            <section>
              <h3>Before</h3>
              <pre>{JSON.stringify(selected?.before, null, 2)}</pre>
            </section>
            <section>
              <h3>After</h3>
              <pre>{JSON.stringify(selected?.after, null, 2)}</pre>
            </section>
          </div>
        </SheetContent>
      </Sheet>
    </SettingsFrame>
  );
}
