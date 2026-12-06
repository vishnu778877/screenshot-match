import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Printer, ArrowLeft, Sunset } from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { settingsOptions, settingsRequest } from "@/lib/pms/settings-api";
import { workspaceOptions } from "@/lib/pms/workflow-api";
import type { ExportData } from "@/lib/pms/admin-model";
import { money } from "./shared";
export function PrintPage({
  property,
  kind,
  record,
  filters,
}: {
  property: string;
  kind: string;
  record?: string;
  filters?: string;
}) {
  const { data: s } = useSuspenseQuery(settingsOptions(property)),
    { data: db } = useSuspenseQuery(workspaceOptions(property)),
    router = useRouter();
  const [paper, setPaper] = useState("A4"),
    [list, setList] = useState<ExportData | null>(null),
    [error, setError] = useState("");
  const r = db.reservations.find((r) => r.id === record),
    guest = db.guests.find((g) => g.id === r?.guestId);
  useEffect(() => {
    if (record) return;
    let active = true;
    let parsed: Record<string, string> = {};
    try {
      const input: unknown = JSON.parse(filters ?? "{}");
      if (input && typeof input === "object")
        parsed = Object.fromEntries(
          Object.entries(input).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        );
    } catch {}
    void settingsRequest<ExportData>(
      `/api/v1/properties/${property}/exports?${new URLSearchParams({ ...parsed, kind })}`,
    )
      .then((data) => {
        if (active) setList(data);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load print view");
      });
    return () => {
      active = false;
    };
  }, [property, kind, record, filters]);
  return (
    <>
      <div className="print-controls">
        <Button variant="outline" onClick={() => router.history.back()}>
          <ArrowLeft />
          Back
        </Button>
        <Tabs value={paper} onValueChange={setPaper}>
          <TabsList>
            <TabsTrigger value="A4">A4</TabsTrigger>
            <TabsTrigger value="Letter">Letter</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button onClick={() => window.print()} disabled={record ? !r : !list}>
          <Printer />
          Print
        </Button>
      </div>
      <style>{`@media print { @page { size: ${paper === "A4" ? "A4" : "Letter"}; margin: 15mm; } }`}</style>
      <article className="print-document">
        <header className="print-letterhead">
          <div className="print-logo">
            {s.property.logoUrl && !s.property.logoUrl.includes("mock-assets.hotel.example") ? (
              <img src={s.property.logoUrl} alt={`${s.property.name} logo`} />
            ) : (
              <Sunset size={34} />
            )}
          </div>
          <div>
            <h1>{s.property.name}</h1>
            <p>{s.property.address}</p>
            <p>
              {s.property.email} · {s.property.phone}
            </p>
          </div>
        </header>
        {record && r ? (
          <>
            <h2>
              {r.status === "Cancelled" ? "Cancellation confirmation" : "Booking confirmation"}
            </h2>
            <p className="print-ref">{r.confirmation}</p>
            <div className="detail-grid">
              <span>Guest</span>
              <strong>{guest?.name}</strong>
              <span>Status</span>
              <strong>{r.status}</strong>
              <span>Stay</span>
              <strong>
                {r.stay.arrival} – {r.stay.departure}
              </strong>
              <span>Room type</span>
              <strong>{s.roomTypes.find((t) => t.id === r.stay.roomTypeId)?.name}</strong>
              <span>Rooms / guests</span>
              <strong>
                {r.stay.quantity} / {r.stay.guests}
              </strong>
              <span>Check-in / out</span>
              <strong>
                {s.property.checkIn} / {s.property.checkOut}
              </strong>
              <span>Guarantee</span>
              <strong>{r.guarantee}</strong>
            </div>
            <table className="data-table mt-8">
              <thead>
                <tr>
                  <th>Night</th>
                  <th>Room charge</th>
                  <th>Tax</th>
                </tr>
              </thead>
              <tbody>
                {r.quote.nightly.map((n) => (
                  <tr key={n.date}>
                    <td>{n.date}</td>
                    <td>{money(n.amount, r.quote.currency)}</td>
                    <td>{money(n.tax, r.quote.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="print-total">Total {money(r.quote.total, r.quote.currency)}</p>
            {r.status === "Cancelled" && (
              <p className="mt-5">
                {[...r.history].reverse().find((h) => h.text.startsWith("Cancelled:"))?.text}
              </p>
            )}
            <section className="print-legal">
              <h3>Terms & cancellation</h3>
              <p>{r.quote.cancellationPolicy}</p>
              <p>
                Mock confirmation issued by {s.property.company}. No payment has been processed. Any
                cancellation charges are subject to the stated rate policy. Contact the property for
                assistance.
              </p>
            </section>
          </>
        ) : record ? (
          <p role="alert">Reservation not found.</p>
        ) : (
          <>
            <h2>
              {kind.charAt(0).toUpperCase() + kind.slice(1)} · {s.property.businessDate}
            </h2>
            {error && <p role="alert">{error}</p>}
            {list ? (
              <div className="table-wrap">
                <table className="data-table print-list">
                  <thead>
                    <tr>
                      {list.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.rows.map((row, i) => (
                      <tr key={i}>
                        {row.map((v, j) => (
                          <td key={j}>{String(v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              !error && <p>Preparing print view…</p>
            )}
          </>
        )}
        <footer className="print-footer">
          {s.property.company} · {s.property.name} · {paper}
        </footer>
      </article>
    </>
  );
}
