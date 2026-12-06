import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ShieldAlert, ArrowRight, Power, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsFrame, TextField, SelectField, FormError } from "../settings/shared";
import { SafeModeBanner } from "../operations/shared";
import { useOperations } from "@/lib/pms/workflow-api";
import { useWorkspace } from "@/lib/pms/store";
import { adminOptions, useAdminWrite } from "@/lib/pms/admin-api";
import { models, type AiConfig } from "@/lib/pms/admin-model";
import { ConfirmChange } from "./shared";
export function AiPolicyPage() {
  const id = useWorkspace((s) => s.propertyId),
    { data: db } = useSuspenseQuery(adminOptions(id)),
    operations = useOperations(),
    w = useAdminWrite();
  const [form, setForm] = useState<AiConfig>(db.ai),
    [confirm, setConfirm] = useState(false),
    [power, setPower] = useState<"toggle" | "reset" | null>(null);
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">ASSISTANCE & SAFETY</span>
          <h2>AI settings</h2>
        </div>
        <span
          className={`status-chip ${operations.aiEnabled && !operations.aiTripped ? "success" : "warning"}`}
        >
          {operations.aiEnabled && !operations.aiTripped ? "AI on" : "Safe mode"}
        </span>
      </div>
      <SafeModeBanner />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setConfirm(true);
        }}
      >
        <section className="editor-section">
          <h3>Model provider & routing</h3>
          <div className="editor-grid">
            <SelectField
              name="provider"
              label="Primary provider"
              value={form.provider}
              onChange={(provider) =>
                setForm({
                  ...form,
                  provider: provider as AiConfig["provider"],
                  primaryModel: models[provider]?.[0] ?? "",
                })
              }
              options={["OpenAI", "Anthropic", "Google"].map((value) => ({ value, label: value }))}
              errors={w.errors}
            />
            <SelectField
              name="primaryModel"
              label="Primary model"
              value={form.primaryModel}
              onChange={(primaryModel) => setForm({ ...form, primaryModel })}
              options={(models[form.provider] ?? []).map((value) => ({ value, label: value }))}
              errors={w.errors}
            />
            <SelectField
              name="fallbackProvider"
              label="Fallback provider"
              value={form.fallbackProvider}
              onChange={(v) =>
                setForm({ ...form, fallbackProvider: v as AiConfig["fallbackProvider"] })
              }
              options={["None", "OpenAI", "Anthropic", "Google"].map((value) => ({
                value,
                label: value,
              }))}
              errors={w.errors}
            />
            <SelectField
              name="routing"
              label="Routing priority"
              value={form.routing}
              onChange={(v) => setForm({ ...form, routing: v as AiConfig["routing"] })}
              options={["balanced", "quality", "cost"].map((value) => ({ value, label: value }))}
              errors={w.errors}
            />
          </div>
        </section>
        <section className="editor-section">
          <h3>Guardrails</h3>
          <div className="editor-grid">
            <TextField
              name="guardrails.maxRateAdjustment"
              label="Maximum rate adjustment (%)"
              type="number"
              value={form.guardrails.maxRateAdjustment}
              onChange={(v) =>
                setForm({
                  ...form,
                  guardrails: { ...form.guardrails, maxRateAdjustment: Number(v) },
                })
              }
              errors={w.errors}
            />
            <TextField
              name="guardrails.minConfidence"
              label="Minimum confidence (%)"
              type="number"
              value={form.guardrails.minConfidence}
              onChange={(v) =>
                setForm({ ...form, guardrails: { ...form.guardrails, minConfidence: Number(v) } })
              }
              errors={w.errors}
            />
          </div>
          <div className="policy-note mt-5">
            <p>
              Suspicious content blocking and action reasons are mandatory. Adjustments are limited
              to 20%; all changes remain drafts.
            </p>
          </div>
        </section>
        <section className="editor-section">
          <h3>Autonomy by action</h3>
          <div className="autonomy-row">
            <span>Booking writes</span>
            <strong className="status-chip ai">
              <LockKeyhole size={12} />
              L2 · Needs approval
            </strong>
          </div>
          {(["roomAssignment", "holdRelease", "guestMerge", "rateChanges"] as const).map((key) => (
            <div className="autonomy-row" key={key}>
              <span>
                {
                  {
                    roomAssignment: "Room assignment",
                    holdRelease: "Hold release",
                    guestMerge: "Guest merge",
                    rateChanges: "Rate changes",
                  }[key]
                }
              </span>
              <SelectField
                name={`autonomy.${key}`}
                label={`${key} autonomy`}
                value={form.autonomy[key]}
                onChange={(v) => setForm({ ...form, autonomy: { ...form.autonomy, [key]: v } })}
                options={[
                  { value: "L0", label: "L0 · Off" },
                  { value: "L1", label: "L1 · Suggest" },
                  { value: "L2", label: "L2 · Needs approval" },
                ]}
                errors={w.errors}
              />
            </div>
          ))}
        </section>
        <FormError errors={w.errors} />
        <div className="editor-savebar">
          <span className="text-xs text-muted-foreground">
            Mock routing · no provider keys or live AI calls
          </span>
          <Button type="submit" disabled={w.pending}>
            Review AI policy
          </Button>
        </div>
      </form>
      <section className="editor-section">
        <h3>Safe mode & kill switch</h3>
        <div className="flex flex-wrap gap-3">
          <Button
            variant={operations.aiEnabled ? "destructive" : "outline"}
            onClick={() => {
              w.setErrors({});
              setPower("toggle");
            }}
          >
            <Power />
            {operations.aiEnabled ? "Turn AI off" : "Turn AI on"}
          </Button>
          {operations.aiTripped && (
            <Button
              variant="outline"
              disabled={operations.quarantine.some((q) => q.status === "Quarantined")}
              onClick={() => setPower("reset")}
            >
              <ShieldAlert />
              Reset safety circuit
            </Button>
          )}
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
        </div>
      </section>
      <ConfirmChange
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Apply this AI policy?"
        description="Routing and guardrails will change for this property's mock assistance. Booking writes remain fixed at L2 and require a person."
        pending={w.pending}
        onConfirm={async () => {
          if (await w.save("/admin/ai", "PUT", { ...form, confirmed: true }, "AI policy saved"))
            setConfirm(false);
        }}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
      <ConfirmChange
        open={Boolean(power)}
        onClose={() => setPower(null)}
        title={
          power === "reset"
            ? "Reset safe mode?"
            : operations.aiEnabled
              ? "Turn all AI assistance off?"
              : "Turn AI assistance on?"
        }
        description="Manual hotel work remains available. No pending draft is silently applied."
        pending={w.pending}
        onConfirm={async () => {
          if (
            await w.save(
              "/admin/ai/power",
              "POST",
              {
                enabled: power === "reset" ? operations.aiEnabled : !operations.aiEnabled,
                reset: power === "reset",
                confirmed: true,
              },
              "AI power setting saved",
            )
          )
            setPower(null);
        }}
      >
        <FormError errors={w.errors} />
      </ConfirmChange>
    </SettingsFrame>
  );
}
