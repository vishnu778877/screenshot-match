import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parsePhrase } from "@/lib/pms/phrase-search";
import { SelectField, TextField } from "../settings/shared";
export function PhraseResults({
  text,
  businessDate,
  onClose,
}: {
  text: string;
  businessDate: string;
  onClose: () => void;
}) {
  const navigate = useNavigate(),
    [filters, setFilters] = useState(() => parsePhrase(text, businessDate));
  useEffect(() => setFilters(parsePhrase(text, businessDate)), [text, businessDate]);
  if (!filters.page) return null;
  return (
    <div className="phrase-results">
      <div className="flex gap-2 items-center mb-4">
        <span className="status-chip ai">{filters.page}</span>
        {filters.type && (
          <span className="status-chip">
            {filters.type}
            <Button
              size="icon"
              variant="ghost"
              className="h-5 w-5"
              aria-label="Remove room type filter"
              onClick={() => setFilters({ ...filters, type: "" })}
            >
              <X size={12} />
            </Button>
          </span>
        )}
        <span className="status-chip">{filters.date}</span>
      </div>
      <div className="editor-grid">
        <TextField
          name="search-date"
          label="Date"
          type="date"
          value={filters.date}
          onChange={(date) => setFilters({ ...filters, date })}
          errors={{}}
        />
        <SelectField
          name="search-type"
          label="Room type"
          value={filters.type || "all"}
          onChange={(type) => setFilters({ ...filters, type: type === "all" ? "" : type })}
          options={[
            { value: "all", label: "All room types" },
            { value: "classic", label: "Classic King" },
            { value: "deluxe", label: "Deluxe Twin" },
            { value: "suite", label: "Halden Suite" },
          ]}
          errors={{}}
        />
      </div>
      <Button
        variant="outline"
        className="mt-4 w-full"
        onClick={() => {
          void navigate({
            to: filters.page === "arrivals" ? "/arrivals" : "/departures",
            search: { date: filters.date, ...(filters.type ? { type: filters.type } : {}) },
          });
          onClose();
        }}
      >
        Open filtered {filters.page}
        <ArrowRight />
      </Button>
    </div>
  );
}
