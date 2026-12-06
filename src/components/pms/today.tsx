import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { propertyListOptions } from "@/lib/pms/settings-api";
import {
  Sparkles,
  ArrowUpRight,
  LogIn,
  LogOut,
  BedDouble,
  CircleCheck,
  CheckCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/lib/pms/store";
import { arrivals, properties } from "@/mocks/fixtures";
import { businessDate } from "@/lib/pms/formatters";
import { toast } from "sonner";
const attention = [
  {
    id: 1,
    name: "Amira Rahman",
    text: "(VIP) arrives at 15:00 — Halden Suite 1702 is still dirty.",
    action: "Give her suite 1705",
    secondary: "Rush 1702",
    title: "Assign suite 1705 to Amira Rahman",
    detail:
      "Halden Suite 1705 is clean and ready. Her 3-night reservation will keep its existing rate.",
    done: "Amira Rahman assigned to suite 1705",
  },
  {
    id: 2,
    name: "Price rise for Fri 4 Dec",
    text: "expires at 16:00 — about +$3,120.00 for the night.",
    action: "Raise to $329.00",
    secondary: "Review",
    title: "Review Friday’s rate recommendation",
    detail:
      "Classic King · Fri 4 Dec · proposed rate $329.00. Estimated additional room revenue: $3,120.00.",
    done: "Friday rate recommendation approved in preview",
  },
  {
    id: 3,
    name: "Grace Kim",
    text: "(Platinum) asked for a manager 12 minutes ago — her airport car wasn’t booked.",
    action: "Reply with a car",
    secondary: "I’ll handle it",
    title: "Arrange Grace Kim’s airport transfer",
    detail:
      "Room 1710 · Platinum guest. A car can be arranged for her airport departure. Confirm the pickup time with Grace before dispatch.",
    done: "Airport transfer response prepared for Grace Kim",
  },
];
export function AttentionPanel() {
  const resolved = useWorkspace((s) => s.resolved);
  const resolve = useWorkspace((s) => s.resolve);
  const visible = attention.filter((r) => !resolved.includes(r.id));
  const [selected, setSelected] = useState<(typeof attention)[number] | null>(null);
  return (
    <section className="attention-panel" aria-label="Needs your attention">
      <div className="attention-heading">
        <Sparkles size={22} className="text-copilot shrink-0" />
        <p>
          <strong>
            {visible.length
              ? `${visible.length} things need you before 16:00.`
              : "Everything is on track."}
          </strong>{" "}
          {visible.length
            ? "Everything else is on track: 117 actions handled since 06:30."
            : "Your priority decisions are complete. 117 actions handled since 06:30."}
        </p>
        <Link to="/decisions">All decisions ({9 - resolved.length})</Link>
      </div>
      {visible.map((row) => (
        <div className="attention-row" key={row.id}>
          <span className="attention-number">{row.id}</span>
          <p className="attention-copy">
            <strong>{row.name}</strong> {row.text}
          </p>
          <div className="attention-actions">
            <Button onClick={() => setSelected(row)}>{row.action}</Button>
            <Button
              variant="outline"
              onClick={() => {
                if (row.id === 2) setSelected(row);
                else {
                  resolve(row.id);
                  toast.success(
                    row.id === 1
                      ? "Priority cleaning requested for room 1702"
                      : "Grace’s request assigned to you",
                  );
                }
              }}
            >
              {row.secondary}
            </Button>
          </div>
        </div>
      ))}
      {visible.length === 0 && (
        <div className="flex items-center gap-3 py-6 text-success">
          <CheckCheck size={20} /> All priority items handled
        </div>
      )}
      <Dialog
        open={selected !== null}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>{selected?.detail}</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Preview only — no live reservation or rate will be changed.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSelected(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!selected) return;
                resolve(selected.id);
                toast.success(selected.done);
                setSelected(null);
              }}
            >
              Confirm
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
export function ShiftPanel() {
  const propertyId = useWorkspace((s) => s.propertyId);
  const { data: propertyRecords } = useQuery({ ...propertyListOptions(), enabled: false });
  const property =
    (propertyRecords ?? properties).find((p) => p.id === propertyId) ?? properties[0];
  const [event, setEvent] = useState<string | null>(null);
  return (
    <section className="shift-panel">
      <div className="section-heading">
        <h2>Your shift</h2>
        <span>
          {businessDate(property?.businessDate ?? "2026-11-26")} · tap a marker to open it
        </span>
      </div>
      <div className="timeline">
        <div className="timeline-labels">
          <span>06:00</span>
          <span>09:00</span>
          <span>12:00</span>
          <span className="now">Now {property?.time}</span>
          <span>18:00</span>
          <span>21:00</span>
          <span>00:00</span>
        </div>
        {["Arrivals", "Departures"].map((label, i) => (
          <div key={label} className={`timeline-track ${i ? "departure-track" : ""}`}>
            <label>{label}</label>
            <div className="timeline-bars" aria-label={`${label} throughout the day`}>
              {Array.from({ length: 18 }, (_, j) => (
                <i key={j} />
              ))}
            </div>
          </div>
        ))}
        <div className="now-line" />
        <div className="timeline-markers">
          <Button
            variant="ghost"
            className="status-chip warning"
            onClick={() =>
              setEvent("VIP suite · Amira Rahman arrives at 15:00. Suite 1702 needs cleaning.")
            }
          >
            <span className="status-dot" />
            VIP suite
          </Button>
          <Button
            variant="ghost"
            className="status-chip ai"
            onClick={() => setEvent("Email · Grace Kim requested an airport transfer at 14:17.")}
          >
            <span className="status-dot" />
            Email
          </Button>
        </div>
      </div>
      <Dialog
        open={event !== null}
        onOpenChange={(v) => {
          if (!v) setEvent(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Shift activity</DialogTitle>
            <DialogDescription>{event}</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </section>
  );
}
export function GuestTable({ departure = false }: { departure?: boolean }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Guest</th>
            <th>Room</th>
            <th>{departure ? "Departure" : "Arrival"}</th>
            <th>Nights</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {arrivals.map((g) => (
            <tr key={g.name}>
              <td>
                <div className="guest-cell">
                  <span className="avatar">{g.initials}</span>
                  <span>
                    {g.name}{" "}
                    {g.tier && <span className="text-primary text-[10px] ml-1">{g.tier}</span>}
                  </span>
                </div>
              </td>
              <td>{g.room}</td>
              <td>{departure ? "11:00" : g.time}</td>
              <td>{g.nights}</td>
              <td>
                <span className={`status-chip ${g.status === "Ready" ? "success" : "warning"}`}>
                  {g.status === "Ready" && <CircleCheck size={11} />} {g.status}
                </span>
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
  const role = useWorkspace((s) => s.role);
  const name =
    role === "Front Desk"
      ? "Jordan"
      : role === "Reservations"
        ? "Alex"
        : role === "Manager"
          ? "Sam"
          : "Riley";
  return (
    <>
      <h1>{t("greeting", { name })}</h1>
      <AttentionPanel />
      <ShiftPanel />
      <section className="overview">
        <div className="overview-header">
          <h2>The day at a glance</h2>
          <span className="status-chip success">
            <span className="status-dot" />
            On track
          </span>
        </div>
        <div className="stats-grid">
          {[
            { label: "Arrivals", value: "10", note: "4 still to arrive", icon: LogIn },
            { label: "Departures", value: "18", note: "2 still to check out", icon: LogOut },
            { label: "Occupancy", value: "85%", note: "34 of 40 rooms", icon: BedDouble },
            { label: "Rooms ready", value: "12", note: "3 being cleaned", icon: CircleCheck },
          ].map((s) => (
            <div className="stat" key={s.label}>
              <div className="stat-label">
                <s.icon size={14} />
                {s.label}
              </div>
              <strong>{s.value}</strong>
              <small>{s.note}</small>
            </div>
          ))}
        </div>
        <div className="overview-header">
          <h2>Next arrivals</h2>
          <Link to="/arrivals">
            All arrivals <ArrowUpRight size={14} />
          </Link>
        </div>
        <GuestTable />
      </section>
    </>
  );
}
