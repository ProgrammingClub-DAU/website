"use client";

import { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, Table2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { apiErrorMessage } from "@/lib/api-error";
import { createSpreadsheet, GoogleSheetExportError, prepareSheetExport, type SheetExporter } from "@/lib/google-sheets";
import { eventsService } from "@/lib/services/events";
import type { EventDetail } from "@/types/api";

/** The attendance list as an Excel file, or as a sheet in the admin's own Google Drive. */
export function ExportButtons({ event, disabled }: { event: EventDetail; disabled: boolean }) {
  const [busy, setBusy] = useState<"excel" | "sheets" | null>(null);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);

  /**
   * Google's client is made ready on arrival, not on the click. Asking for a token
   * opens a popup, which a browser allows only while a click is fresh; loading
   * Google's script first would spend that and get the popup blocked.
   */
  const exporter = useRef<SheetExporter | null>(null);
  useEffect(() => {
    let ignore = false;
    prepareSheetExport()
      .then((client) => {
        if (!ignore) exporter.current = client;
      })
      // Silent: Excel still works, and the Sheets button says so if it is pressed.
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, []);

  const toExcel = async () => {
    setBusy("excel");
    try {
      const response = await eventsService.exportAttendees(event.id);
      const url = URL.createObjectURL(
        new Blob([response.data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `${event.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-attendees.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not make the Excel file."));
    } finally {
      setBusy(null);
    }
  };

  const toSheets = async () => {
    if (!exporter.current) {
      toast.error("Google could not be reached. Reload the page and try again, or use Excel.");
      return;
    }
    setBusy("sheets");
    setSheetUrl(null);
    try {
      // Both start in the same tick: waiting for the rows first would let the
      // click go stale and get Google's popup blocked.
      const rows = eventsService.getAttendanceSheetRows(event.id);
      const token = await exporter.current.requestToken();
      const url = await createSpreadsheet(token, `${event.title} - Attendees`, await rows);
      setSheetUrl(url);
      toast.success("The sheet is in your Google Drive.");
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      // These messages are written for the person reading them.
      toast.error(err instanceof GoogleSheetExportError ? err.message : apiErrorMessage(err, "Could not make the Google Sheet."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {sheetUrl && (
        <a href={sheetUrl} target="_blank" rel="noopener noreferrer" className="px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Open the sheet
        </a>
      )}
      <Button variant="outline" size="sm" disabled={disabled || busy !== null} onClick={toExcel}>
        <FileSpreadsheet aria-hidden /> {busy === "excel" ? "Making it…" : "Excel"}
      </Button>
      <Button variant="outline" size="sm" disabled={disabled || busy !== null} onClick={toSheets} title="Makes a new sheet in your own Google Drive">
        <Table2 aria-hidden /> {busy === "sheets" ? "Making it…" : "Google Sheets"}
      </Button>
    </div>
  );
}
