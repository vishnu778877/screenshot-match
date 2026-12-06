import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import { CalendarDays, Inbox, AlertCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SuggestionCard } from "./copilot";
import { GuestTable } from "./today";
const schema = z.object({ email: z.email("Enter a valid email address") });
export function DesignPage() {
  const [range, setRange] = useState<DateRange | undefined>();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <>
      <h1>Design system</h1>
      <p className="content-subtitle">The Halden · workspace foundations</p>
      <section className="design-section">
        <h2>Buttons</h2>
        <div className="design-examples">
          <Button>
            <Plus size={16} />
            Primary action
          </Button>
          <Button variant="outline">Outlined</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
          <Button variant="destructive">Destructive</Button>
        </div>
      </section>
      <section className="design-section">
        <h2>Inputs & selection</h2>
        <div className="design-examples">
          <Input placeholder="Guest name" aria-label="Guest name" className="max-w-52" />
          <Select>
            <SelectTrigger className="w-48" aria-label="Room type">
              <SelectValue placeholder="Room type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="classic">Classic King</SelectItem>
              <SelectItem value="suite">Halden Suite</SelectItem>
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <CalendarDays size={16} />
                {range?.from
                  ? `${format(range.from, "dd MMM")}${range.to ? ` – ${format(range.to, "dd MMM")}` : ""}`
                  : "Stay dates"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
              <Calendar
                mode="range"
                selected={range}
                onSelect={setRange}
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
        </div>
        <form
          onSubmit={handleSubmit(() => toast.success("Email validated"))}
          className="flex gap-3 items-start mt-4"
        >
          <div>
            <Input {...register("email")} placeholder="Guest email" aria-label="Guest email" />
            {errors.email && (
              <p role="alert" className="text-destructive text-xs mt-1">
                {errors.email.message}
              </p>
            )}
          </div>
          <Button variant="outline" type="submit">
            Validate
          </Button>
        </form>
      </section>
      <section className="design-section">
        <h2>Badges & status</h2>
        <div className="design-examples">
          <span className="count-badge">9</span>
          <span className="status-chip success">Ready</span>
          <span className="status-chip warning">Needs attention</span>
          <span className="status-chip ai">
            <span className="status-dot" />
            Copilot
          </span>
          <span className="status-chip">In-house</span>
          <span className="attention-number">1</span>
        </div>
      </section>
      <section className="design-section">
        <h2>Attention row</h2>
        <div className="attention-row">
          <span className="attention-number">1</span>
          <p className="attention-copy">
            <strong>Amira Rahman</strong> arrives at 15:00 — suite 1702 is still dirty.
          </p>
          <div className="attention-actions">
            <Button onClick={() => toast.success("Preview action confirmed")}>
              Give her suite 1705
            </Button>
            <Button variant="outline" onClick={() => toast("Priority clean requested in preview")}>
              Rush 1702
            </Button>
          </div>
        </div>
      </section>
      <section className="design-section">
        <h2>Tables</h2>
        <GuestTable />
      </section>
      <section className="design-section">
        <h2>AI suggestion</h2>
        <div className="max-w-sm">
          <SuggestionCard
            id={99}
            title="Review the unconfirmed suite option?"
            text="Two suites are held for a conference. A person must approve releasing the hold."
            action="Create draft"
            why="Recommendations are based on approved activity and room readiness."
          />
        </div>
      </section>
      <section className="design-section">
        <h2>Dialogs, drawers & toasts</h2>
        <div className="design-examples">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Review your decision</DialogTitle>
                <DialogDescription>
                  Your confirmation keeps the team on the same page.
                </DialogDescription>
              </DialogHeader>
              <Button onClick={() => toast.success("Decision saved in preview")}>Confirm</Button>
            </DialogContent>
          </Dialog>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline">Open drawer</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Guest details</SheetTitle>
                <SheetDescription>Amira Rahman · VIP</SheetDescription>
              </SheetHeader>
              <p className="mt-6 text-sm">Suite 1702 · 3 nights · arriving 15:00</p>
            </SheetContent>
          </Sheet>
          <Button variant="ghost" onClick={() => toast.success("Changes saved")}>
            Success toast
          </Button>
          <Button variant="ghost" onClick={() => toast.error("Couldn’t save changes. Try again.")}>
            Error toast
          </Button>
        </div>
      </section>
      <section className="design-section">
        <h2>Tabs & states</h2>
        <Tabs defaultValue="empty">
          <TabsList>
            <TabsTrigger value="empty">Empty state</TabsTrigger>
            <TabsTrigger value="error">Error state</TabsTrigger>
          </TabsList>
          <TabsContent value="empty">
            <div className="empty-state">
              <Inbox size={28} />
              <h2>All caught up</h2>
              <p>No decisions need your attention.</p>
            </div>
          </TabsContent>
          <TabsContent value="error">
            <div className="empty-state">
              <AlertCircle size={28} className="text-destructive" />
              <h2>Couldn’t load reservations</h2>
              <p>Please try again.</p>
              <Button variant="outline" onClick={() => toast("Retry requested in preview")}>
                Retry
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </section>
    </>
  );
}
