import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Pencil, BedDouble } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { settingsOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
import type { RoomTypeConfig, RoomTypeInput } from "@/lib/pms/settings-model";
import {
  SettingsFrame,
  TextField,
  SelectField,
  Field,
  FormError,
  SaveBar,
  useSettingsWrite,
} from "./shared";
export function RoomTypesPage() {
  const id = useWorkspace((s) => s.propertyId);
  const { data } = useSuspenseQuery(settingsOptions(id));
  const [selected, setSelected] = useState<RoomTypeConfig | null | undefined>();
  return (
    <SettingsFrame>
      <div className="editor-heading">
        <div>
          <span className="editor-eyebrow">ROOM INVENTORY</span>
          <h2>Room types</h2>
          <p>
            {data.roomTypes.length} types at {data.property.name}
          </p>
        </div>
        <Button onClick={() => setSelected(null)}>
          <Plus size={16} />
          Add room type
        </Button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Room type</th>
              <th>Occupancy</th>
              <th>Bed setup</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.roomTypes.map((type) => (
              <tr key={type.id}>
                <td>
                  <span className="status-chip">{type.code}</span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <BedDouble size={17} className="text-muted-foreground" />
                    <strong>{type.name}</strong>
                  </div>
                  <p className="table-description">{type.description}</p>
                </td>
                <td>{type.maxOccupancy} guests</td>
                <td>{type.bedSetup}</td>
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={`Edit ${type.name}`}
                    aria-label={`Edit ${type.name}`}
                    onClick={() => setSelected(type)}
                  >
                    <Pencil size={15} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog
        open={selected !== undefined}
        onOpenChange={(v) => {
          if (!v) setSelected(undefined);
        }}
      >
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>{selected ? "Edit room type" : "Add room type"}</DialogTitle>
            <DialogDescription>Room configuration at {data.property.name}</DialogDescription>
          </DialogHeader>
          {selected !== undefined && (
            <RoomTypeForm
              key={selected?.id ?? "new"}
              type={selected}
              onClose={() => setSelected(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
    </SettingsFrame>
  );
}
function RoomTypeForm({ type, onClose }: { type: RoomTypeConfig | null; onClose: () => void }) {
  const [form, setForm] = useState<RoomTypeInput>(
    type ?? {
      code: "",
      name: "",
      description: "",
      maxOccupancy: 2,
      bedSetup: "1 king bed",
      amenities: ["Wi-Fi"],
    },
  );
  const write = useSettingsWrite();
  const change = (key: keyof RoomTypeInput, value: string | number | string[]) =>
    setForm((f) => ({ ...f, [key]: value }));
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await write.save(
            `/room-types${type ? `/${type.id}` : ""}`,
            type ? "PUT" : "POST",
            form,
            type ? "Room type updated" : "Room type created",
          )
        )
          onClose();
      }}
    >
      <div className="editor-grid">
        <TextField
          name="code"
          label="Code"
          value={form.code}
          onChange={(v) => change("code", v)}
          errors={write.errors}
        />
        <TextField
          name="name"
          label="Name"
          value={form.name}
          onChange={(v) => change("name", v)}
          errors={write.errors}
        />
        <TextField
          name="maxOccupancy"
          label="Maximum occupancy"
          type="number"
          min={1}
          value={form.maxOccupancy}
          onChange={(v) => change("maxOccupancy", v === "" ? 0 : Number(v))}
          errors={write.errors}
        />
        <SelectField
          name="bedSetup"
          label="Bed setup"
          value={form.bedSetup}
          onChange={(v) => change("bedSetup", v)}
          errors={write.errors}
          options={[
            "1 king bed",
            "1 queen bed",
            "2 twin beds",
            "1 king bed + sofa bed",
            "2 queen beds",
          ].map((v) => ({ value: v, label: v }))}
        />
      </div>
      <Field name="description" label="Description" errors={write.errors}>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => change("description", e.target.value)}
          aria-invalid={Boolean(write.errors["description"])}
        />
      </Field>
      <fieldset className="amenities">
        <legend>Amenities</legend>
        {[
          "Wi-Fi",
          "Air conditioning",
          "Coffee machine",
          "Bathrobe",
          "Bathtub",
          "Balcony",
          "Accessible",
        ].map((amenity) => (
          <label key={amenity} className="flex gap-2 items-center text-sm">
            <Checkbox
              checked={form.amenities.includes(amenity)}
              onCheckedChange={(checked) =>
                change(
                  "amenities",
                  checked
                    ? [...form.amenities, amenity]
                    : form.amenities.filter((a) => a !== amenity),
                )
              }
            />
            {amenity}
          </label>
        ))}
      </fieldset>
      <FormError errors={write.errors} />
      <SaveBar
        pending={write.pending}
        label={type ? "Save room type" : "Create room type"}
        onCancel={onClose}
      />
    </form>
  );
}
