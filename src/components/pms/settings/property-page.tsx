import { useRef, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Sunset, Upload, CalendarClock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
import {
  propertySchema,
  advanceDate,
  type PropertyInput,
  type PropertyConfig,
} from "@/lib/pms/settings-model";
import { businessDate } from "@/lib/pms/formatters";
import {
  SettingsFrame,
  TextField,
  SelectField,
  SaveBar,
  FormError,
  useSettingsWrite,
} from "./shared";
export function PropertyPage() {
  const id = useWorkspace((s) => s.propertyId);
  const { data } = useSuspenseQuery(settingsOptions(id));
  return (
    <SettingsFrame>
      <PropertyEditor
        key={`${id}:${data.property.businessDate}:${data.property.name}:${data.property.logoUrl}`}
        property={data.property}
      />
    </SettingsFrame>
  );
}
function PropertyEditor({ property }: { property: PropertyConfig }) {
  const [form, setForm] = useState<PropertyInput>({ ...property });
  const [confirm, setConfirm] = useState(false);
  const [fileName, setFileName] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const write = useSettingsWrite();
  const logoWrite = useSettingsWrite();
  const dateWrite = useSettingsWrite();
  const dirty =
    JSON.stringify(propertySchema.parse(property)) !==
    JSON.stringify(propertySchema.safeParse(form).success ? propertySchema.parse(form) : form);
  const change = (key: keyof PropertyInput, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));
  return (
    <>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">PROPERTY DETAILS</span>
          <h2>{property.name}</h2>
          <p>
            {property.location} · {property.company}
          </p>
        </div>
        <span className="status-chip success">
          <span className="status-dot" />
          Open
        </span>
      </div>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = propertySchema.safeParse(form);
          if (!parsed.success) {
            write.setErrors(
              Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])),
            );
            return;
          }
          await write.save("/settings", "PUT", parsed.data, "Property details saved");
        }}
      >
        <section className="editor-section">
          <h3>Identity & location</h3>
          <div className="logo-row">
            <span className="property-logo">
              <Sunset size={30} />
            </span>
            <div className="min-w-0">
              <strong className="text-sm">Property logo</strong>
              <p className="text-xs text-muted-foreground mt-1">
                {fileName ||
                  (form.logoUrl ? "Logo uploaded" : "PNG, JPG, WebP or SVG · up to 2 MB")}
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                ref={upload}
                className="hidden"
                aria-label="Upload property logo"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (
                    await logoWrite.save(
                      "/logo",
                      "POST",
                      { name: file.name, type: file.type, size: file.size },
                      "Logo uploaded to mock storage",
                    )
                  ) {
                    setFileName(file.name);
                    change(
                      "logoUrl",
                      `https://mock-assets.hotel.example/${property.id}/logo/${encodeURIComponent(file.name)}`,
                    );
                  }
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => upload.current?.click()}
                disabled={logoWrite.pending}
              >
                <Upload size={14} />
                {logoWrite.pending ? "Uploading…" : "Upload logo"}
              </Button>
              {Object.values(logoWrite.errors).map((error) => (
                <p key={error} role="alert" className="field-error">
                  {error}
                </p>
              ))}
              {form.logoUrl && <p className="mock-logo-url">{form.logoUrl}</p>}
            </div>
          </div>
          <div className="editor-grid">
            <TextField
              name="name"
              label="Property name"
              value={form.name}
              onChange={(v) => change("name", v)}
              errors={write.errors}
            />
            <TextField
              name="address"
              label="Street address"
              value={form.address}
              onChange={(v) => change("address", v)}
              errors={write.errors}
            />
            <SelectField
              name="timeZone"
              label="Time zone"
              value={form.timeZone}
              onChange={(v) => change("timeZone", v)}
              errors={write.errors}
              options={[
                "Europe/London",
                "Europe/Amsterdam",
                "Europe/Paris",
                "America/New_York",
                "Asia/Kolkata",
                "Asia/Singapore",
                "Australia/Sydney",
              ].map((v) => ({ value: v, label: v.replaceAll("_", " ") }))}
            />
            <SelectField
              name="currency"
              label="Currency"
              value={form.currency}
              onChange={(v) => {
                if (v === "GBP" || v === "EUR" || v === "USD") change("currency", v);
              }}
              errors={write.errors}
              options={[
                { value: "GBP", label: "GBP · British pound" },
                { value: "EUR", label: "EUR · Euro" },
                { value: "USD", label: "USD · US dollar" },
              ]}
            />
          </div>
        </section>
        <section className="editor-section">
          <h3>Contact details</h3>
          <div className="editor-grid">
            <TextField
              name="email"
              label="Email address"
              type="email"
              value={form.email}
              onChange={(v) => change("email", v)}
              errors={write.errors}
            />
            <TextField
              name="phone"
              label="Phone number"
              value={form.phone}
              onChange={(v) => change("phone", v)}
              errors={write.errors}
            />
            <TextField
              name="website"
              label="Website"
              value={form.website}
              onChange={(v) => change("website", v)}
              errors={write.errors}
            />
          </div>
        </section>
        <section className="editor-section">
          <h3>Stay timings</h3>
          <div className="editor-grid">
            <TextField
              name="checkIn"
              label="Check-in from"
              type="time"
              value={form.checkIn}
              onChange={(v) => change("checkIn", v)}
              errors={write.errors}
            />
            <TextField
              name="checkOut"
              label="Check-out by"
              type="time"
              value={form.checkOut}
              onChange={(v) => change("checkOut", v)}
              errors={write.errors}
            />
          </div>
        </section>
        <FormError errors={write.errors} />
        <SaveBar pending={write.pending} dirty={dirty} />
      </form>
      <section className="editor-section business-date-section">
        <div className="business-date-heading">
          <CalendarClock size={22} className="text-primary" />
          <div>
            <h3>Business date</h3>
            <p>
              {businessDate(property.businessDate)} {property.businessDate.slice(0, 4)}
            </p>
          </div>
          <span className="status-chip">Manual · Phase 0</span>
        </div>
        <div className="business-date-action">
          <p className="text-sm text-muted-foreground">
            Next business date: {businessDate(advanceDate(property.businessDate))}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              dateWrite.setErrors({});
              setConfirm(true);
            }}
          >
            Advance business date
            <ArrowRight size={15} />
          </Button>
        </div>
      </section>
      <Dialog
        open={confirm}
        onOpenChange={(v) => {
          if (!dateWrite.pending) setConfirm(v);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Advance business date?</DialogTitle>
            <DialogDescription>
              Move {property.name} from {businessDate(property.businessDate)} to{" "}
              {businessDate(advanceDate(property.businessDate))}. This cannot be undone from this
              screen.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Only this property's business date will change. No check-ins, check-outs or charges will
            be performed.
          </p>
          <FormError errors={dateWrite.errors} />
          {dateWrite.errors["businessDate"] && (
            <p className="field-error" role="alert">
              {dateWrite.errors["businessDate"]}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              disabled={dateWrite.pending}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={dateWrite.pending}
              onClick={async () => {
                if (
                  await dateWrite.save(
                    "/advance-business-date",
                    "POST",
                    { confirmed: true, expectedDate: property.businessDate },
                    "Business date advanced",
                  )
                )
                  setConfirm(false);
              }}
            >
              {dateWrite.pending ? "Advancing…" : "Confirm advance"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
