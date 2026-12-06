import { useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, BedDouble, Ban, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";
import { TextField, FormError, Field } from "../settings/shared";
import { useWorkspace } from "@/lib/pms/store";
import { useOperations, useOperationWrite, freeRoomsOptions } from "@/lib/pms/workflow-api";
import { settingsOptions } from "@/lib/pms/settings-api";
import { ReservationForm } from "./reservation-form";
import { PriceBreakdown, Status } from "./shared";
import { Link } from '@tanstack/react-router';
import { Printer } from 'lucide-react';
export function ReservationDetail({
  reservationId,
  onClose,
}: {
  reservationId: string;
  onClose: () => void;
}) {
  const id = useWorkspace((s) => s.propertyId),
    db = useOperations(),
    { data: settings } = useSuspenseQuery(settingsOptions(id)),
    w = useOperationWrite();
  const r = db.reservations.find((r) => r.id === reservationId),
    guest = db.guests.find((g) => g.id === r?.guestId);
  const [edit, setEdit] = useState(false),
    [assign, setAssign] = useState(false),
    [cancel, setCancel] = useState(false),
    [reason, setReason] = useState(""),
    [roomIds, setRoomIds] = useState<string[]>(r?.roomIds ?? []);
  const { data: free, isFetching } = useQuery({
    ...freeRoomsOptions(id, reservationId),
    enabled: assign,
  });
  if (!r)
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reservation unavailable</DialogTitle>
            <DialogDescription>This record no longer exists.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent className="operation-sheet">
          <SheetHeader>
            <SheetTitle>{r.confirmation}</SheetTitle>
            <SheetDescription>
              {guest?.name} · {settings.property.name}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-5">
            <Status value={r.status} />
            {guest?.vip && <span className="status-chip ai ml-2">VIP</span>}
            <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/print" search={{property:id,kind:r.status==='Cancelled'?'cancellation':'confirmation',record:r.id}}><Printer size={14}/>Print {r.status==='Cancelled'?'cancellation':'confirmation'}</Link></Button>
          </div>
          <section className="editor-section">
            <h3>Stay details</h3>
            <div className="detail-grid">
              <span>Dates</span>
              <strong>
                {r.stay.arrival} – {r.stay.departure}
              </strong>
              <span>Room type</span>
              <strong>{settings.roomTypes.find((t) => t.id === r.stay.roomTypeId)?.name}</strong>
              <span>Guests / rooms</span>
              <strong>
                {r.stay.guests} / {r.stay.quantity}
              </strong>
              <span>Assigned rooms</span>
              <strong>
                {r.roomIds
                  .map((id) => settings.rooms.find((room) => room.id === id)?.number)
                  .join(", ") || "Unassigned"}
              </strong>
              <span>Sharers</span>
              <strong>
                {r.sharerIds.map((id) => db.guests.find((g) => g.id === id)?.name).join(", ") ||
                  "None"}
              </strong>
              <span>Expected time</span>
              <strong>{r.expectedTime}</strong>
              <span>Guarantee</span>
              <strong>{r.guarantee}</strong>
              <span>Source</span>
              <strong>{r.source}</strong>
            </div>
            {r.status === "Confirmed" && (
              <div className="flex flex-wrap gap-2 mt-5">
                <Button
                  variant="outline"
                  onClick={() => {
                    w.setErrors({});
                    setEdit(true);
                  }}
                >
                  <Pencil />
                  Change stay
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    w.setErrors({});
                    setRoomIds(r.roomIds);
                    setAssign(true);
                  }}
                >
                  <BedDouble />
                  Assign rooms
                </Button>
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    w.setErrors({});
                    setCancel(true);
                  }}
                >
                  <Ban />
                  Cancel reservation
                </Button>
              </div>
            )}
          </section>
          <section className="editor-section">
            <h3>Guest</h3>
            <p className="font-medium">{guest?.name}</p>
            <p className="text-sm text-muted-foreground mt-2">
              {guest?.email} · {guest?.phone}
            </p>
            <p className="text-sm mt-3">{guest?.preferences}</p>
            {guest?.doNotRent && <p className="field-error">Do not rent · staff review required</p>}
            {r.notes && <p className="text-sm mt-3 whitespace-pre-wrap">{r.notes}</p>}
          </section>
          <section className="editor-section">
            <h3>Price breakdown</h3>
            <PriceBreakdown quote={r.quote} />
          </section>
          <section className="editor-section">
            <h3>Change history</h3>
            <ol className="change-history">
              {[...r.history].reverse().map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  <Clock size={14} />
                  <div>
                    <strong>{h.text}</strong>
                    <p>
                      {h.actor} · {new Date(h.at).toLocaleString("en-GB")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </SheetContent>
      </Sheet>
      {edit && <ReservationForm initial={r} editingId={r.id} onClose={() => setEdit(false)} />}
      <Dialog open={assign} onOpenChange={setAssign}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>Assign rooms</DialogTitle>
            <DialogDescription>
              {r.stay.quantity} room{r.stay.quantity > 1 ? "s" : ""} · free for {r.stay.arrival} –{" "}
              {r.stay.departure}
            </DialogDescription>
          </DialogHeader>
          <Field name="roomIds" label="Available rooms" errors={w.errors}>
            <div className="assignment-list">
              {isFetching ? (
                <p>Checking the whole stay…</p>
              ) : (
                free?.map((room) => (
                  <label key={room.id}>
                    <Checkbox
                      checked={roomIds.includes(room.id)}
                      onCheckedChange={(v) =>
                        setRoomIds((ids) =>
                          v ? [...ids, room.id] : ids.filter((id) => id !== room.id),
                        )
                      }
                    />
                    <strong>{room.number}</strong>
                    <Status value={room.status} />
                  </label>
                ))
              )}
              {!isFetching && free?.length === 0 && <p>No rooms are free for the whole stay.</p>}
            </div>
          </Field>
          <FormError errors={w.errors} />
          <Button
            disabled={w.pending || isFetching}
            onClick={async () => {
              if (
                await w.save(
                  `/reservations/${r.id}/assignment`,
                  "PUT",
                  { roomIds },
                  "Room assignment saved",
                )
              )
                setAssign(false);
            }}
          >
            Save assignment
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={cancel} onOpenChange={setCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel {r.confirmation}?</DialogTitle>
            <DialogDescription>
              This releases the reserved inventory. The cancellation policy remains in the price
              breakdown.
            </DialogDescription>
          </DialogHeader>
          <TextField
            name="reason"
            label="Cancellation reason"
            value={reason}
            onChange={setReason}
            errors={w.errors}
          />
          <FormError errors={w.errors} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancel(false)}>
              Keep reservation
            </Button>
            <Button
              variant="destructive"
              disabled={w.pending}
              onClick={async () => {
                if (
                  await w.save(
                    `/reservations/${r.id}/cancel`,
                    "POST",
                    { reason, confirmed: true },
                    "Reservation cancelled",
                  )
                )
                  setCancel(false);
              }}
            >
              Confirm cancellation
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
