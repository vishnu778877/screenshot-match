import { settingsRequest } from "./settings-api";
import type { ExportData } from "./admin-model";
export function csvCell(value: string | number | boolean) {
  const text = String(value);
  const safe = /^[=+@\-\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function exportCsv(data: ExportData) {
  return (
    "\uFEFF" + [data.columns, ...data.rows].map((row) => row.map(csvCell).join(",")).join("\r\n")
  );
}
export async function downloadExport(
  id: string,
  kind: string,
  format: "csv" | "xlsx",
  filters: Record<string, string>,
) {
  const data = await settingsRequest<ExportData>(
    `/api/v1/properties/${id}/exports?${new URLSearchParams({ ...filters, kind, format })}`,
  );
  if (format === "xlsx") {
    const { default: writeXlsxFile } = await import("write-excel-file");
    await writeXlsxFile(
      [
        data.columns.map((value) => ({ value, fontWeight: "bold" as const })),
        ...data.rows.map((row) => row.map((value) => ({ value: String(value), type: String }))),
      ],
      { fileName: `${data.filename}.xlsx` },
    );
  } else {
    const blob = new Blob([exportCsv(data)], { type: "text/csv;charset=utf-8;" }),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = `${data.filename}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
