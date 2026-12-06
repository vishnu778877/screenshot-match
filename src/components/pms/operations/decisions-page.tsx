import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Inbox, Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { SelectField, TextField, FormError } from "../settings/shared";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import { meOptions } from "@/lib/pms/queries";
import { useWorkspace } from "@/lib/pms/store";
import { can } from "@/lib/pms/permissions";
import type { Decision } from "@/lib/pms/workflow-model";
import { ReservationForm } from "./reservation-form";
import { ReservationDetail } from "./reservation-detail";
import { GuestMerge } from "./guests-page";
import { SafeModeBanner, Status } from "./shared";
export function DecisionsPage() {
  const db = useOperations(),
    w = useOperationWrite(),
    role = useWorkspace((s) => s.role),
    { data: user } = useQuery(meOptions(role));
  const [type, setType] = useState("all"),
    [status, setStatus] = useState("Pending"),
    [selected, setSelected] = useState<Decision | null>(null),
    [action, setAction] = useState<"approve" | "reject">("approve"),
    [edit, setEdit] = useState<Decision | null>(null),
    [reason, setReason] = useState(""),
    [reservation, setReservation] = useState<string | null>(null),
    [merge, setMerge] = useState(false);
  const enabled = db.aiEnabled && !db.aiTripped,
    allowed = can(user, "decision.approve");
  const rows = db.decisions.filter(
    (d) => (type === "all" || d.type === type) && (status === "all" || d.status === status),
  );
  const pairA = db.guests.find((g) => g.id === "james"),
    pairB = db.guests.find((g) => g.id === "james-copy");
  const review = (d: Decision, mode: "approve" | "reject") => {
    w.setErrors({});
    setReason("");
    setAction(mode);
    if (mode === "approve" && d.type === "Guest merge") {
      setMerge(true);
      return;
    }
    setSelected(d);
  };
  return (
    <>
      <div className="page-title-row">
        <h1>Decisions</h1>
        <span className="status-chip ai">
          <Sparkles size={13} />
          {db.decisions.filter((d) => d.status === "Pending").length} pending approvals
        </span>
      </div>
      <SafeModeBanner />
      {!allowed && (
        <p className="policy-note mb-6">
          Manager or Admin approval is required. You can review drafts and prepare edits.
        </p>
      )}
      <div className="operation-filters">
        <SelectField
          name="decision-type"
          label="Type"
          value={type}
          onChange={setType}
          options={[
            "all",
            "Booking draft",
            "Oversell alert",
            "Hold release",
            "Duplicate / fraud",
            "Guest merge",
          ].map((v) => ({ value: v, label: v === "all" ? "All types" : v }))}
          errors={{}}
        />
        <SelectField
          name="decision-status"
          label="Status"
          value={status}
          onChange={setStatus}
          options={["all", "Pending", "Approved", "Rejected"].map((v) => ({
            value: v,
            label: v === "all" ? "All statuses" : v,
          }))}
          errors={{}}
        />
      </div>
      <div className="decision-list">
        {rows.map((d) => (
          <article className="decision-item" key={d.id}>
            <div className="decision-meta">
              <span className="status-chip ai">
                <Sparkles size={12} />
                AI draft
              </span>
              <span>
                {d.type} · {d.confidence}% confidence
              </span>
              <Status value={d.status} />
            </div>
            <h2>{d.title}</h2>
            <ul>
              {d.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <details>
              <summary>Source text</summary>
              <pre>{d.sourceText}</pre>
            </details>
            <div className="decision-actions">
              {d.status === "Pending" ? (
                <>
                  <Button
                    disabled={!allowed || !enabled}
                    title={
                      !enabled
                        ? "AI is in safe mode"
                        : !allowed
                          ? "Manager or Admin approval required"
                          : "Review approval"
                    }
                    onClick={() => review(d, "approve")}
                  >
                    <Check />
                    Approve
                  </Button>
                  {d.booking && (
                    <Button
                      variant="outline"
                      disabled={!enabled}
                      title={!enabled ? "AI is in safe mode" : "Edit draft"}
                      onClick={() => setEdit(d)}
                    >
                      <Pencil />
                      Edit
                    </Button>
                  )}
                  <Button variant="ghost" disabled={!allowed} onClick={() => review(d, "reject")}>
                    <X />
                    Reject
                  </Button>
                </>
              ) : d.resultId && d.type === "Booking draft" ? (
                <Button variant="outline" onClick={() => setReservation(d.resultId)}>
                  View reservation
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">Reviewed by staff</span>
              )}
            </div>
          </article>
        ))}
      </div>
      {rows.length === 0 && (
        <div className="empty-state">
          <Inbox />
          <h2>No decisions match these filters</h2>
        </div>
      )}
      {edit?.booking && (
        <ReservationForm
          initial={edit.booking}
          decisionId={edit.id}
          onClose={() => setEdit(null)}
          onSaved={setReservation}
        />
      )}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "approve" ? "Approve this draft?" : "Reject this draft?"}
            </DialogTitle>
            <DialogDescription>{selected?.title}</DialogDescription>
          </DialogHeader>
          {action === "reject" ? (
            <TextField
              name="reason"
              label="Rejection reason"
              value={reason}
              onChange={setReason}
              errors={w.errors}
            />
          ) : (
            <p className="text-sm">
              {selected?.type === "Hold release"
                ? "The held rooms will return to sellable inventory."
                : selected?.type === "Booking draft"
                  ? "This will create a confirmed reservation using the current quote and availability."
                  : "This acknowledges the alert. No reservation or guest data will be changed."}
            </p>
          )}
          <FormError errors={w.errors} />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setSelected(null)}>
              Back
            </Button>
            <Button
              disabled={w.pending}
              onClick={async () => {
                if (!selected) return;
                const d = await w.save<Decision>(
                  `/decisions/${selected.id}/${action}`,
                  "POST",
                  action === "approve" ? { confirmed: true } : { reason },
                  action === "approve" ? "Decision approved" : "Draft rejected",
                );
                if (d) {
                  setSelected(null);
                  if (d.type === "Booking draft" && d.resultId) setReservation(d.resultId);
                }
              }}
            >
              Confirm {action === "approve" ? "approval" : "rejection"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {merge && pairA && pairB && (
        <GuestMerge pair={[pairA, pairB]} onClose={() => setMerge(false)} />
      )}{" "}
      {reservation && (
        <ReservationDetail reservationId={reservation} onClose={() => setReservation(null)} />
      )}
    </>
  );
}
