import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Sparkles, ArrowUpRight, LogIn, LogOut, BedDouble, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/lib/pms/store";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import { meOptions } from "@/lib/pms/queries";
import { can } from "@/lib/pms/permissions";
import { settingsOptions } from "@/lib/pms/settings-api";
import { businessDate } from "@/lib/pms/formatters";
import { arrivals } from "@/mocks/fixtures";
import { activeReservation, type Decision } from "@/lib/pms/workflow-model";
import { ReservationDetail } from "./operations/reservation-detail";
import { ReservationForm } from "./operations/reservation-form";
import { SafeModeBanner, Status } from "./operations/shared";
import { FormError } from "./settings/shared";
export function AttentionPanel() {
  const db = useOperations(),
    w = useOperationWrite(),
    role = useWorkspace((s) => s.role),
    { data: user } = useQuery(meOptions(role));
  const pending = db.decisions.filter((d) => d.status === "Pending"),
    allowed = can(user, "decision.approve");
  const [selected, setSelected] = useState<Decision | null>(null),
    [edit, setEdit] = useState<Decision | null>(null),
    [reservation, setReservation] = useState<string | null>(null);
  return (
    <section className="attention-panel" aria-label="Needs your attention">
      <div className="attention-heading">
        <Sparkles size={22} className="text-copilot shrink-0" />
        <p>
          <strong>
            {pending.length
              ? `${pending.length} things need you before 16:00.`
              : "Everything is on track."}
          </strong>{" "}
          Everything else is on track:{" "}
          {db.activities.filter((a) => a.actor !== "Mock Copilot").length} actions handled since
          06:30.
        </p>
        <Link to="/decisions">All decisions ({pending.length})</Link>
      </div>
      {pending.slice(0, 3).map((d, i) => (
        <div className="attention-row" key={d.id}>
          <span className="attention-number">{i + 1}</span>
          <p className="attention-copy">
            <strong>{d.title}</strong>
            <span className="block text-sm text-muted-foreground mt-1">{d.reasons[0]}</span>
          </p>
          <div className="attention-actions">
            {d.type !== "Guest merge" && (
              <Button
                disabled={!allowed || !db.aiEnabled || db.aiTripped}
                title={
                  !allowed
                    ? "Manager or Admin approval required"
                    : !db.aiEnabled || db.aiTripped
                      ? "AI is in safe mode"
                      : "Review draft"
                }
                onClick={() => {
                  w.setErrors({});
                  d.booking ? setEdit(d) : setSelected(d);
                }}
              >
                {d.type === "Booking draft"
                  ? "Approve booking"
                  : d.type === "Hold release"
                    ? "Review release"
                    : "Review alert"}
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/decisions">Review</Link>
            </Button>
          </div>
        </div>
      ))}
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
            <DialogTitle>Approve {selected?.type.toLowerCase()}?</DialogTitle>
            <DialogDescription>{selected?.title}</DialogDescription>
          </DialogHeader>
          <p>
            {selected?.type === "Hold release"
              ? "The held rooms will return to sellable inventory."
              : "This acknowledges the alert without changing any reservation."}
          </p>
          <FormError errors={w.errors} />
          <Button
            disabled={w.pending}
            onClick={async () => {
              if (
                selected &&
                (await w.save(
                  `/decisions/${selected.id}/approve`,
                  "POST",
                  { confirmed: true },
                  "Decision approved",
                ))
              )
                setSelected(null);
            }}
          >
            Confirm approval
          </Button>
        </DialogContent>
      </Dialog>
      {reservation && (
        <ReservationDetail reservationId={reservation} onClose={() => setReservation(null)} />
      )}
    </section>
  );
}
export function ShiftPanel() {
  const id = useWorkspace((s) => s.propertyId),
    db = useOperations(),
    { data: s } = useSuspenseQuery(settingsOptions(id)),
    [selected, setSelected] = useState<string | null>(null);
  const day = s.property.businessDate;
  const a = db.reservations.filter((r) => r.status !== "Cancelled" && r.stay.arrival === day),
    d = db.reservations.filter((r) => r.status !== "Cancelled" && r.stay.departure === day);
  const hours = Array.from({ length: 18 }, (_, i) => i + 6),
    time = s.property.time.split(":").map(Number),
    now = (((time[0] ?? 14) + (time[1] ?? 29) / 60 - 6) / 18) * 810 + 110;
  const vip = a.find((r) => db.guests.find((g) => g.id === r.guestId)?.vip);
  return (
    <section className="shift-panel">
      <div className="section-heading">
        <h2>Your shift</h2>
        <span>{businessDate(day)}</span>
      </div>
      <div className="live-timeline">
        <svg viewBox="0 0 940 180" role="img" aria-label="Expected arrivals and departures by hour">
          <text x="0" y="65">
            Arrivals
          </text>
          <text x="0" y="125">
            Departures
          </text>
          {[6, 9, 12, 15, 18, 21, 24].map((h) => (
            <text x={110 + (h - 6) * 45} y="16" textAnchor="middle" key={h}>
              {String(h % 24).padStart(2, "0")}:00
            </text>
          ))}
          {[a, d].map((rows, i) => (
            <g key={i}>
              {hours.map((h, j) => {
                const count = rows.filter((r) => Number(r.expectedTime.slice(0, 2)) === h).length;
                return (
                  <rect
                    key={h}
                    x={110 + j * 45}
                    y={85 + i * 60 - Math.max(2, count * 16)}
                    width="34"
                    height={Math.max(2, count * 16)}
                    rx="2"
                    className={i ? "departure-bar" : "arrival-bar"}
                  />
                );
              })}
            </g>
          ))}
          <line x1={now} x2={now} y1="22" y2="150" className="timeline-now" />
          <text x={now + 4} y="165" className="timeline-now-label">
            Now {s.property.time}
          </text>
        </svg>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {vip && (
          <Button
            variant="ghost"
            className="status-chip warning"
            onClick={() => setSelected(vip.id)}
          >
            VIP arrival · {vip.expectedTime}
          </Button>
        )}
        <Button asChild variant="ghost" className="status-chip ai">
          <Link to="/decisions">
            Email draft ·{" "}
            {
              db.decisions.filter((d) => d.type === "Booking draft" && d.status === "Pending")
                .length
            }{" "}
            pending
          </Link>
        </Button>
      </div>
      {selected && <ReservationDetail reservationId={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
// Presentation fixtures are retained only for the design-system gallery.
export function GuestTable({ departure = false }: { departure?: boolean }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Guest</th>
            <th>Room</th>
            <th>{departure ? "Departure" : "Arrival"}</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {arrivals.map((g) => (
            <tr key={g.name}>
              <td>{g.name}</td>
              <td>{g.room}</td>
              <td>{departure ? "11:00" : g.time}</td>
              <td>
                <Status value={g.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function TodayPage() {
  const { t } = useTranslation();
  const role = useWorkspace((s) => s.role),
    id = useWorkspace((s) => s.propertyId),
    { data: user } = useQuery(meOptions(role)),
    { data: s } = useSuspenseQuery(settingsOptions(id)),
    db = useOperations(),
    [selected, setSelected] = useState<string | null>(null);
  const day = s.property.businessDate,
    arrivalsToday = db.reservations.filter(
      (r) => r.status !== "Cancelled" && r.stay.arrival === day,
    ),
    departures = db.reservations.filter(
      (r) => r.status !== "Cancelled" && r.stay.departure === day,
    ),
    reserved = db.reservations
      .filter((r) => activeReservation(r) && r.stay.arrival <= day && r.stay.departure > day)
      .reduce((n, r) => n + r.stay.quantity, 0);
  return (
    <>
      <h1>{t("greeting", {name:user?.name.split(" ")[0] ?? "Jordan"})}.</h1>
      <SafeModeBanner />
      <AttentionPanel />
      <ShiftPanel />
      <section className="overview">
        <div className="overview-header">
          <h2>The day at a glance</h2>
          <span className="status-chip success">Manual approval on</span>
        </div>
        <div className="stats-grid">
          {[
            { label: "Arrivals", value: arrivalsToday.length, note: "expected today", icon: LogIn },
            { label: "Departures", value: departures.length, note: "expected today", icon: LogOut },
            {
              label: "Reserved rooms",
              value: reserved,
              note: `of ${db.board.length} rooms`,
              icon: BedDouble,
            },
            {
              label: "Rooms ready",
              value: db.board.filter((r) => ["Clean", "Inspected"].includes(r.status)).length,
              note: "clean or inspected",
              icon: CircleCheck,
            },
          ].map((stat) => (
            <div className="stat" key={stat.label}>
              <div className="stat-label">
                <stat.icon size={14} />
                {stat.label}
              </div>
              <strong>{stat.value}</strong>
              <small>{stat.note}</small>
            </div>
          ))}
        </div>
        <div className="overview-header">
          <h2>Next arrivals</h2>
          <Link to="/arrivals">
            All arrivals
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Expected</th>
                <th>Room type</th>
                <th>Room status</th>
              </tr>
            </thead>
            <tbody>
              {arrivalsToday.map((r) => {
                const g = db.guests.find((g) => g.id === r.guestId);
                return (
                  <tr key={r.id}>
                    <td>
                      <Button
                        variant="link"
                        className="table-name"
                        onClick={() => setSelected(r.id)}
                      >
                        {g?.name}
                        {g?.vip && <span className="status-chip ai">VIP</span>}
                      </Button>
                    </td>
                    <td>{r.expectedTime}</td>
                    <td>{s.roomTypes.find((t) => t.id === r.stay.roomTypeId)?.name}</td>
                    <td>
                      <Status
                        value={
                          db.board.find((room) => r.roomIds.includes(room.id))?.status ??
                          "Unassigned"
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {selected && <ReservationDetail reservationId={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
