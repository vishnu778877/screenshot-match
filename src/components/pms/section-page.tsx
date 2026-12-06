import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Inbox, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useWorkspace } from "@/lib/pms/store";
import { meOptions } from "@/lib/pms/queries";
import { can } from "@/lib/pms/permissions";
import { rooms, roomTypes, properties, users } from "@/mocks/fixtures";
import { GuestTable, AttentionPanel } from "./today";
import { settingItems } from "./navigation";
import { money } from "@/lib/pms/formatters";
export function SectionPage({ title, kind }: { title: string; kind: string }) {
  const propertyId = useWorkspace((s) => s.propertyId);
  const role = useWorkspace((s) => s.role);
  const { data: user } = useQuery({ ...meOptions(role), enabled: false });
  const [search, setSearch] = useState("");
  if (kind === "decisions")
    return (
      <>
        <h1>{title}</h1>
        <p className="content-subtitle">The decisions that need a human touch.</p>
        <AttentionPanel />
        <div className="empty-state">
          <Inbox size={28} />
          <h2>Everything else is on track</h2>
          <p>Copilot is handling the routine work.</p>
        </div>
      </>
    );
  if (kind === "arrivals" || kind === "departures" || kind === "guests")
    return (
      <>
        <h1>{title}</h1>
        <div className="page-toolbar">
          <p className="text-muted-foreground text-sm">
            {kind === "arrivals"
              ? "10 expected today · 4 still to arrive"
              : kind === "departures"
                ? "18 departing today · 2 remaining"
                : "Your guests, all in one place"}
          </p>
          <span className="status-chip">Thu 26 Nov</span>
        </div>
        <GuestTable departure={kind === "departures"} />
      </>
    );
  if (kind === "rooms")
    return (
      <>
        <h1>{title}</h1>
        <div className="page-toolbar">
          <p className="text-sm text-muted-foreground">
            Room status · {properties.find((p) => p.id === propertyId)?.name}
          </p>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
            <Input
              className="pl-9 w-48"
              placeholder="Search rooms"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="room-grid">
          {rooms
            .filter(
              (r) =>
                r.propertyId === propertyId &&
                `${r.number} ${r.type} ${r.status}`.toLowerCase().includes(search.toLowerCase()),
            )
            .map((r) => (
              <article className="room-tile" key={r.id}>
                <strong>{r.number}</strong>
                <p>{r.type}</p>
                <span
                  className={`status-chip ${r.status === "Ready" ? "success" : r.status === "Dirty" ? "warning" : ""}`}
                >
                  {r.status}
                </span>
              </article>
            ))}
        </div>
        {search &&
          !rooms.some(
            (r) =>
              r.propertyId === propertyId &&
              `${r.number} ${r.type} ${r.status}`.toLowerCase().includes(search.toLowerCase()),
          ) && (
            <div className="empty-state">
              <h2>No matching rooms</h2>
              <Button variant="outline" onClick={() => setSearch("")}>
                Clear search
              </Button>
            </div>
          )}
      </>
    );
  if (kind === "bookings")
    return (
      <>
        <h1>{title}</h1>
        <Tabs defaultValue="reservations">
          <TabsList>
            <TabsTrigger value="reservations">Reservations</TabsTrigger>
            <TabsTrigger value="availability">Availability</TabsTrigger>
          </TabsList>
          <TabsContent value="reservations">
            <div className="page-toolbar mt-6">
              <p className="text-sm text-muted-foreground">
                Upcoming stays at {properties.find((p) => p.id === propertyId)?.name}
              </p>
              {can(user, "reservation.create") && (
                <Button disabled>
                  <Plus size={16} />
                  New reservation
                </Button>
              )}
            </div>
            <GuestTable />
          </TabsContent>
          <TabsContent value="availability">
            <div className="mt-6 table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Room type</th>
                    <th>Available tonight</th>
                    <th>Rate</th>
                  </tr>
                </thead>
                <tbody>
                  {roomTypes.map((r, i) => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{[8, 3, 1][i]}</td>
                      <td>{money(r.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>
        </Tabs>
      </>
    );
  if (kind === "pricing")
    return (
      <>
        <h1>{title}</h1>
        <Tabs defaultValue="rates">
          <TabsList>
            <TabsTrigger value="rates">Rate plans</TabsTrigger>
            <TabsTrigger value="taxes">Taxes</TabsTrigger>
          </TabsList>
          <TabsContent value="rates">
            <table className="data-table mt-6">
              <thead>
                <tr>
                  <th>Rate plan</th>
                  <th>Room type</th>
                  <th>Nightly rate</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {roomTypes.map((r) => (
                  <tr key={r.id}>
                    <td>Best available rate</td>
                    <td>{r.name}</td>
                    <td>{money(r.price)}</td>
                    <td>
                      <span className="status-chip success">Active</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TabsContent>
          <TabsContent value="taxes">
            <div className="empty-state">
              <Inbox size={28} />
              <h2>No taxes configured</h2>
              <p>Tax setup will be available in the next phase.</p>
            </div>
          </TabsContent>
        </Tabs>
      </>
    );
  if (kind.startsWith("settings")) {
    const denied =
      ["settings/users", "settings/security", "settings/tenant", "settings/audit-log"].includes(
        kind,
      ) && !can(user, "settings.manage");
    return (
      <>
        <h1>Settings</h1>
        <nav className="settings-nav" aria-label="Settings navigation">
          {settingItems.map(([name, to]) => (
            <Link to={to} key={to}>
              {name}
            </Link>
          ))}
        </nav>
        {denied ? (
          <div className="empty-state">
            <ShieldCheck size={30} />
            <h2>No permission</h2>
            <p>
              Your {role} role does not have access to {title.toLowerCase()}.
            </p>
            <Button asChild variant="outline">
              <Link to="/today">Back to Today</Link>
            </Button>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-semibold mb-5">{title}</h2>
            {kind === "settings/property" ? (
              <div className="space-y-5 text-sm">
                <div className="preference-row">
                  <strong>Property name</strong>
                  <span>{properties.find((p) => p.id === propertyId)?.name}</span>
                </div>
                <div className="preference-row">
                  <strong>Company</strong>
                  <span>Halden Hospitality</span>
                </div>
                <div className="preference-row">
                  <strong>Business date</strong>
                  <span>26 November 2026</span>
                </div>
              </div>
            ) : kind === "settings/room-types" ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Room type</th>
                    <th>Base rate</th>
                  </tr>
                </thead>
                <tbody>
                  {roomTypes.map((r) => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{money(r.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : kind === "settings/users" ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Role</th>
                    <th>Properties</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td>{u.role}</td>
                      <td>{u.propertyIds.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                <Inbox size={28} />
                <h2>{title}</h2>
                <p>This area is ready for the next phase.</p>
                <span className="status-chip">Foundation preview</span>
              </div>
            )}
          </>
        )}
      </>
    );
  }
  return (
    <>
      <h1>{title}</h1>
      <div className="empty-state">
        <Inbox size={30} />
        <h2>
          {title === "No permission" ? "This page needs a different role" : "Nothing here yet"}
        </h2>
        <p>
          {title === "No permission"
            ? "Ask your hotel administrator for access."
            : "This area is ready for the next phase."}
        </p>
        <Button variant="outline" asChild>
          <Link to="/today">Back to Today</Link>
        </Button>
      </div>
    </>
  );
}
