import { useState } from "react";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { Sun, Hand, Accessibility, Globe, LayoutGrid } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/lib/pms/store";
import { meOptions } from "@/lib/pms/queries";
import { preferenceOptions, useAdminWrite } from "@/lib/pms/admin-api";
import { propertyListOptions } from "@/lib/pms/settings-api";
import type { Preferences } from "@/lib/pms/admin-model";
import { SelectField, FormError } from "./settings/shared";
export function PreferencesPage() {
  const s = useWorkspace(),
    { data: user } = useQuery(meOptions(s.role)),
    { data: stored } = useSuspenseQuery(preferenceOptions(s.role)),
    { data: properties } = useSuspenseQuery(propertyListOptions()),
    qc = useQueryClient(),
    w = useAdminWrite();
  const [form, setForm] = useState<Preferences>(stored),
    [saved, setSaved] = useState(false);
  const change = (patch: Partial<Preferences>) => {
    setSaved(false);
    setForm((f) => ({ ...f, ...patch }));
  };
  return (
    <>
      <h1>My preferences</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await w.save<Preferences>(
            "/api/v1/me/preferences",
            "PUT",
            form,
            "Preferences saved",
          );
          if (result) {
            s.applyPreferences(result);
            qc.setQueryData(preferenceOptions(s.role).queryKey, result);
            setSaved(true);
          }
        }}
      >
        <section className="editor-section">
          <h3 className="flex gap-2 items-center">
            <Sun size={18} />
            Appearance
          </h3>
          <div className="preference-row">
            <strong>Theme</strong>
            <Tabs
              value={form.theme}
              onValueChange={(v) => change({ theme: v as Preferences["theme"] })}
            >
              <TabsList>
                <TabsTrigger value="light">Light</TabsTrigger>
                <TabsTrigger value="dark">Dark</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="preference-row">
            <strong>Density</strong>
            <Tabs
              value={form.density}
              onValueChange={(v) => change({ density: v as Preferences["density"] })}
            >
              <TabsList>
                <TabsTrigger value="comfortable">Comfortable</TabsTrigger>
                <TabsTrigger value="compact">Compact</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {(
            [
              { key: "largeTouch", label: "Large-touch mode" },
              { key: "copilotOpen", label: "Show Copilot panel" },
              { key: "reducedMotion", label: "Reduce motion" },
              { key: "largerText", label: "Larger text" },
            ] as const
          ).map((item) => (
            <div className="preference-row" key={item.key}>
              <strong>{item.label}</strong>
              <Switch
                aria-label={item.label}
                checked={form[item.key]}
                onCheckedChange={(v) => change({ [item.key]: v })}
              />
            </div>
          ))}
        </section>
        <section className="editor-section">
          <h3 className="flex gap-2 items-center">
            <Globe size={18} />
            Language & defaults
          </h3>
          <div className="editor-grid">
            <SelectField
              name="language"
              label="Language"
              value={form.language}
              onChange={(v) => change({ language: v as Preferences["language"] })}
              options={[
                { value: "en", label: "English (United Kingdom)" },
                { value: "fr", label: "Français" },
                { value: "de", label: "Deutsch" },
              ]}
              errors={w.errors}
            />
            <SelectField
              name="defaultProperty"
              label="Default property"
              value={form.defaultProperty}
              onChange={(defaultProperty) => change({ defaultProperty })}
              options={properties
                .filter((p) => user?.propertyIds.includes(p.id))
                .map((p) => ({ value: p.id, label: p.name }))}
              errors={w.errors}
            />
            <SelectField
              name="landingPage"
              label="Landing page"
              value={form.landingPage}
              onChange={(v) => change({ landingPage: v as Preferences["landingPage"] })}
              options={[
                "/today",
                "/bookings",
                "/arrivals",
                "/departures",
                "/rooms",
                "/guests",
                "/decisions",
              ].map((value) => ({
                value,
                label: value.slice(1).replace(/^./, (c) => c.toUpperCase()),
              }))}
              errors={w.errors}
            />
          </div>
        </section>
        <FormError errors={w.errors} />
        <div className="editor-savebar">
          <span className="text-xs text-muted-foreground">
            {saved ? "Preferences saved" : "Personal preferences"}
          </span>
          <Button type="submit" disabled={w.pending}>
            {w.pending ? "Saving…" : "Save preferences"}
          </Button>
        </div>
      </form>
    </>
  );
}
