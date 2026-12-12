import type { AdminReport } from "./adminReports";

export async function createAdminReportWorkbook(report: AdminReport) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "KANAKU";
  workbook.created = new Date(report.generatedAt);
  workbook.subject = "Browser-local sandbox report — not real collected revenue";
  for (const table of report.tables) {
    const sheet = workbook.addWorksheet(table.name);
    sheet.addRow(["KANAKU · SANDBOX REPORT"]);
    sheet.addRow([`${report.period} · ${report.role === "owner" ? "Owner admin" : "Developer (restricted)"}`]);
    sheet.addRow(["Simulated billing only. Browser-local data, not verified revenue."]);
    sheet.addRow([]);
    for (const row of [1, 2, 3]) sheet.mergeCells(row, 1, row, table.columns.length);
    sheet.getRow(1).font = { bold: true, size: 16, color: { argb: "FF007F78" } };
    sheet.getRow(1).height = 26;
    sheet.getRow(3).height = 30;
    const header = sheet.addRow(table.columns);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A1628" } };
    table.rows.forEach(row => sheet.addRow(row));
    if (!table.rows.length) sheet.addRow(["No records in this reporting scope."]);
    sheet.views = [{ state: "frozen", ySplit: 5 }];
    sheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + table.rows.length, column: table.columns.length } };
    sheet.columns.forEach((column, index) => {
      column.width = table.columns[index] === "Detail" ? 75 : 28;
      column.alignment = { vertical: "top", wrapText: true };
      if (/INR/.test(table.columns[index])) column.numFmt = '#,##0.00';
    });
    sheet.eachRow(row => {
      if (row.number < 6) return;
      let lines = 1;
      row.eachCell((cell, column) => {
        lines = Math.max(lines, Math.ceil(String(cell.value ?? "").length / ((sheet.getColumn(column).width ?? 28) - 3)));
      });
      row.height = Math.min(180, Math.max(22, lines * 16));
    });
  }
  return workbook;
}

export async function downloadAdminExcel(report: AdminReport, filename: string) {
  const workbook = await createAdminReportWorkbook(report);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
