import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/lib/pms/store";
import { downloadExport } from "@/lib/pms/exports";
export function ListActions({
  kind,
  filters = {},
}: {
  kind: string;
  filters?: Record<string, string>;
}) {
  const id = useWorkspace((s) => s.propertyId),
    navigate = useNavigate(),
    [pending, setPending] = useState(false);
  const download = async (format: "csv" | "xlsx") => {
    setPending(true);
    try {
      await downloadExport(id, kind, format, filters);
      toast.success(`${format === "csv" ? "CSV" : "Excel"} export ready`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="list-actions">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={pending}>
            <Download size={14} />
            {pending ? "Exporting…" : "Export"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => void download("csv")}>CSV</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void download("xlsx")}>Excel (.xlsx)</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          void navigate({
            to: "/print",
            search: { kind, property: id, filters: JSON.stringify(filters) },
          });
        }}
      >
        <Printer size={14} />
        Print
      </Button>
    </div>
  );
}
