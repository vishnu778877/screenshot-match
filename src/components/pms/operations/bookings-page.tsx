import { useState, useEffect } from "react";
import { useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Sparkles, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Link } from "@tanstack/react-router";
import { TextField, SelectField, FormError } from "../settings/shared";
import { useWorkspace } from "@/lib/pms/store";
import { settingsOptions } from "@/lib/pms/settings-api";
import {
  useOperations,
  useOperationWrite,
  availabilityOptions,
  quoteOptions,
  reservationOptions,
} from "@/lib/pms/workflow-api";
import { meOptions } from "@/lib/pms/queries";
import { can } from "@/lib/pms/permissions";
import { shiftDate, type Stay, type BookingInput } from "@/lib/pms/workflow-model";
import { ReservationForm } from "./reservation-form";
import { ReservationDetail } from "./reservation-detail";
import { PriceBreakdown, Status, SafeModeBanner } from "./shared";
import { ListActions } from './list-actions';
export function ReservationsList({
  day,
  onOpen,
  searchSeed = "",
  date,
  typeSeed,
}: {
  day?: "arrivals" | "departures";
  onOpen: (id: string) => void;
  searchSeed?: string;
  date?: string;
  typeSeed?: string;
}) {
  const id = useWorkspace((s) => s.propertyId),
    db = useOperations(),
    { data: settings } = useSuspenseQuery(settingsOptions(id));
  const [search, setSearch] = useState(searchSeed),
    [status, setStatus] = useState("all"),
    [type, setType] = useState(typeSeed ?? "all"),
    [page, setPage] = useState(1),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const { data } = useSuspenseQuery(
    reservationOptions(id, {
      search,
      status: status === "all" ? "" : status,
      type: type === "all" ? "" : type,
      page: String(page),
      from,
      to,
      ...(day ? { day, date: date ?? settings.property.businessDate } : {}),
    }),
  );
  return (
    <>
      <ListActions kind={day ?? 'reservations'} filters={{search,status:status==='all'?'':status,type:type==='all'?'':type,from,to,...(day?{date:date??settings.property.businessDate}:{})}}/>
      <div className="operation-filters">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
          <Input
            className="pl-9"
            aria-label="Search reservations"
            placeholder="Guest or confirmation…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <SelectField
          name="reservation-status"
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={["all", "Confirmed", "In-house", "Departed", "Cancelled"].map((v) => ({
            value: v,
            label: v === "all" ? "All statuses" : v,
          }))}
          errors={{}}
        />
        <SelectField
          name="reservation-type"
          label="Room type"
          value={type}
          onChange={(v) => {
            setType(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "All room types" },
            ...settings.roomTypes.map((t) => ({ value: t.id, label: t.name })),
          ]}
          errors={{}}
        />
        {!day && (
          <>
            <TextField
              name="reservation-from"
              label="From"
              type="date"
              value={from}
              onChange={(v) => {
                setFrom(v);
                setPage(1);
              }}
              errors={{}}
            />
            <TextField
              name="reservation-to"
              label="To"
              type="date"
              value={to}
              onChange={(v) => {
                setTo(v);
                setPage(1);
              }}
              errors={{}}
            />
          </>
        )}
      </div>
      <div className="table-wrap">
        <table className="data-table reservation-table">
          <thead>
            <tr>
              <th>Guest</th>
              <th>{day ? "Expected" : "Stay"}</th>
              <th>Room type</th>
              <th>Room</th>
              <th>{day ? "Room status" : "Status"}</th>
              <th>Confirmation</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => {
              const guest = db.guests.find((g) => g.id === r.guestId);
              const room = db.board.find((room) => r.roomIds.includes(room.id));
              return (
                <tr key={r.id}>
                  <td>
                    <Button variant="link" className="table-name" onClick={() => onOpen(r.id)}>
                      {guest?.name}
                      {guest?.vip && <span className="status-chip ai">VIP</span>}
                    </Button>
                    {r.stay.quantity > 1 && (
                      <p className="table-description">
                        {r.stay.quantity} rooms · {r.stay.guests} guests
                      </p>
                    )}
                  </td>
                  <td>
                    {day ? (
                      r.expectedTime
                    ) : (
                      <>
                        {r.stay.arrival}
                        <br />
                        <span className="text-muted-foreground">{r.stay.departure}</span>
                      </>
                    )}
                  </td>
                  <td>{settings.roomTypes.find((t) => t.id === r.stay.roomTypeId)?.name}</td>
                  <td>
                    {r.roomIds
                      .map((id) => settings.rooms.find((room) => room.id === id)?.number)
                      .join(", ") || "Unassigned"}
                  </td>
                  <td>
                    <Status value={day ? (room?.status ?? "Unassigned") : r.status} />
                  </td>
                  <td>
                    <Button variant="ghost" size="sm" onClick={() => onOpen(r.id)}>
                      {r.confirmation}
                      <ChevronRight size={13} />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.total === 0 && (
        <div className="empty-state">
          <CalendarDays />
          <h2>No matching reservations</h2>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setStatus("all");
              setType("all");
              setFrom("");
              setTo("");
              setPage(1);
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <div className="list-pagination">
        <span>
          {data.total} reservations · page {page} of{" "}
          {Math.max(1, Math.ceil(data.total / data.pageSize))}
        </span>
        <div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous reservations page"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next reservations page"
            disabled={page * data.pageSize >= data.total}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </>
  );
}
function Availability({ onBook }: { onBook: (initial: BookingInput) => void }) {
  const id = useWorkspace((s) => s.propertyId),
    { data: settings } = useSuspenseQuery(settingsOptions(id));
  const [from, setFrom] = useState(settings.property.businessDate),
    [selection, setSelection] = useState<Stay | null>(null),
    [anchor, setAnchor] = useState<{ date: string; type: string } | null>(null);
  const { data: rows, isFetching } = useSuspenseQuery(availabilityOptions(id, from));
  const {
    data: quote,
    error,
    isFetching: quoting,
  } = useQuery({
    ...quoteOptions(
      id,
      selection ?? {
        arrival: from,
        departure: shiftDate(from, 1),
        guests: 2,
        quantity: 1,
        roomTypeId: settings.roomTypes[0]?.id ?? "",
        planId: settings.plans[0]?.id ?? "",
      },
    ),
    enabled: Boolean(selection),
  });
  const dates = Array.from({ length: 14 }, (_, i) => shiftDate(from, i));
  const select = (date: string, type: string) => {
    if (anchor?.type === type) {
      setSelection({
        arrival: date < anchor.date ? date : anchor.date,
        departure: shiftDate(date > anchor.date ? date : anchor.date, 1),
        guests: 2,
        quantity: 1,
        roomTypeId: type,
        planId: settings.plans[0]?.id ?? "",
      });
      setAnchor(null);
    } else setAnchor({ date, type });
  };
  return (
    <>
      <div className="page-toolbar">
        <span className="text-sm text-muted-foreground">
          {settings.property.name} · {isFetching ? "Updating inventory…" : "Live availability"}
        </span>
        <div className="month-navigation">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous 14 dates"
            onClick={() => {
              setFrom(shiftDate(from, -14));
              setAnchor(null);
            }}
          >
            <ChevronLeft />
          </Button>
          <Button variant="outline" onClick={() => setFrom(settings.property.businessDate)}>
            Today
          </Button>
          <strong>
            {from} – {dates[13]}
          </strong>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next 14 dates"
            onClick={() => {
              setFrom(shiftDate(from, 14));
              setAnchor(null);
            }}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="availability-scroll">
        <table className="availability-grid">
          <thead>
            <tr>
              <th>Room type</th>
              {dates.map((date) => (
                <th key={date}>
                  <span>
                    {new Date(`${date}T12:00Z`).toLocaleDateString("en-GB", { weekday: "short" })}
                  </span>
                  <strong>
                    {date.slice(8)}{" "}
                    {new Date(`${date}T12:00Z`).toLocaleDateString("en-GB", { month: "short" })}
                  </strong>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {settings.roomTypes.map((type) => (
              <tr key={type.id}>
                <th>
                  {type.name}
                  <small>
                    {settings.rooms.filter((r) => r.roomTypeId === type.id).length} rooms
                  </small>
                </th>
                {dates.map((date) => {
                  const cell = rows.find((r) => r.roomTypeId === type.id && r.date === date);
                  return (
                    <td key={date}>
                      <Button
                        variant="ghost"
                        className={`availability-cell ${cell?.sellable === 0 ? "unavailable" : (cell?.sellable ?? 0) <= 2 ? "low" : ""} ${anchor?.date === date && anchor.type === type.id ? "selected" : ""}`}
                        aria-label={`${type.name} ${date}: ${cell?.sellable ?? 0} sellable`}
                        onClick={() => select(date, type.id)}
                        onDoubleClick={() => {
                          setAnchor(null);
                          setSelection({
                            arrival: date,
                            departure: shiftDate(date, 1),
                            guests: 2,
                            quantity: 1,
                            roomTypeId: type.id,
                            planId: settings.plans[0]?.id ?? "",
                          });
                        }}
                      >
                        <strong>
                          {cell?.sellable ?? 0}
                          <small>sellable</small>
                        </strong>
                        <span>{cell?.holds ?? 0} held</span>
                        <span>{cell?.outOfOrder ?? 0} out of order</span>
                      </Button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="availability-legend">
        <span className="status-chip success">Available</span>
        <span className="status-chip warning">Limited / held</span>
        <span className="status-chip">Out of order</span>
        {anchor && <strong className="text-primary">Start date: {anchor.date}</strong>}
      </div>
      <Sheet
        open={Boolean(selection)}
        onOpenChange={(open) => {
          if (!open) setSelection(null);
        }}
      >
        <SheetContent className="operation-sheet">
          <SheetHeader>
            <SheetTitle>Stay quote</SheetTitle>
            <SheetDescription>
              {settings.roomTypes.find((t) => t.id === selection?.roomTypeId)?.name}
            </SheetDescription>
          </SheetHeader>
          {selection && (
            <div className="mt-6 space-y-5">
              <div className="editor-grid">
                <TextField
                  name="quote-arrival"
                  label="Arrival"
                  type="date"
                  value={selection.arrival}
                  onChange={(v) => setSelection({ ...selection, arrival: v })}
                  errors={{}}
                />
                <TextField
                  name="quote-departure"
                  label="Departure"
                  type="date"
                  value={selection.departure}
                  onChange={(v) => setSelection({ ...selection, departure: v })}
                  errors={{}}
                />
                <TextField
                  name="quote-guests"
                  label="Guests"
                  type="number"
                  min={1}
                  value={selection.guests}
                  onChange={(v) => setSelection({ ...selection, guests: Number(v) })}
                  errors={{}}
                />
                <TextField
                  name="quote-quantity"
                  label="Rooms"
                  type="number"
                  min={1}
                  value={selection.quantity}
                  onChange={(v) => setSelection({ ...selection, quantity: Number(v) })}
                  errors={{}}
                />
              </div>
              <SelectField
                name="quote-plan"
                label="Rate plan"
                value={selection.planId}
                onChange={(v) => setSelection({ ...selection, planId: v })}
                options={settings.plans.map((p) => ({ value: p.id, label: p.name }))}
                errors={{}}
              />
              {error && (
                <p className="field-error" role="alert">
                  {error.message}
                </p>
              )}
              {quoting ? (
                <p>Updating quote…</p>
              ) : (
                quote && (
                  <>
                    <span className="status-chip success">
                      {quote.available} available for the whole stay
                    </span>
                    <PriceBreakdown quote={quote} />
                    <Button
                      disabled={quote.available < selection.quantity || Boolean(error)}
                      onClick={() => {
                        onBook({
                          stay: selection,
                          guestId: "",
                          sharerIds: [],
                          guarantee: "",
                          notes: "",
                          source: "staff",
                          expectedTime: "15:00",
                          doNotRentAcknowledged: false,
                        });
                        setSelection(null);
                      }}
                    >
                      New reservation
                      <ChevronRight />
                    </Button>
                  </>
                )
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
export function BookingsPage({record,newReservation,view}:{record?:string;newReservation?:boolean;view?:string}) {
  const db = useOperations(),
    role = useWorkspace((s) => s.role),
    { data: user } = useQuery(meOptions(role)),
    w = useOperationWrite();
  const [creating, setCreating] = useState(false),
    [initial, setInitial] = useState<BookingInput | undefined>(),
    [selected, setSelected] = useState<string | null>(null),
    [draft, setDraft] = useState(false),
    [text, setText] = useState(""),
    [draftDone, setDraftDone] = useState(false);
  useEffect(()=>{if(record)setSelected(record);if(newReservation)setCreating(true);},[record,newReservation]);
  return (
    <>
      <div className="page-title-row">
        <h1>Bookings</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!db.aiEnabled || db.aiTripped}
            title={!db.aiEnabled || db.aiTripped ? "AI is in safe mode" : "Draft from text"}
            onClick={() => {
              w.setErrors({});
              setDraftDone(false);
              setDraft(true);
            }}
          >
            <Sparkles />
            Draft from text
          </Button>
          {can(user, "reservation.create") && (
            <Button
              onClick={() => {
                setInitial(undefined);
                setCreating(true);
              }}
            >
              <Plus />
              New reservation
            </Button>
          )}
        </div>
      </div>
      <SafeModeBanner />
      <Tabs key={view} defaultValue={view === 'reservations' ? 'reservations' : 'availability'}>
        <TabsList>
          <TabsTrigger value="availability">Availability</TabsTrigger>
          <TabsTrigger value="reservations">Reservations</TabsTrigger>
        </TabsList>
        <TabsContent value="availability" className="mt-6">
          <Availability
            onBook={(form) => {
              setInitial(form);
              setCreating(true);
            }}
          />
        </TabsContent>
        <TabsContent value="reservations" className="mt-6">
          <ReservationsList onOpen={setSelected} />
        </TabsContent>
      </Tabs>
      {creating && (
        <ReservationForm
          {...(initial ? { initial } : {})}
          onClose={() => setCreating(false)}
          onSaved={setSelected}
        />
      )}{" "}
      {selected && <ReservationDetail reservationId={selected} onClose={() => setSelected(null)} />}
      <Dialog open={draft} onOpenChange={setDraft}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>Draft from text</DialogTitle>
            <DialogDescription>Booking email or call notes</DialogDescription>
          </DialogHeader>
          {draftDone ? (
            <>
              <p>Your draft is ready for review in Decisions.</p>
              <Button asChild>
                <Link to="/decisions" onClick={() => setDraft(false)}>
                  Review draft
                  <ChevronRight />
                </Link>
              </Button>
            </>
          ) : (
            <>
              <Textarea
                aria-label="Email or call notes"
                rows={8}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Hi, could you reserve a Deluxe Twin from 2026-11-27 to 2026-11-29 for James Wilson?"
              />
              <FormError errors={w.errors} />
              <Button
                disabled={w.pending}
                onClick={async () => {
                  const result = await w.save<{ quarantined?: boolean }>(
                    "/ai/draft",
                    "POST",
                    { text },
                    "Text reviewed",
                  );
                  if (result?.quarantined) {
                    setDraft(false);
                  } else if (result) setDraftDone(true);
                }}
              >
                Create draft
                <Sparkles />
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
export function DayReservationsPage({
  day,
  date,
  type,
}: {
  day: "arrivals" | "departures";
  date?: string;
  type?: string;
}) {
  const id = useWorkspace((s) => s.propertyId),
    { data: s } = useSuspenseQuery(settingsOptions(id));
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <h1>{day === "arrivals" ? "Arrivals" : "Departures"}</h1>
      <div className="page-toolbar">
        <span className="text-sm text-muted-foreground">
          Expected {day} · {s.property.name}
        </span>
        <span className="status-chip">{date ?? s.property.businessDate}</span>
      </div>
      <ReservationsList
        key={`${date ?? s.property.businessDate}-${type ?? "all"}`}
        day={day}
        {...(date ? { date } : {})}
        {...(type ? { typeSeed: type } : {})}
        onOpen={setSelected}
      />
      {selected && <ReservationDetail reservationId={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
