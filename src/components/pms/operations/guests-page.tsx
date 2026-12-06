import { useState, useEffect } from "react";
import { Users, Plus, Search, AlertTriangle, ArrowRight, GitMerge } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { TextField, Field, FormError } from "../settings/shared";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import { useWorkspace } from "@/lib/pms/store";
import { settingsOptions } from "@/lib/pms/settings-api";
import { guestBlank, type Guest, type GuestInput } from "@/lib/pms/workflow-model";
import { ReservationDetail } from "./reservation-detail";
import { Status } from "./shared";
import { ListActions } from './list-actions';
const guestFields = [
  "name",
  "email",
  "phone",
  "preferences",
  "vip",
  "doNotRent",
  "marketingConsent",
  "contactConsent",
] as const;
const labels: Record<keyof GuestInput, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  preferences: "Preferences",
  vip: "VIP",
  doNotRent: "Do not rent",
  marketingConsent: "Marketing consent",
  contactConsent: "Contact consent",
};
export function GuestMerge({ pair, onClose }: { pair: [Guest, Guest]; onClose: () => void }) {
  const w = useOperationWrite();
  const [choices, setChoices] = useState<Record<string, "left" | "right">>({}),
    [confirm, setConfirm] = useState(false);
  const fields = Object.fromEntries(
    guestFields.map((key) => [key, choices[key] === "right" ? pair[1][key] : pair[0][key]]),
  ) as GuestInput;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="editor-dialog merge-dialog">
        <DialogHeader>
          <DialogTitle>Compare guest profiles</DialogTitle>
          <DialogDescription>
            {pair[0].name} ↔ {pair[1].name}
          </DialogDescription>
        </DialogHeader>
        {confirm ? (
          <>
            <div className="safe-banner">
              <AlertTriangle />
              <span>
                Keep {pair[0].name}'s profile and remove {pair[1].name}'s duplicate. All stay
                history and sharers will move to the retained profile.
              </span>
            </div>
            <div className="detail-grid">
              {guestFields.map((key) => (
                <div className="contents" key={key}>
                  <span>{labels[key]}</span>
                  <strong>
                    {typeof fields[key] === "boolean"
                      ? fields[key]
                        ? "Yes"
                        : "No"
                      : fields[key] || "—"}
                  </strong>
                </div>
              ))}
            </div>
            <FormError errors={w.errors} />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirm(false)}>
                Back
              </Button>
              <Button
                disabled={w.pending}
                onClick={async () => {
                  if (
                    await w.save(
                      "/guests/merge",
                      "POST",
                      { keepId: pair[0].id, removeId: pair[1].id, fields, confirmed: true },
                      "Guest profiles merged",
                    )
                  )
                    onClose();
                }}
              >
                Confirm merge
                <GitMerge />
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="merge-compare">
              <div className="merge-head">
                <span>Retained field</span>
                <strong>{pair[0].name}</strong>
                <strong>{pair[1].name}</strong>
              </div>
              {guestFields.map((key) => (
                <div className="merge-row" key={key}>
                  <span>{labels[key]}</span>
                  {pair.map((g, i) => (
                    <Button
                      variant={
                        (choices[key] ?? "left") === (i === 0 ? "left" : "right")
                          ? "secondary"
                          : "outline"
                      }
                      key={g.id}
                      onClick={() =>
                        setChoices((c) => ({ ...c, [key]: i === 0 ? "left" : "right" }))
                      }
                    >
                      {typeof g[key] === "boolean" ? (g[key] ? "Yes" : "No") : g[key] || "—"}
                    </Button>
                  ))}
                </div>
              ))}
            </div>
            <Button onClick={() => setConfirm(true)}>
              Review merge
              <ArrowRight />
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
export function GuestsPage({record}:{record?:string}) {
  const db = useOperations(),
    id = useWorkspace((s) => s.propertyId),
    { data: settings } = useSuspenseQuery(settingsOptions(id)),
    w = useOperationWrite();
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState<string | null>(null),
    [form, setForm] = useState<GuestInput>(guestBlank),
    [editing, setEditing] = useState<string | null>(null),
    [open, setOpen] = useState(false),
    [merge, setMerge] = useState<[Guest, Guest] | null>(null),
    [reservation, setReservation] = useState<string | null>(null);
  const guest = db.guests.find((g) => g.id === selected);
  useEffect(()=>{if(record)setSelected(record);},[record]);
  const duplicates = db.guests.flatMap((a, i) =>
    db.guests
      .slice(i + 1)
      .filter(
        (b) =>
          (a.email && a.email.toLowerCase() === b.email.toLowerCase()) ||
          (a.phone && a.phone.replace(/\D/g, "") === b.phone.replace(/\D/g, "")),
      )
      .map((b) => [a, b] as [Guest, Guest]),
  );
  const edit = (g?: Guest) => {
    setForm(g ?? guestBlank);
    setEditing(g?.id ?? null);
    w.setErrors({});
    setOpen(true);
  };
  return (
    <>
      <div className="page-title-row">
        <h1>Guests</h1>
        <div className="flex flex-wrap gap-2"><ListActions kind="guests" filters={{search}}/><Button onClick={() => edit()}>
          <Plus />
          New guest
        </Button></div>
      </div>
      <Tabs defaultValue="profiles">
        <TabsList>
          <TabsTrigger value="profiles">Guest profiles</TabsTrigger>
          <TabsTrigger value="duplicates">
            Duplicates<span className="count-badge ml-2">{duplicates.length}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profiles" className="mt-6">
          <div className="page-toolbar">
            <span className="text-sm text-muted-foreground">
              {db.guests.length} guests · {settings.property.name}
            </span>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
              <Input
                aria-label="Search guests"
                placeholder="Name, email or phone"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Contact</th>
                  <th>Preferences</th>
                  <th>Flags</th>
                  <th>Stays</th>
                </tr>
              </thead>
              <tbody>
                {db.guests
                  .filter((g) =>
                    `${g.name} ${g.email} ${g.phone}`.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((g) => (
                    <tr key={g.id}>
                      <td>
                        <Button
                          variant="link"
                          className="table-name"
                          onClick={() => setSelected(g.id)}
                        >
                          {g.name}
                        </Button>
                      </td>
                      <td>
                        {g.email || "—"}
                        <p className="table-description">{g.phone}</p>
                      </td>
                      <td>
                        <p className="table-description">{g.preferences || "—"}</p>
                      </td>
                      <td>
                        {g.vip && <span className="status-chip ai">VIP</span>}
                        {g.doNotRent && (
                          <span className="status-chip warning ml-1">Do not rent</span>
                        )}
                      </td>
                      <td>
                        {
                          db.reservations.filter(
                            (r) => r.guestId === g.id || r.sharerIds.includes(g.id),
                          ).length
                        }
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
        <TabsContent value="duplicates" className="mt-6">
          {duplicates.map((pair) => (
            <div className="duplicate-row" key={pair[0].id + pair[1].id}>
              <Users />
              <div>
                <strong>
                  {pair[0].name} ↔ {pair[1].name}
                </strong>
                <p>Email or phone match · review both profiles</p>
              </div>
              <Button variant="outline" onClick={() => setMerge(pair)}>
                Compare
                <ArrowRight />
              </Button>
            </div>
          ))}
          {duplicates.length === 0 && (
            <div className="empty-state">
              <Users />
              <h2>No likely duplicates</h2>
            </div>
          )}
        </TabsContent>
      </Tabs>
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <SheetContent className="operation-sheet">
          <SheetHeader>
            <SheetTitle>{guest?.name}</SheetTitle>
            <SheetDescription>Guest profile · {settings.property.name}</SheetDescription>
          </SheetHeader>
          {guest && (
            <>
              <div className="flex gap-2 mt-5">
                {guest.vip && <span className="status-chip ai">VIP</span>}
                {guest.doNotRent && <span className="status-chip warning">Do not rent</span>}
                <Button variant="outline" size="sm" className="ml-auto" onClick={() => edit(guest)}>
                  Edit profile
                </Button>
              </div>
              <section className="editor-section">
                <h3>Contact & preferences</h3>
                <p>{guest.email || "No email"}</p>
                <p className="mt-2">{guest.phone || "No phone"}</p>
                <p className="text-sm mt-5 whitespace-pre-wrap">{guest.preferences}</p>
                <div className="detail-grid mt-5">
                  <span>Marketing consent</span>
                  <strong>{guest.marketingConsent ? "Yes" : "No"}</strong>
                  <span>Contact consent</span>
                  <strong>{guest.contactConsent ? "Yes" : "No"}</strong>
                </div>
              </section>
              <section className="editor-section">
                <h3>Stay history</h3>
                {db.reservations
                  .filter((r) => r.guestId === guest.id || r.sharerIds.includes(guest.id))
                  .map((r) => (
                    <Button
                      variant="ghost"
                      className="stay-history-row"
                      key={r.id}
                      onClick={() => setReservation(r.id)}
                    >
                      <span>
                        <strong>{r.confirmation}</strong>
                        <small>
                          {r.stay.arrival} – {r.stay.departure}
                        </small>
                      </span>
                      <Status value={r.status} />
                      <ArrowRight />
                    </Button>
                  ))}
              </section>
            </>
          )}
        </SheetContent>
      </Sheet>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit guest" : "New guest"}</DialogTitle>
            <DialogDescription>Contact details, preferences and consent</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await w.save(
                  `/guests${editing ? `/${editing}` : ""}`,
                  editing ? "PUT" : "POST",
                  form,
                  "Guest profile saved",
                )
              )
                setOpen(false);
            }}
          >
            <div className="editor-grid">
              {(["name", "email", "phone"] as const).map((key) => (
                <TextField
                  key={key}
                  name={key}
                  label={labels[key]}
                  value={form[key]}
                  onChange={(v) => setForm((f) => ({ ...f, [key]: v }))}
                  errors={w.errors}
                />
              ))}
            </div>
            <Field name="preferences" label="Preferences" errors={w.errors}>
              <Textarea
                id="preferences"
                value={form.preferences}
                onChange={(e) => setForm((f) => ({ ...f, preferences: e.target.value }))}
              />
            </Field>
            <div className="editor-grid mt-4">
              {(["vip", "doNotRent", "marketingConsent", "contactConsent"] as const).map((key) => (
                <label key={key} className="flex gap-2 items-center text-sm">
                  <Checkbox
                    checked={form[key]}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, [key]: v === true }))}
                  />
                  {labels[key]}
                </label>
              ))}
            </div>
            <FormError errors={w.errors} />
            <div className="editor-savebar">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button disabled={w.pending} type="submit">
                Save guest
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {merge && <GuestMerge pair={merge} onClose={() => setMerge(null)} />}{" "}
      {reservation && (
        <ReservationDetail reservationId={reservation} onClose={() => setReservation(null)} />
      )}
    </>
  );
}
