import { useState, useEffect } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { BedDouble, Radio, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { SelectField, TextField, FormError } from "../settings/shared";
import { useWorkspace } from "@/lib/pms/store";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useOperations, useOperationWrite } from "@/lib/pms/workflow-api";
import { transitions, type RoomStatus } from "@/lib/pms/workflow-model";
import { Status } from "./shared";
import { ListActions } from './list-actions';
export function RoomsBoard({record}:{record?:string}) {
  const id = useWorkspace((s) => s.propertyId),
    db = useOperations(),
    { data: settings } = useSuspenseQuery(settingsOptions(id)),
    w = useOperationWrite();
  const [group, setGroup] = useState("floor"),
    [search, setSearch] = useState(""),
    [type, setType] = useState("all"),
    [status, setStatus] = useState("all"),
    [reserved, setReserved] = useState("all"),
    [selected, setSelected] = useState<string | null>(null),
    [newStatus, setNewStatus] = useState<RoomStatus>("Dirty"),
    [reason, setReason] = useState("");
  const visible = db.board.filter(
    (r) =>
      r.number.includes(search) &&
      (type === "all" || r.roomTypeId === type) &&
      (status === "all" || r.status === status) &&
      (reserved === "all" || r.reserved === (reserved === "reserved")),
  );
  const groups = [
    ...new Set(visible.map((r) => (group === "floor" ? String(r.floor) : r.roomTypeId))),
  ].sort();
  const room = db.board.find((r) => r.id === selected);
  useEffect(()=>{if(record){const r=db.board.find(r=>r.id===record);if(r){setSelected(record);setNewStatus(transitions[r.status][0]??'Dirty');}}},[record]);
  return (
    <>
      <div className="page-title-row">
        <h1>Rooms</h1>
        <div className="flex flex-wrap gap-2"><ListActions kind="rooms" filters={{search,type:type==='all'?'':type,status:status==='all'?'':status,reserved:reserved==='all'?'':reserved}}/><span className="status-chip success">
          <Radio size={12} />
          Live status
        </span></div>
      </div>
      <div className="room-summary">
        {settings.roomTypes.map((type) => {
          const rooms = db.board.filter((r) => r.roomTypeId === type.id);
          return (
            <div key={type.id}>
              <BedDouble size={17} />
              <span>
                <strong>{type.name}</strong>
                <small>
                  {rooms.filter((r) => r.reserved).length} reserved ·{" "}
                  {rooms.filter((r) => !r.reserved).length} unreserved
                </small>
              </span>
            </div>
          );
        })}
      </div>
      <div className="operation-filters">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
          <Input
            aria-label="Search rooms"
            placeholder="Room number"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <SelectField
          name="board-type"
          label="Room type"
          value={type}
          onChange={setType}
          options={[
            { value: "all", label: "All types" },
            ...settings.roomTypes.map((t) => ({ value: t.id, label: t.name })),
          ]}
          errors={{}}
        />
        <SelectField
          name="board-status"
          label="Status"
          value={status}
          onChange={setStatus}
          options={["all", ...Object.keys(transitions)].map((v) => ({
            value: v,
            label: v === "all" ? "All statuses" : v,
          }))}
          errors={{}}
        />
        <SelectField
          name="board-reserved"
          label="Reservation"
          value={reserved}
          onChange={setReserved}
          options={[
            { value: "all", label: "All rooms" },
            { value: "reserved", label: "Reserved today" },
            { value: "unreserved", label: "Unreserved today" },
          ]}
          errors={{}}
        />
      </div>
      <div className="page-toolbar">
        <Tabs value={group} onValueChange={setGroup}>
          <TabsList>
            <TabsTrigger value="floor">By floor</TabsTrigger>
            <TabsTrigger value="type">By room type</TabsTrigger>
          </TabsList>
        </Tabs>
        <span className="text-xs text-muted-foreground">
          {settings.property.businessDate} · {visible.length} rooms
        </span>
      </div>
      {groups.map((key) => (
        <section className="board-group" key={key}>
          <h2>
            {group === "floor"
              ? `Floor ${key}`
              : settings.roomTypes.find((t) => t.id === key)?.name}
          </h2>
          <div className="room-grid">
            {visible
              .filter((r) => (group === "floor" ? String(r.floor) : r.roomTypeId) === key)
              .map((r) => (
                <Button
                  variant="ghost"
                  className={`room-tile board-tile ${r.status === "Out of order" ? "ooo" : r.status === "Dirty" ? "dirty" : "ready"}`}
                  key={r.id}
                  onClick={() => {
                    w.setErrors({});
                    setSelected(r.id);
                    setReason("");
                    setNewStatus(transitions[r.status][0] ?? "Dirty");
                  }}
                >
                  <div className="flex justify-between w-full items-center">
                    <strong>{r.number}</strong>
                    <BedDouble size={16} />
                  </div>
                  <p>{settings.roomTypes.find((t) => t.id === r.roomTypeId)?.name}</p>
                  <Status value={r.status} />
                  <small>{r.reserved ? "Reserved today" : "Unreserved today"}</small>
                </Button>
              ))}
          </div>
        </section>
      ))}
      {visible.length === 0 && (
        <div className="empty-state">
          <BedDouble />
          <h2>No rooms match these filters</h2>
          <Button
            variant="outline"
            onClick={() => {
              setType("all");
              setStatus("all");
              setReserved("all");
              setSearch("");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <div className="availability-legend">
        {Object.keys(transitions).map((status) => (
          <Status key={status} value={status} />
        ))}
      </div>
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <SheetContent className="operation-sheet">
          <SheetHeader>
            <SheetTitle>Room {room?.number}</SheetTitle>
            <SheetDescription>
              {settings.roomTypes.find((t) => t.id === room?.roomTypeId)?.name} · Floor{" "}
              {room?.floor}
            </SheetDescription>
          </SheetHeader>
          {room && (
            <div className="mt-6 space-y-5">
              <Status value={room.status} />
              <p className="text-sm">
                {room.reserved ? "Reserved for today" : "Unreserved for today"}
              </p>
              {room.reason && <p className="policy-note">{room.reason}</p>}
              <SelectField
                name="status"
                label="Change status"
                value={newStatus}
                onChange={(v) => setNewStatus(v as RoomStatus)}
                options={transitions[room.status].map((value) => ({ value, label: value }))}
                errors={w.errors}
              />
              <TextField
                name="reason"
                label={newStatus === "Out of order" ? "Reason (required)" : "Reason / note"}
                value={reason}
                onChange={setReason}
                errors={w.errors}
              />
              <FormError errors={w.errors} />
              <Button
                disabled={w.pending}
                onClick={async () => {
                  if (
                    await w.save(
                      `/rooms/${room.id}/status`,
                      "PUT",
                      { status: newStatus, reason },
                      "Room status updated",
                    )
                  )
                    setSelected(null);
                }}
              >
                Save status
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
