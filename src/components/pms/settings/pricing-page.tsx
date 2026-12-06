import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Link2,
  Percent,
} from "lucide-react";
import { format, parseISO, startOfMonth, endOfMonth, addMonths, getDay } from "date-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { settingsOptions, calendarOptions } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
import type {
  SettingsData,
  RatePlan,
  PlanInput,
  SeasonInput,
  TaxInput,
} from "@/lib/pms/settings-model";
import { datesBetween } from "@/lib/pms/settings-model";
import { money } from "@/lib/pms/formatters";
import {
  TextField,
  SelectField,
  DateField,
  Field,
  FormError,
  SaveBar,
  useSettingsWrite,
  SettingsBoundary,
} from "./shared";
export function PricingPage() {
  const id = useWorkspace((s) => s.propertyId);
  const { data } = useSuspenseQuery(settingsOptions(id));
  const [edit, setEdit] = useState<RatePlan | null | undefined>();
  const [selected, setSelected] = useState("bar");
  const plan = data.plans.find((p) => p.id === selected) ?? data.plans[0];
  return (
    <>
      <h1>Pricing & channels</h1>
      <p className="content-subtitle">
        {data.property.name} · {data.property.currency}
      </p>
      <Tabs defaultValue="rates">
        <TabsList>
          <TabsTrigger value="rates">Rate plans</TabsTrigger>
          <TabsTrigger value="taxes">Taxes</TabsTrigger>
        </TabsList>
        <TabsContent value="rates">
          <div className="editor-heading mt-6">
            <div>
              <span className="editor-eyebrow">RATES & POLICIES</span>
              <h2>Rate plans</h2>
              <p>{data.plans.length} active plans</p>
            </div>
            <Button onClick={() => setEdit(null)}>
              <Plus size={16} />
              Add rate plan
            </Button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rate plan</th>
                  <th>Pricing</th>
                  <th>Base plan</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.plans.map((p) => (
                  <tr key={p.id} className={plan?.id === p.id ? "selected-plan" : ""}>
                    <td>
                      <Button
                        variant="link"
                        className="plan-name"
                        onClick={() => setSelected(p.id)}
                      >
                        {p.name}
                      </Button>
                      <p className="text-xs text-muted-foreground">{p.code}</p>
                    </td>
                    <td>
                      {p.kind === "base" ? (
                        <span className="status-chip">Independent</span>
                      ) : (
                        <span className="status-chip ai">
                          <Link2 size={12} />
                          {p.adjustmentKind === "percent"
                            ? `${p.adjustment}%`
                            : money(p.adjustment, data.property.currency)}{" "}
                          off
                        </span>
                      )}
                    </td>
                    <td>
                      {p.kind === "derived"
                        ? data.plans.find((base) => base.id === p.basePlanId)?.name
                        : "—"}
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={`Edit ${p.name}`}
                        aria-label={`Edit ${p.name}`}
                        onClick={() => setEdit(p)}
                      >
                        <Pencil size={15} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {plan && <RateCalendar key={`${id}:${plan.id}`} data={data} plan={plan} />}
        </TabsContent>
        <TabsContent value="taxes">
          <TaxEditor key={id} data={data} />
        </TabsContent>
      </Tabs>
      <Dialog
        open={edit !== undefined}
        onOpenChange={(v) => {
          if (!v) setEdit(undefined);
        }}
      >
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>{edit ? "Edit rate plan" : "Add rate plan"}</DialogTitle>
            <DialogDescription>
              {data.property.name} · prices in {data.property.currency}
            </DialogDescription>
          </DialogHeader>
          {edit !== undefined && (
            <PlanEditor
              key={edit?.id ?? "new"}
              plan={edit}
              data={data}
              onClose={() => setEdit(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
function PlanEditor({
  plan,
  data,
  onClose,
}: {
  plan: RatePlan | null;
  data: SettingsData;
  onClose: () => void;
}) {
  const [form, setForm] = useState<PlanInput>(
    plan
      ? {
          ...plan,
          baseRates: Object.fromEntries(
            data.roomTypes.map((t) => [t.id, plan.baseRates[t.id] ?? 0]),
          ),
        }
      : {
          code: "",
          name: "",
          kind: "base",
          basePlanId: "bar",
          adjustmentKind: "percent",
          adjustment: 10,
          cancellationPolicy: "Free cancellation until 18:00 two days before arrival.",
          baseRates: Object.fromEntries(data.roomTypes.map((t) => [t.id, 0])),
        },
  );
  const write = useSettingsWrite();
  const change = (key: keyof PlanInput, value: string | number) =>
    setForm((f) => ({ ...f, [key]: value }));
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await write.save(
            `/rate-plans${plan ? `/${plan.id}` : ""}`,
            plan ? "PUT" : "POST",
            form,
            plan ? "Rate plan updated" : "Rate plan created",
          )
        )
          onClose();
      }}
    >
      <div className="editor-grid">
        <TextField
          name="code"
          label="Plan code"
          value={form.code}
          onChange={(v) => change("code", v)}
          errors={write.errors}
        />
        <TextField
          name="name"
          label="Plan name"
          value={form.name}
          onChange={(v) => change("name", v)}
          errors={write.errors}
        />
        <SelectField
          name="kind"
          label="Pricing method"
          value={form.kind}
          onChange={(v) => change("kind", v)}
          errors={write.errors}
          options={[
            { value: "base", label: "Independent base rates" },
            { value: "derived", label: "Derived from a base plan" },
          ]}
        />
        {form.kind === "derived" && (
          <>
            <SelectField
              name="basePlanId"
              label="Base plan"
              value={form.basePlanId}
              onChange={(v) => change("basePlanId", v)}
              errors={write.errors}
              options={data.plans
                .filter((p) => p.kind === "base" && p.id !== plan?.id)
                .map((p) => ({ value: p.id, label: p.name }))}
            />
            <SelectField
              name="adjustmentKind"
              label="Discount type"
              value={form.adjustmentKind}
              onChange={(v) => change("adjustmentKind", v)}
              errors={write.errors}
              options={[
                { value: "percent", label: "Percentage off" },
                { value: "amount", label: `Amount off (${data.property.currency})` },
              ]}
            />
            <TextField
              name="adjustment"
              label={form.adjustmentKind === "percent" ? "Percentage off" : "Amount off"}
              type="number"
              min={0}
              step="0.01"
              value={form.adjustment}
              onChange={(v) => change("adjustment", Number(v))}
              errors={write.errors}
            />
          </>
        )}
      </div>
      {form.kind === "base" && (
        <section className="editor-section">
          <h3>Default nightly rates · {data.property.currency}</h3>
          <div className="editor-grid">
            {data.roomTypes.map((t) => (
              <TextField
                key={t.id}
                name={`baseRates.${t.id}`}
                label={t.name}
                type="number"
                min={0}
                step="0.01"
                value={form.baseRates[t.id] ?? 0}
                onChange={(v) =>
                  setForm((f) => ({ ...f, baseRates: { ...f.baseRates, [t.id]: Number(v) } }))
                }
                errors={write.errors}
              />
            ))}
          </div>
        </section>
      )}
      <Field name="cancellationPolicy" label="Cancellation policy" errors={write.errors}>
        <Textarea
          id="cancellationPolicy"
          rows={3}
          value={form.cancellationPolicy}
          onChange={(e) => change("cancellationPolicy", e.target.value)}
          aria-invalid={Boolean(write.errors["cancellationPolicy"])}
        />
      </Field>
      <FormError errors={write.errors} />
      <SaveBar
        pending={write.pending}
        label={plan ? "Save rate plan" : "Create rate plan"}
        onCancel={onClose}
      />
    </form>
  );
}
function RateCalendar({ data, plan }: { data: SettingsData; plan: RatePlan }) {
  const [type, setType] = useState(data.roomTypes[0]?.id ?? "");
  const [month, setMonth] = useState(startOfMonth(parseISO(data.property.businessDate)));
  const [priceDate, setPriceDate] = useState<string | null>(null);
  const [season, setSeason] = useState(false);
  const from = format(startOfMonth(month), "yyyy-MM-dd");
  const to = format(endOfMonth(month), "yyyy-MM-dd");
  return (
    <section className="editor-section">
      <div className="calendar-title">
        <div>
          <span className="editor-eyebrow">PRICE CALENDAR</span>
          <h3>{plan.name}</h3>
          <p className="text-xs text-muted-foreground mt-1">
            {plan.kind === "derived"
              ? `Derived from ${data.plans.find((p) => p.id === plan.basePlanId)?.name}`
              : "Default rates and date overrides"}{" "}
            · excluding tax
          </p>
        </div>
        {plan.kind === "base" && (
          <Button variant="outline" onClick={() => setSeason(true)}>
            <CalendarDays size={15} />
            Load season
          </Button>
        )}
      </div>
      <div className="calendar-toolbar">
        <SelectField
          name="calendar-room-type"
          label="Room type"
          value={type}
          onChange={setType}
          errors={{}}
          options={data.roomTypes.map((t) => ({ value: t.id, label: t.name }))}
        />
        <div className="month-navigation">
          <Button
            variant="ghost"
            size="icon"
            title="Previous month"
            aria-label="Previous month"
            onClick={() => setMonth((m) => addMonths(m, -1))}
          >
            <ChevronLeft />
          </Button>
          <strong>{format(month, "MMMM yyyy")}</strong>
          <Button
            variant="ghost"
            size="icon"
            title="Next month"
            aria-label="Next month"
            onClick={() => setMonth((m) => addMonths(m, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <SettingsBoundary>
        <PriceGrid
          propertyId={data.property.id}
          plan={plan}
          typeId={type}
          from={from}
          to={to}
          currency={data.property.currency}
          onSelect={setPriceDate}
        />
      </SettingsBoundary>
      <div className="calendar-legend">
        <span>
          <i className="legend-default" />
          Default rate
        </span>
        <span>
          <i className="legend-override" />
          Date override
        </span>
        <span>Weekend: Friday & Saturday</span>
      </div>
      <div className="policy-note">
        <strong>Cancellation policy</strong>
        <p>{plan.cancellationPolicy}</p>
      </div>
      {plan.seasons.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-3">Loaded seasons</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Season</th>
                  <th>Room type</th>
                  <th>Dates</th>
                  <th>Weekday / weekend</th>
                </tr>
              </thead>
              <tbody>
                {plan.seasons.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{data.roomTypes.find((t) => t.id === s.roomTypeId)?.name}</td>
                    <td>
                      {format(parseISO(s.from), "d MMM")} – {format(parseISO(s.to), "d MMM yyyy")}
                    </td>
                    <td>
                      {money(s.weekdayPrice, data.property.currency)} /{" "}
                      {money(s.weekendPrice, data.property.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Dialog
        open={priceDate !== null}
        onOpenChange={(v) => {
          if (!v) setPriceDate(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set nightly rate</DialogTitle>
            <DialogDescription>
              {data.roomTypes.find((t) => t.id === type)?.name} ·{" "}
              {priceDate ? format(parseISO(priceDate), "EEEE, d MMM yyyy") : ""}
            </DialogDescription>
          </DialogHeader>
          {priceDate && (
            <PriceEditor
              key={priceDate}
              data={data}
              plan={plan}
              typeId={type}
              date={priceDate}
              onClose={() => setPriceDate(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={season} onOpenChange={setSeason}>
        <DialogContent className="editor-dialog">
          <DialogHeader>
            <DialogTitle>Load season prices</DialogTitle>
            <DialogDescription>
              {plan.name} · Friday and Saturday use the weekend rate
            </DialogDescription>
          </DialogHeader>
          {season && (
            <SeasonEditor data={data} plan={plan} typeId={type} onClose={() => setSeason(false)} />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
function PriceGrid({
  propertyId,
  plan,
  typeId,
  from,
  to,
  currency,
  onSelect,
}: {
  propertyId: string;
  plan: RatePlan;
  typeId: string;
  from: string;
  to: string;
  currency: string;
  onSelect: (day: string) => void;
}) {
  const { data: prices } = useSuspenseQuery(calendarOptions(propertyId, plan.id, typeId, from, to));
  const pad = (getDay(parseISO(from)) + 6) % 7;
  return (
    <div className="price-calendar">
      <div className="price-weekdays">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="price-days">
        {Array.from({ length: pad }, (_, i) => (
          <div className="price-day-blank" key={`pad-${i}`} />
        ))}
        {prices.map((p) => {
          const override = plan.prices.some((r) => r.roomTypeId === typeId && r.date === p.date);
          return (
            <Button
              key={p.date}
              variant="ghost"
              disabled={plan.kind === "derived"}
              className={`price-day ${override ? "has-override" : ""} ${[5, 6].includes(getDay(parseISO(p.date))) ? "is-weekend" : ""}`}
              aria-label={`${format(parseISO(p.date), "d MMM yyyy")}, ${money(p.amount, currency)}`}
              onClick={() => onSelect(p.date)}
            >
              <span className="price-day-number">{format(parseISO(p.date), "d")}</span>
              <strong>{money(p.amount, currency)}</strong>
              {override && <span className="price-dot" />}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
function PriceEditor({
  data,
  plan,
  typeId,
  date,
  onClose,
}: {
  data: SettingsData;
  plan: RatePlan;
  typeId: string;
  date: string;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(
    plan.prices.find((p) => p.date === date && p.roomTypeId === typeId)?.amount ??
      plan.baseRates[typeId] ??
      0,
  );
  const write = useSettingsWrite();
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await write.save(
            `/rate-plans/${plan.id}/prices`,
            "PUT",
            { roomTypeId: typeId, date, amount },
            "Nightly rate saved",
          )
        )
          onClose();
      }}
    >
      <TextField
        name="amount"
        label={`Nightly rate (${data.property.currency})`}
        type="number"
        min={0}
        step="0.01"
        value={amount}
        onChange={(v) => setAmount(Number(v))}
        errors={write.errors}
      />
      <FormError errors={write.errors} />
      <SaveBar pending={write.pending} label="Save nightly rate" onCancel={onClose} />
    </form>
  );
}
function SeasonEditor({
  data,
  plan,
  typeId,
  onClose,
}: {
  data: SettingsData;
  plan: RatePlan;
  typeId: string;
  onClose: () => void;
}) {
  const [form, setForm] = useState<SeasonInput>({
    name: "",
    from: data.property.businessDate,
    to: format(endOfMonth(parseISO(data.property.businessDate)), "yyyy-MM-dd"),
    roomTypeId: typeId,
    weekdayPrice: plan.baseRates[typeId] ?? 229,
    weekendPrice: (plan.baseRates[typeId] ?? 229) + 40,
  });
  const write = useSettingsWrite();
  const days = form.from <= form.to ? datesBetween(form.from, form.to).length : 0;
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await write.save(
            `/rate-plans/${plan.id}/seasons`,
            "POST",
            form,
            `${days} nightly prices loaded`,
          )
        )
          onClose();
      }}
    >
      <div className="editor-grid">
        <TextField
          name="name"
          label="Season name"
          value={form.name}
          onChange={(name) => setForm((f) => ({ ...f, name }))}
          errors={write.errors}
        />
        <SelectField
          name="roomTypeId"
          label="Room type"
          value={form.roomTypeId}
          onChange={(roomTypeId) => setForm((f) => ({ ...f, roomTypeId }))}
          errors={write.errors}
          options={data.roomTypes.map((t) => ({ value: t.id, label: t.name }))}
        />
        <DateField
          name="from"
          label="Start date"
          value={form.from}
          onChange={(from) => setForm((f) => ({ ...f, from }))}
          errors={write.errors}
        />
        <DateField
          name="to"
          label="End date"
          value={form.to}
          onChange={(to) => setForm((f) => ({ ...f, to }))}
          errors={write.errors}
        />
        <TextField
          name="weekdayPrice"
          label={`Weekday price (${data.property.currency})`}
          type="number"
          min={0}
          step="0.01"
          value={form.weekdayPrice}
          onChange={(v) => setForm((f) => ({ ...f, weekdayPrice: Number(v) }))}
          errors={write.errors}
        />
        <TextField
          name="weekendPrice"
          label={`Weekend price (${data.property.currency})`}
          type="number"
          min={0}
          step="0.01"
          value={form.weekendPrice}
          onChange={(v) => setForm((f) => ({ ...f, weekendPrice: Number(v) }))}
          errors={write.errors}
        />
      </div>
      <div className="season-summary">
        <CalendarDays size={18} />
        <p>
          <strong>{days} nightly prices</strong> will be loaded for{" "}
          {data.roomTypes.find((t) => t.id === form.roomTypeId)?.name}. Existing date overrides in
          this range will be replaced.
        </p>
      </div>
      <FormError errors={write.errors} />
      <SaveBar pending={write.pending} label="Confirm & load prices" onCancel={onClose} />
    </form>
  );
}
function TaxEditor({ data }: { data: SettingsData }) {
  const [form, setForm] = useState<TaxInput>(data.tax);
  const write = useSettingsWrite();
  const dirty = JSON.stringify(form) !== JSON.stringify(data.tax);
  return (
    <>
      <div className="editor-heading mt-6">
        <div>
          <span className="editor-eyebrow">PROPERTY TAX</span>
          <h2>Taxes</h2>
          <p>One tax rate for {data.property.name}</p>
        </div>
        <span className="status-chip">
          <Percent size={12} />
          {data.tax.percentage}%
        </span>
      </div>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          await write.save("/tax", "PUT", form, "Property tax saved");
        }}
      >
        <section className="editor-section">
          <div className="editor-grid">
            <TextField
              name="percentage"
              label="Tax percentage"
              type="number"
              min={0}
              step="0.01"
              value={form.percentage}
              onChange={(v) => setForm((f) => ({ ...f, percentage: Number(v) }))}
              errors={write.errors}
            />
            <DateField
              name="effectiveDate"
              label="Effective date"
              value={form.effectiveDate}
              onChange={(effectiveDate) => setForm((f) => ({ ...f, effectiveDate }))}
              errors={write.errors}
            />
          </div>
        </section>
        <div className="policy-note">
          <strong>{data.tax.percentage}% property tax</strong>
          <p>
            Effective from {format(parseISO(data.tax.effectiveDate), "d MMMM yyyy")}. Calendar
            prices are shown before tax.
          </p>
        </div>
        <FormError errors={write.errors} />
        <SaveBar pending={write.pending} dirty={dirty} label="Save tax" />
      </form>
    </>
  );
}
