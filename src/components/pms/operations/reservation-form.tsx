import { useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, Check, Search, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField, SelectField, Field, FormError } from "../settings/shared";
import { useWorkspace } from "@/lib/pms/store";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useOperations, useOperationWrite, quoteOptions } from "@/lib/pms/workflow-api";
import {
  staySchema,
  guestSchema,
  guestBlank,
  shiftDate,
  type BookingInput,
  type Guest,
  type Reservation,
  type Decision,
} from "@/lib/pms/workflow-model";
import { PriceBreakdown } from "./shared";
import { meOptions } from "@/lib/pms/queries";
import { can } from "@/lib/pms/permissions";
export function ReservationForm({
  initial,
  editingId,
  decisionId,
  onClose,
  onSaved,
}: {
  initial?: BookingInput;
  editingId?: string;
  decisionId?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const id = useWorkspace((s) => s.propertyId),
    db = useOperations(),
    { data: settings } = useSuspenseQuery(settingsOptions(id)),
    w = useOperationWrite();
  const role = useWorkspace((s) => s.role),
    { data: staff } = useQuery(meOptions(role));
  const mayConfirm = decisionId
    ? can(staff, "decision.approve") && db.aiEnabled && !db.aiTripped
    : can(staff, "reservation.create");
  const [step, setStep] = useState(0),
    [term, setTerm] = useState(""),
    [creating, setCreating] = useState(false),
    [guestForm, setGuestForm] = useState(guestBlank),
    [saved, setSaved] = useState<Reservation | null>(null);
  const [form, setForm] = useState<BookingInput>(
    initial ?? {
      stay: {
        arrival: settings.property.businessDate,
        departure: shiftDate(settings.property.businessDate, 1),
        guests: 2,
        quantity: 1,
        roomTypeId: settings.roomTypes[0]?.id ?? "",
        planId: settings.plans[0]?.id ?? "",
      },
      guestId: "",
      sharerIds: [],
      guarantee: "",
      notes: "",
      source: "staff",
      expectedTime: "15:00",
      doNotRentAcknowledged: false,
    },
  );
  const guest = db.guests.find((g) => g.id === form.guestId);
  const selectedPeople = db.guests.filter(
    (g) => g.id === form.guestId || form.sharerIds.includes(g.id),
  );
  const warning = selectedPeople.some((g) => g.doNotRent);
  const {
    data: quote,
    error: quoteError,
    isFetching: quoteLoading,
  } = useQuery({
    ...quoteOptions(id, form.stay, editingId),
    enabled: staySchema.safeParse(form.stay).success,
    retry: false,
  });
  const setStay = (key: keyof BookingInput["stay"], value: string | number) =>
    setForm((f) => ({ ...f, stay: { ...f.stay, [key]: value } }));
  const matches = db.guests.filter((g) =>
    `${g.name} ${g.email} ${g.phone}`.toLowerCase().includes(term.toLowerCase()),
  );
  const duplicates = db.guests.filter(
    (g) =>
      (guestForm.email && g.email.toLowerCase() === guestForm.email.toLowerCase()) ||
      (guestForm.phone && g.phone.replace(/\D/g, "") === guestForm.phone.replace(/\D/g, "")),
  );
  const validateStay = () => {
    const result = staySchema.safeParse(form.stay);
    if (!result.success) {
      w.setErrors(
        Object.fromEntries(result.error.issues.map((i) => [`stay.${i.path.join(".")}`, i.message])),
      );
      return false;
    }
    w.setErrors({});
    return true;
  };
  const next = () => {
    if (!validateStay()) return;
    if (step === 1 && (!quote || quote.available < form.stay.quantity || quoteLoading)) {
      w.setErrors({
        _form:
          quoteError?.message ??
          "No availability for the whole stay. Choose other dates or a room type.",
      });
      return;
    }
    if (step === 2 && !guest) {
      w.setErrors({ guestId: "Choose or create a guest." });
      return;
    }
    if (step === 3 && (!form.guarantee.trim() || (warning && !form.doNotRentAcknowledged))) {
      w.setErrors({
        ...(!form.guarantee.trim() ? { guarantee: "Enter a guarantee type" } : {}),
        ...(warning && !form.doNotRentAcknowledged
          ? { doNotRentAcknowledged: "Acknowledge the guest warning" }
          : {}),
      });
      return;
    }
    w.setErrors({});
    setStep(step + 1);
  };
  const confirm = async () => {
    if (!mayConfirm) {
      w.setErrors({
        _form: decisionId
          ? "Manager or Admin approval is required for this AI draft."
          : "You do not have permission to create reservations.",
      });
      return;
    }
    const result = await w.save<Reservation | Decision>(
      decisionId
        ? `/decisions/${decisionId}/approve`
        : `/reservations${editingId ? `/${editingId}` : ""}`,
      editingId ? "PUT" : "POST",
      decisionId ? { confirmed: true, booking: form } : form,
      decisionId
        ? "Draft approved and reservation confirmed"
        : editingId
          ? "Reservation updated"
          : "Reservation confirmed",
    );
    if (result) {
      const record =
        "confirmation" in result ? result : db.reservations.find((r) => r.id === result.resultId);
      if (record) setSaved(record);
      else if ("resultId" in result) {
        onSaved?.(result.resultId);
        onClose();
      }
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !w.pending) onClose();
      }}
    >
      <DialogContent className="editor-dialog booking-dialog">
        <DialogHeader>
          <DialogTitle>
            {saved
              ? "Reservation confirmed"
              : editingId
                ? "Change reservation"
                : decisionId
                  ? "Review booking draft"
                  : "New reservation"}
          </DialogTitle>
          <DialogDescription>
            {saved
              ? saved.confirmation
              : `${settings.property.name} · ${["Dates & guests", "Room & rate", "Guest profile", "Guarantee & notes", "Review & confirm"][step]}`}
          </DialogDescription>
        </DialogHeader>
        {saved ? (
          <div className="confirmation-state">
            <span className="confirmation-icon">
              <Check />
            </span>
            <h2>{saved.confirmation}</h2>
            <p>
              {guest?.name} · {saved.stay.arrival} – {saved.stay.departure}
            </p>
            <Button
              onClick={() => {
                onSaved?.(saved.id);
                onClose();
              }}
            >
              View reservation
            </Button>
          </div>
        ) : (
          <>
            <ol className="booking-steps">
              {["Stay", "Room", "Guest", "Details", "Review"].map((label, i) => (
                <li key={label} className={i === step ? "current" : i < step ? "complete" : ""}>
                  <span>{i < step ? <Check size={12} /> : i + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (step < 4) next();
                else void confirm();
              }}
            >
              {step === 0 && (
                <div className="editor-grid">
                  <TextField
                    name="stay.arrival"
                    label="Arrival"
                    type="date"
                    value={form.stay.arrival}
                    onChange={(v) => setStay("arrival", v)}
                    errors={w.errors}
                  />
                  <TextField
                    name="stay.departure"
                    label="Departure"
                    type="date"
                    value={form.stay.departure}
                    onChange={(v) => setStay("departure", v)}
                    errors={w.errors}
                  />
                  <TextField
                    name="stay.guests"
                    label="Guests (total)"
                    type="number"
                    min={1}
                    value={form.stay.guests}
                    onChange={(v) => setStay("guests", Number(v))}
                    errors={w.errors}
                  />
                  <TextField
                    name="stay.quantity"
                    label="Rooms"
                    type="number"
                    min={1}
                    value={form.stay.quantity}
                    onChange={(v) => setStay("quantity", Number(v))}
                    errors={w.errors}
                  />
                </div>
              )}
              {step === 1 && (
                <>
                  <div className="editor-grid">
                    <SelectField
                      name="stay.roomTypeId"
                      label="Room type"
                      value={form.stay.roomTypeId}
                      onChange={(v) => setStay("roomTypeId", v)}
                      options={settings.roomTypes.map((t) => ({
                        value: t.id,
                        label: `${t.name} · ${t.maxOccupancy} guests / room`,
                      }))}
                      errors={w.errors}
                    />
                    <SelectField
                      name="stay.planId"
                      label="Rate plan"
                      value={form.stay.planId}
                      onChange={(v) => setStay("planId", v)}
                      options={settings.plans.map((p) => ({ value: p.id, label: p.name }))}
                      errors={w.errors}
                    />
                  </div>
                  {quoteLoading ? (
                    <p>Updating quote…</p>
                  ) : quoteError ? (
                    <p className="field-error" role="alert">
                      {quoteError.message}
                    </p>
                  ) : (
                    quote && (
                      <>
                        <span
                          className={`status-chip ${quote.available >= form.stay.quantity ? "success" : "warning"}`}
                        >
                          {quote.available} rooms available for the whole stay
                        </span>
                        <PriceBreakdown quote={quote} />
                      </>
                    )
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <Field name="guestId" label="Search guests" errors={w.errors}>
                    <Input
                      placeholder="Name, email or phone"
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                    />
                  </Field>
                  <div className="guest-search-results">
                    {matches.map((g) => (
                      <Button
                        type="button"
                        key={g.id}
                        variant={form.guestId === g.id ? "secondary" : "ghost"}
                        className="guest-option"
                        onClick={() => {
                          setForm((f) => ({
                            ...f,
                            guestId: g.id,
                            sharerIds: f.sharerIds.filter((v) => v !== g.id),
                            doNotRentAcknowledged: false,
                          }));
                          setCreating(false);
                        }}
                      >
                        <span>
                          <strong>{g.name}</strong>
                          <small>{g.email || g.phone}</small>
                        </span>
                        {g.vip && <span className="status-chip ai">VIP</span>}
                        {g.doNotRent && <AlertTriangle className="text-destructive" />}
                        {form.guestId === g.id && <Check />}
                      </Button>
                    ))}
                  </div>
                  <Button type="button" variant="outline" onClick={() => setCreating(!creating)}>
                    Create guest
                  </Button>
                  {creating && (
                    <div className="editor-section">
                      <div className="editor-grid">
                        <TextField
                          name="name"
                          label="Guest name"
                          value={guestForm.name}
                          onChange={(v) => setGuestForm((f) => ({ ...f, name: v }))}
                          errors={w.errors}
                        />
                        <TextField
                          name="email"
                          label="Email"
                          type="email"
                          value={guestForm.email}
                          onChange={(v) => setGuestForm((f) => ({ ...f, email: v }))}
                          errors={w.errors}
                        />
                        <TextField
                          name="phone"
                          label="Phone"
                          value={guestForm.phone}
                          onChange={(v) => setGuestForm((f) => ({ ...f, phone: v }))}
                          errors={w.errors}
                        />
                      </div>
                      {duplicates.length > 0 && (
                        <div className="safe-banner">
                          <span>
                            Email or phone matches {duplicates.map((g) => g.name).join(", ")}.
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const g = duplicates[0];
                              if (g) {
                                setForm((f) => ({ ...f, guestId: g.id }));
                                setCreating(false);
                              }
                            }}
                          >
                            Use existing guest
                          </Button>
                        </div>
                      )}
                      <Button
                        type="button"
                        disabled={w.pending}
                        onClick={async () => {
                          const valid = guestSchema.safeParse(guestForm);
                          if (!valid.success) {
                            w.setErrors(
                              Object.fromEntries(
                                valid.error.issues.map((i) => [i.path.join("."), i.message]),
                              ),
                            );
                            return;
                          }
                          const g = await w.save<Guest>(
                            "/guests",
                            "POST",
                            guestForm,
                            "Guest created",
                          );
                          if (g) {
                            setForm((f) => ({ ...f, guestId: g.id }));
                            setCreating(false);
                          }
                        }}
                      >
                        Save guest
                      </Button>
                    </div>
                  )}
                  {form.stay.guests > 1 && guest && (
                    <Field name="sharerIds" label="Sharers" errors={w.errors}>
                      <div className="sharer-list">
                        {db.guests
                          .filter((g) => g.id !== guest.id)
                          .map((g) => (
                            <label key={g.id} className="flex items-center gap-2 text-xs">
                              <Checkbox
                                checked={form.sharerIds.includes(g.id)}
                                onCheckedChange={(v) =>
                                  setForm((f) => ({
                                    ...f,
                                    sharerIds: v
                                      ? [...f.sharerIds, g.id]
                                      : f.sharerIds.filter((id) => id !== g.id),
                                    doNotRentAcknowledged: false,
                                  }))
                                }
                              />
                              {g.name}
                            </label>
                          ))}
                      </div>
                    </Field>
                  )}
                </>
              )}
              {step === 3 && (
                <>
                  <div className="editor-grid">
                    <TextField
                      name="guarantee"
                      label="Guarantee type"
                      value={form.guarantee}
                      onChange={(v) => setForm((f) => ({ ...f, guarantee: v }))}
                      errors={w.errors}
                    />
                    <SelectField
                      name="source"
                      label="Source"
                      value={form.source}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, source: v as BookingInput["source"] }))
                      }
                      options={["staff", "phone", "walk-in", "email"].map((value) => ({
                        value,
                        label: value,
                      }))}
                      errors={w.errors}
                    />
                    <TextField
                      name="expectedTime"
                      label="Expected time"
                      type="time"
                      value={form.expectedTime}
                      onChange={(v) => setForm((f) => ({ ...f, expectedTime: v }))}
                      errors={w.errors}
                    />
                  </div>
                  <Field name="notes" label="Notes" errors={w.errors}>
                    <Textarea
                      id="notes"
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    />
                  </Field>
                  {warning && (
                    <div className="safe-banner">
                      <AlertTriangle size={18} />
                      <Field
                        name="doNotRentAcknowledged"
                        label="Do-not-rent warning"
                        errors={w.errors}
                      >
                        <label className="flex gap-2">
                          <Checkbox
                            checked={form.doNotRentAcknowledged}
                            onCheckedChange={(v) =>
                              setForm((f) => ({ ...f, doNotRentAcknowledged: v === true }))
                            }
                          />
                          I have reviewed the flagged guest and accept responsibility for this
                          booking.
                        </label>
                      </Field>
                    </div>
                  )}
                </>
              )}
              {step === 4 && (
                <>
                  <div className="review-stay">
                    <h3>{guest?.name}</h3>
                    <p>
                      {form.stay.arrival} → {form.stay.departure}
                    </p>
                    <p>
                      {form.stay.quantity} room{form.stay.quantity > 1 ? "s" : ""} ·{" "}
                      {form.stay.guests} guests ·{" "}
                      {settings.roomTypes.find((t) => t.id === form.stay.roomTypeId)?.name}
                    </p>
                    <p>
                      {settings.plans.find((p) => p.id === form.stay.planId)?.name} ·{" "}
                      {form.guarantee} · {form.source}
                    </p>
                    {form.notes && <p>{form.notes}</p>}
                  </div>
                  {quote && <PriceBreakdown quote={quote} />}
                </>
              )}
              <FormError errors={w.errors} />
              {step === 4 && !mayConfirm && (
                <p className="field-error">
                  Manager or Admin approval is required for this AI draft.
                </p>
              )}
              <div className="editor-savebar">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={w.pending}
                  onClick={() => (step > 0 ? setStep(step - 1) : onClose())}
                >
                  {step > 0 ? "Back" : "Cancel"}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    w.pending ||
                    (step === 4 &&
                      (!mayConfirm ||
                        quoteLoading ||
                        !quote ||
                        quote.available < form.stay.quantity))
                  }
                >
                  {w.pending
                    ? "Confirming…"
                    : step === 4
                      ? editingId
                        ? "Confirm changes"
                        : "Confirm reservation"
                      : "Continue"}
                  <ChevronRight size={15} />
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
