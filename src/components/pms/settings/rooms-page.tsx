import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
import type { RoomConfig, RoomInput, RoomTypeConfig } from "@/lib/pms/settings-model";
import {
  SettingsFrame,
  TextField,
  SelectField,
  FormError,
  SaveBar,
  useSettingsWrite,
} from "./shared";
export function RoomsPage() {
  const id = useWorkspace((s) => s.propertyId);
  const { data } = useSuspenseQuery(settingsOptions(id));
  const [selected, setSelected] = useState<RoomConfig | null | undefined>();
  const [remove, setRemove] = useState<RoomConfig | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [floor, setFloor] = useState("all");
  const [status, setStatus] = useState("all");
  const write = useSettingsWrite();
  const filtered = data.rooms.filter(
    (r) =>
      r.number.toLowerCase().includes(search.toLowerCase()) &&
      (type === "all" || r.roomTypeId === type) &&
      (floor === "all" || String(r.floor) === floor) &&
      (status === "all" || r.status === status),
  );
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">ROOM INVENTORY</span>
          <h2>Rooms</h2>
          <p>
            {data.rooms.length} rooms · {data.property.name}
          </p>
        </div>
        <Button onClick={() => setSelected(null)} disabled={!data.roomTypes.length}>
          <Plus size={16} />
          Add room
        </Button>
      </div>
      <div className="room-filters">
        <div className="editor-field">
          <label htmlFor="room-search">Room number</label>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-3 text-muted-foreground" />
            <Input
              id="room-search"
              placeholder="Search rooms…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <SelectField
          name="filter-type"
          label="Room type"
          value={type}
          onChange={setType}
          errors={{}}
          options={[
            { value: "all", label: "All types" },
            ...data.roomTypes.map((t) => ({ value: t.id, label: t.name })),
          ]}
        />
        <SelectField
          name="filter-floor"
          label="Floor"
          value={floor}
          onChange={setFloor}
          errors={{}}
          options={[
            { value: "all", label: "All floors" },
            ...[...new Set(data.rooms.map((r) => r.floor))]
              .sort((a, b) => a - b)
              .map((f) => ({ value: String(f), label: `Floor ${f}` })),
          ]}
        />
        <SelectField
          name="filter-status"
          label="Status"
          value={status}
          onChange={setStatus}
          errors={{}}
          options={[
            { value: "all", label: "All statuses" },
            ...["Ready", "Dirty", "Occupied", "Out of service"].map((v) => ({
              value: v,
              label: v,
            })),
          ]}
        />
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        {filtered.length} of {data.rooms.length} rooms
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Room</th>
              <th>Room type</th>
              <th>Floor</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((room) => (
              <tr key={room.id}>
                <td>
                  <strong>{room.number}</strong>
                </td>
                <td>{data.roomTypes.find((t) => t.id === room.roomTypeId)?.name}</td>
                <td>{room.floor}</td>
                <td>
                  <span
                    className={`status-chip ${room.status === "Ready" ? "success" : room.status === "Dirty" ? "warning" : ""}`}
                  >
                    {room.status}
                  </span>
                </td>
                <td>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Edit room ${room.number}`}
                      aria-label={`Edit room ${room.number}`}
                      onClick={() => setSelected(room)}
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={`Remove room ${room.number}`}
                      aria-label={`Remove room ${room.number}`}
                      onClick={() => {
                        write.setErrors({});
                        setRemove(room);
                      }}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <div className="empty-state">
          <h2>No matching rooms</h2>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setType("all");
              setFloor("all");
              setStatus("all");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}
      <Dialog
        open={selected !== undefined}
        onOpenChange={(v) => {
          if (!v) setSelected(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected ? `Edit room ${selected.number}` : "Add room"}</DialogTitle>
            <DialogDescription>One room at a time · {data.property.name}</DialogDescription>
          </DialogHeader>
          {selected !== undefined && (
            <RoomForm
              key={selected?.id ?? "new"}
              room={selected}
              types={data.roomTypes}
              onClose={() => setSelected(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={remove !== null}
        onOpenChange={(v) => {
          if (!write.pending && !v) setRemove(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove room {remove?.number}?</DialogTitle>
            <DialogDescription>
              This room will be removed from {data.property.name}'s inventory. Other rooms will not
              be changed.
            </DialogDescription>
          </DialogHeader>
          <FormError errors={write.errors} />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" disabled={write.pending} onClick={() => setRemove(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={write.pending}
              onClick={async () => {
                if (
                  remove &&
                  (await write.save(
                    `/rooms/${remove.id}`,
                    "DELETE",
                    {},
                    `Room ${remove.number} removed`,
                  ))
                )
                  setRemove(null);
              }}
            >
              {write.pending ? "Removing…" : "Remove room"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SettingsFrame>
  );
}
function RoomForm({
  room,
  types,
  onClose,
}: {
  room: RoomConfig | null;
  types: RoomTypeConfig[];
  onClose: () => void;
}) {
  const [form, setForm] = useState<RoomInput>(
    room ?? { number: "", roomTypeId: types[0]?.id ?? "", floor: 1, status: "Ready" },
  );
  const write = useSettingsWrite();
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await write.save(
            `/rooms${room ? `/${room.id}` : ""}`,
            room ? "PUT" : "POST",
            form,
            room ? "Room updated" : "Room created",
          )
        )
          onClose();
      }}
    >
      <div className="editor-grid">
        <TextField
          name="number"
          label="Room number"
          value={form.number}
          onChange={(number) => setForm((f) => ({ ...f, number }))}
          errors={write.errors}
        />
        <TextField
          name="floor"
          label="Floor"
          type="number"
          min={0}
          value={form.floor}
          onChange={(floor) => setForm((f) => ({ ...f, floor: Number(floor) }))}
          errors={write.errors}
        />
        <SelectField
          name="roomTypeId"
          label="Room type"
          value={form.roomTypeId}
          onChange={(roomTypeId) => setForm((f) => ({ ...f, roomTypeId }))}
          errors={write.errors}
          options={types.map((t) => ({ value: t.id, label: t.name }))}
        />
        <SelectField
          name="status"
          label="Status"
          value={form.status}
          onChange={(status) => {
            if (
              status === "Ready" ||
              status === "Dirty" ||
              status === "Occupied" ||
              status === "Out of service"
            )
              setForm((f) => ({ ...f, status }));
          }}
          errors={write.errors}
          options={["Ready", "Dirty", "Occupied", "Out of service"].map((value) => ({
            value,
            label: value,
          }))}
        />
      </div>
      <FormError errors={write.errors} />
      <SaveBar
        pending={write.pending}
        label={room ? "Save room" : "Create room"}
        onCancel={onClose}
      />
    </form>
  );
}
