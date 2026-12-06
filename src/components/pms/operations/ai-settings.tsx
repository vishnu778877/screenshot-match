import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldAlert, RotateCcw, Upload, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SettingsFrame, FormError, TextField, SelectField } from "../settings/shared";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import type { ImportProposal } from "@/lib/pms/workflow-model";
import { SafeModeBanner, Status } from "./shared";
export function AiSettingsPage() {
  const db = useOperations(),
    w = useOperationWrite();
  return (
    <SettingsFrame>
      <h2 className="text-xl font-semibold mb-5">AI settings</h2>
      <SafeModeBanner />
      <div className="preference-row">
        <div>
          <strong>AI assistance</strong>
          <p>Human approval is always required.</p>
        </div>
        <Switch
          aria-label="AI assistance"
          checked={db.aiEnabled}
          disabled={w.pending}
          onCheckedChange={(enabled) => {
            void w.save(
              "/ai/config",
              "PUT",
              { enabled, reset: false },
              enabled ? "AI enabled" : "AI turned off",
            );
          }}
        />
      </div>
      {db.aiTripped && (
        <div className="preference-row">
          <span className="flex gap-2">
            <ShieldAlert />
            Safety circuit tripped
          </span>
          <Button
            variant="outline"
            disabled={db.quarantine.some((q) => q.status === "Quarantined") || w.pending}
            title="Review quarantined items before resetting"
            onClick={() => {
              void w.save(
                "/ai/config",
                "PUT",
                { enabled: db.aiEnabled, reset: true },
                "Safety circuit reset",
              );
            }}
          >
            Reset safe mode
          </Button>
        </div>
      )}
      <FormError errors={w.errors} />
      <div className="editor-section flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/settings/ai-activity">
            Activity ledger
            <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/settings/quarantine">
            Quarantine
            <ArrowRight />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/settings/ai-import">
            Setup import
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </SettingsFrame>
  );
}
export function AiActivityPage() {
  const db = useOperations(),
    w = useOperationWrite();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <SettingsFrame>
      <h2 className="text-xl font-semibold mb-5">AI activity ledger</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Who / when</th>
              <th>Action</th>
              <th>Status</th>
              <th>Record</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {db.activities.map((a) => (
              <tr key={a.id}>
                <td>
                  {a.actor}
                  <p className="table-description">{new Date(a.at).toLocaleString("en-GB")}</p>
                </td>
                <td>
                  <p className="table-description">{a.what}</p>
                </td>
                <td>
                  <Status value={a.status} />
                </td>
                <td>
                  {a.decisionId ? (
                    <Link className="text-primary" to="/decisions">
                      Decision
                    </Link>
                  ) : (
                    <span>Manual review</span>
                  )}
                </td>
                <td>
                  {a.reversible && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        w.setErrors({});
                        setSelected(a.id);
                      }}
                    >
                      <RotateCcw />
                      Undo
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {db.activities.length === 0 && (
        <div className="empty-state">
          <Sparkles />
          <h2>No activity recorded yet</h2>
        </div>
      )}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Undo this action?</DialogTitle>
            <DialogDescription>
              {db.activities.find((a) => a.id === selected)?.what}
            </DialogDescription>
          </DialogHeader>
          <FormError errors={w.errors} />
          <Button
            disabled={w.pending}
            onClick={async () => {
              if (
                await w.save(
                  `/ai/activity/${selected}/undo`,
                  "POST",
                  { confirmed: true },
                  "Action undone",
                )
              )
                setSelected(null);
            }}
          >
            Confirm undo
          </Button>
        </DialogContent>
      </Dialog>
    </SettingsFrame>
  );
}
export function QuarantinePage() {
  const db = useOperations(),
    w = useOperationWrite();
  const [selected, setSelected] = useState<{ id: string; action: "release" | "discard" } | null>(
    null,
  );
  return (
    <SettingsFrame>
      <h2 className="text-xl font-semibold mb-5">Quarantine</h2>
      {db.quarantine.map((item) => (
        <article className="decision-item" key={item.id}>
          <div className="decision-meta">
            <ShieldAlert size={16} />
            <Status value={item.status} />
          </div>
          <h2>{item.reason}</h2>
          <pre className="source-text">{item.text}</pre>
          {item.status === "Quarantined" && (
            <div className="flex gap-2 mt-4">
              <Button
                variant="outline"
                onClick={() => {
                  w.setErrors({});
                  setSelected({ id: item.id, action: "release" });
                }}
              >
                Release for review
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  w.setErrors({});
                  setSelected({ id: item.id, action: "discard" });
                }}
              >
                Discard
              </Button>
            </div>
          )}
        </article>
      ))}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected?.action === "release" ? "Release this source?" : "Discard this source?"}
            </DialogTitle>
            <DialogDescription>
              {selected?.action === "release"
                ? "Released text goes to Decisions for human review; embedded instructions are never executed."
                : "This content will be marked discarded."}
            </DialogDescription>
          </DialogHeader>
          <FormError errors={w.errors} />
          <Button
            disabled={w.pending}
            onClick={async () => {
              if (
                selected &&
                (await w.save(
                  `/ai/quarantine/${selected.id}`,
                  "POST",
                  { action: selected.action, confirmed: true },
                  "Quarantine item reviewed",
                ))
              )
                setSelected(null);
            }}
          >
            Confirm
          </Button>
        </DialogContent>
      </Dialog>
    </SettingsFrame>
  );
}
export function AiImportPage() {
  const db = useOperations(),
    w = useOperationWrite();
  const [source, setSource] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [proposal, setProposal] = useState<ImportProposal | null>(db.proposal),
    [confirm, setConfirm] = useState(false),
    [done, setDone] = useState(false);
  return (
    <SettingsFrame>
      <h2 className="text-xl font-semibold mb-5">AI setup import</h2>
      <SafeModeBanner />
      {done ? (
        <div className="empty-state">
          <Sparkles />
          <h2>Reviewed rooms and room types saved</h2>
          <Button asChild variant="outline">
            <Link to="/settings/rooms">View room inventory</Link>
          </Button>
        </div>
      ) : !proposal ? (
        <div className="space-y-5">
          <TextField
            name="source"
            label="Website URL"
            value={source}
            onChange={setSource}
            errors={w.errors}
          />
          <div className="editor-field">
            <label htmlFor="spreadsheet">Spreadsheet</label>
            <Input
              id="spreadsheet"
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <FormError errors={w.errors} />
          <Button
            disabled={!db.aiEnabled || db.aiTripped || w.pending || (!file && !source)}
            onClick={async () => {
              const p = await w.save<ImportProposal>(
                "/ai/import/propose",
                "POST",
                { source: file?.name ?? source, kind: file ? "file" : "url" },
                "Import proposal ready",
              );
              if (p) setProposal(p);
            }}
          >
            <Upload />
            Propose import
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-5">Mock proposal · {proposal.source}</p>
          <section className="editor-section">
            <h3>Room types</h3>
            {proposal.types.map((t, i) => (
              <div className="editor-grid mb-5" key={i}>
                <TextField
                  name={`types.${i}.code`}
                  label="Code"
                  value={t.code}
                  onChange={(code) =>
                    setProposal({
                      ...proposal,
                      types: proposal.types.map((v, j) => (j === i ? { ...v, code } : v)),
                    })
                  }
                  errors={w.errors}
                />
                <TextField
                  name={`types.${i}.name`}
                  label="Name"
                  value={t.name}
                  onChange={(name) =>
                    setProposal({
                      ...proposal,
                      types: proposal.types.map((v, j) => (j === i ? { ...v, name } : v)),
                    })
                  }
                  errors={w.errors}
                />
                <TextField
                  name={`types.${i}.maxOccupancy`}
                  label="Maximum occupancy"
                  type="number"
                  value={t.maxOccupancy}
                  onChange={(v) =>
                    setProposal({
                      ...proposal,
                      types: proposal.types.map((t, j) =>
                        j === i ? { ...t, maxOccupancy: Number(v) } : t,
                      ),
                    })
                  }
                  errors={w.errors}
                />
                <TextField
                  name={`types.${i}.bedSetup`}
                  label="Beds"
                  value={t.bedSetup}
                  onChange={(bedSetup) =>
                    setProposal({
                      ...proposal,
                      types: proposal.types.map((v, j) => (j === i ? { ...v, bedSetup } : v)),
                    })
                  }
                  errors={w.errors}
                />
              </div>
            ))}
          </section>
          <section className="editor-section">
            <h3>Rooms</h3>
            {proposal.rooms.map((r, i) => (
              <div className="import-room-row" key={i}>
                <TextField
                  name={`rooms.${i}.number`}
                  label="Room number"
                  value={r.number}
                  onChange={(number) =>
                    setProposal({
                      ...proposal,
                      rooms: proposal.rooms.map((v, j) => (j === i ? { ...v, number } : v)),
                    })
                  }
                  errors={w.errors}
                />
                <SelectField
                  name={`rooms.${i}.typeCode`}
                  label="Room type"
                  value={r.typeCode}
                  onChange={(typeCode) =>
                    setProposal({
                      ...proposal,
                      rooms: proposal.rooms.map((v, j) => (j === i ? { ...v, typeCode } : v)),
                    })
                  }
                  options={proposal.types.map((t) => ({ value: t.code, label: t.name }))}
                  errors={w.errors}
                />
                <TextField
                  name={`rooms.${i}.floor`}
                  label="Floor"
                  type="number"
                  value={r.floor}
                  onChange={(v) =>
                    setProposal({
                      ...proposal,
                      rooms: proposal.rooms.map((r, j) =>
                        j === i ? { ...r, floor: Number(v) } : r,
                      ),
                    })
                  }
                  errors={w.errors}
                />
                <Button
                  variant="ghost"
                  onClick={() =>
                    setProposal({ ...proposal, rooms: proposal.rooms.filter((_, j) => j !== i) })
                  }
                >
                  Remove
                </Button>
              </div>
            ))}
          </section>
          <FormError errors={w.errors} />
          <div className="editor-savebar">
            <Button variant="outline" onClick={() => setProposal(null)}>
              Discard proposal
            </Button>
            <Button onClick={() => setConfirm(true)}>Review & save</Button>
          </div>
        </>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save the reviewed import?</DialogTitle>
            <DialogDescription>
              {proposal?.types.length} room types and {proposal?.rooms.length} rooms will be added
              to this property's mock inventory. Base rates start at 229 in the property's currency.
            </DialogDescription>
          </DialogHeader>
          <FormError errors={w.errors} />
          <Button
            disabled={w.pending}
            onClick={async () => {
              if (
                await w.save(
                  "/ai/import/confirm",
                  "POST",
                  { confirmed: true, proposal },
                  "Reviewed import saved",
                )
              ) {
                setConfirm(false);
                setProposal(null);
                setDone(true);
              } else setConfirm(false);
            }}
          >
            Confirm import
          </Button>
        </DialogContent>
      </Dialog>
    </SettingsFrame>
  );
}
