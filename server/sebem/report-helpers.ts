import "server-only";

export type AttendanceDataShape = {
  vaccineIds?: string[];
  procedureIds?: string[];
  rapidTests?: Record<string, string>;
};

export function parseAttendanceData(raw: unknown): AttendanceDataShape {
  if (!raw || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>;
  return {
    vaccineIds: Array.isArray(o.vaccineIds) ? (o.vaccineIds as string[]) : undefined,
    procedureIds: Array.isArray(o.procedureIds) ? (o.procedureIds as string[]) : undefined,
    rapidTests:
      o.rapidTests && typeof o.rapidTests === "object"
        ? (o.rapidTests as Record<string, string>)
        : undefined,
  };
}

export function csvEscapeCell(value: string): string {
  if (value.includes('"') || value.includes(",") || value.includes("\n") || value.includes("\r")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(headers: string[], rows: string[][]): string {
  const lines = [
    headers.map(csvEscapeCell).join(","),
    ...rows.map((row) => row.map(csvEscapeCell).join(",")),
  ];
  return lines.join("\r\n");
}
