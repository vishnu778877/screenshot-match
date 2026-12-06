import { Suspense, useState, type ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useMutation, useQueryClient, useQueryErrorResetBoundary } from "@tanstack/react-query";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarDays } from "lucide-react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { ApiError } from "@/lib/pms/api-client";
import { settingsRequest } from "@/lib/pms/settings-api";
import { useWorkspace } from "@/lib/pms/store";
import { settingItems } from "../navigation";
export type FieldErrors = Record<string, string>;
export function SettingsFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <h1>Settings</h1>
      <nav className="settings-nav" aria-label="Settings navigation">
        {settingItems.map(([name, to]) => (
          <Link key={to} to={to}>
            {name}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
export function SettingsLoading() {
  return (
    <div className="empty-state">
      <LoaderCircle className="animate-spin" size={22} />
      <p>Loading property details…</p>
    </div>
  );
}
export function SettingsBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<SettingsLoading />}>{children}</Suspense>;
}
export function SettingsError() {
  const router = useRouter();
  const { reset } = useQueryErrorResetBoundary();
  return (
    <div className="empty-state">
      <AlertCircle size={28} />
      <h2>Couldn’t load property details</h2>
      <Button
        variant="outline"
        onClick={() => {
          reset();
          void router.invalidate();
        }}
      >
        Retry
      </Button>
    </div>
  );
}
export function useSettingsWrite() {
  const id = useWorkspace((s) => s.propertyId);
  const qc = useQueryClient();
  const [errors, setErrors] = useState<FieldErrors>({});
  const mutation = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: unknown }) =>
      settingsRequest<unknown>(`/api/v1/properties/${id}${path}`, {
        method,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["settings", id] }),
        qc.invalidateQueries({ queryKey: ["properties"] }),
        qc.invalidateQueries({ queryKey: ["calendar", id] }),
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        const fields = Object.fromEntries(
          Object.entries(error.problem.errors ?? {}).map(([key, value]) => [
            key,
            Array.isArray(value) ? value.join(" ") : value,
          ]),
        );
        setErrors(Object.keys(fields).length ? fields : { _form: error.message });
        toast.error(error.problem.title);
      } else {
        setErrors({ _form: "Couldn’t save. Please try again." });
        toast.error("Couldn’t save changes");
      }
    },
  });
  return {
    errors,
    setErrors,
    pending: mutation.isPending,
    save: async (path: string, method: string, body: unknown, message: string) => {
      setErrors({});
      try {
        await mutation.mutateAsync({ path, method, body });
        toast.success(message);
        return true;
      } catch {
        return false;
      }
    },
  };
}
export function Field({
  name,
  label,
  errors,
  children,
}: {
  name: string;
  label: string;
  errors: FieldErrors;
  children: ReactNode;
}) {
  return (
    <div className="editor-field">
      <Label htmlFor={name}>{label}</Label>
      {children}
      {errors[name] && (
        <p className="field-error" id={`${name}-error`} role="alert">
          {errors[name]}
        </p>
      )}
    </div>
  );
}
export function FormError({ errors }: { errors: FieldErrors }) {
  return errors["_form"] ? (
    <p className="field-error" role="alert">
      {errors["_form"]}
    </p>
  ) : null;
}
export function TextField({
  name,
  label,
  value,
  onChange,
  errors,
  type = "text",
  min,
  step,
}: {
  name: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  errors: FieldErrors;
  type?: string;
  min?: number;
  step?: string;
}) {
  return (
    <Field name={name} label={label} errors={errors}>
      <Input
        id={name}
        name={name}
        value={value}
        type={type}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...(min !== undefined ? { min } : {})}
        {...(step ? { step } : {})}
      />
    </Field>
  );
}
export function SelectField({
  name,
  label,
  value,
  onChange,
  options,
  errors,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  errors: FieldErrors;
}) {
  return (
    <Field name={name} label={label} errors={errors}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={name}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
        >
          <SelectValue placeholder="Select…" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem value={o.value} key={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
export function DateField({
  name,
  label,
  value,
  onChange,
  errors,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  errors: FieldErrors;
}) {
  return (
    <Field name={name} label={label} errors={errors}>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={name}
            variant="outline"
            className="date-field"
            aria-invalid={Boolean(errors[name])}
          >
            <CalendarDays size={16} />
            {value ? format(parseISO(value), "d MMM yyyy") : "Choose date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
          <Calendar
            mode="single"
            selected={value ? parseISO(value) : undefined}
            defaultMonth={value ? parseISO(value) : new Date(2026, 10, 26)}
            onSelect={(day) => {
              if (day) onChange(format(day, "yyyy-MM-dd"));
            }}
            className="pointer-events-auto"
          />
        </PopoverContent>
      </Popover>
    </Field>
  );
}
export function SaveBar({
  pending,
  dirty = true,
  label = "Save changes",
  onCancel,
}: {
  pending: boolean;
  dirty?: boolean;
  label?: string;
  onCancel?: () => void;
}) {
  return (
    <div className="editor-savebar">
      <span className="text-sm text-muted-foreground">
        {dirty ? "Unsaved changes" : "All changes saved"}
      </span>
      <div className="flex gap-2">
        {onCancel && (
          <Button variant="outline" type="button" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? (
            <>
              <LoaderCircle size={15} className="animate-spin" />
              Saving…
            </>
          ) : (
            label
          )}
        </Button>
      </div>
    </div>
  );
}
