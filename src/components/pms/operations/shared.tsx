import { Suspense, type ReactNode } from "react";
import { ClientOnly, useRouter } from "@tanstack/react-router";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { AlertCircle, LoaderCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOperations } from "@/lib/pms/workflow-api";
export function OperationsLoading() {
  return (
    <div className="empty-state">
      <LoaderCircle className="animate-spin" />
      <p>Loading your workspace…</p>
    </div>
  );
}
export function OperationsBoundary({ children }: { children: ReactNode }) {
  return (
    <ClientOnly fallback={<OperationsLoading />}>
      <Suspense fallback={<OperationsLoading />}>{children}</Suspense>
    </ClientOnly>
  );
}
export function OperationsError() {
  const router = useRouter(),
    { reset } = useQueryErrorResetBoundary();
  return (
    <div className="empty-state">
      <AlertCircle />
      <h2>Couldn’t load these records</h2>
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
export function SafeModeBanner() {
  const db = useOperations();
  return !db.aiEnabled || db.aiTripped ? (
    <div className="safe-banner" role="status">
      <ShieldAlert size={18} />
      <span>
        <strong>AI safe mode</strong> ·{" "}
        {db.aiTripped ? "Suspicious content needs review." : "AI is off."} Manual work remains
        available.
      </span>
    </div>
  ) : null;
}
export function PriceBreakdown({ quote }: { quote: import("@/lib/pms/workflow-model").Quote }) {
  return (
    <div className="price-breakdown">
      <div className="quote-nights">
        {quote.nightly.map((n) => (
          <div key={n.date}>
            <span>{n.date}</span>
            <strong>{money(n.amount, quote.currency)}</strong>
          </div>
        ))}
      </div>
      <div>
        <span>Room subtotal</span>
        <strong>{money(quote.subtotal, quote.currency)}</strong>
      </div>
      <div>
        <span>Tax</span>
        <strong>{money(quote.tax, quote.currency)}</strong>
      </div>
      <div className="quote-total">
        <span>Total</span>
        <strong>{money(quote.total, quote.currency)}</strong>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed mt-3">
        {quote.cancellationPolicy}
      </p>
    </div>
  );
}
export function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(value);
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`status-chip ${["Confirmed", "Clean", "Inspected", "Approved"].includes(value) ? "success" : ["Dirty", "Pending", "Out of order", "Cancelled"].includes(value) ? "warning" : ""}`}
    >
      {value}
    </span>
  );
}
