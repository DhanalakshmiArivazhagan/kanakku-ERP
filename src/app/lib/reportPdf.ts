import type { Trip, EquipmentPurchase, Vessel } from "../components/types";
import { loadBrandImages } from "./brand";
import { preparePDFFonts } from "./pdfAssets";

type Row = [string, string];
export type ReportSection = { title: string; rows: Row[] };
export async function downloadBrandedPDF(sections: ReportSection[], title: string, filename: string) {
  const blob = await createBrandedPDF(sections, title);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); }
  // Give mobile browsers time to consume the generated PDF before cleanup.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
const amount = (value: number) => `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const sum = (trips: Trip[], key: keyof Trip) => trips.reduce((total, trip) => total + (typeof trip[key] === "number" ? trip[key] as number : 0), 0);
export function reportSections(trips: Trip[], extras: EquipmentPurchase[], vessel?: Vessel): ReportSection[] {
  const revenue = sum(trips, "fishSoldAmount");
  const net = sum(trips, "netAfterDeductions");
  const extraCost = extras.reduce((total, item) => total + item.cost, 0);
  const totalUsage = revenue - net;
  const sections: ReportSection[] = [
    { title: "Business summary", rows: [
      ["Vessel / category", vessel ? `${vessel.displayName} · ${vessel.category}` : "Not recorded"], ["Registration", vessel?.regNumber || "Not recorded"],
      ["Trips / days at sea", `${trips.length} trips / ${sum(trips, "days")} days`], ["Fish-sale revenue", amount(revenue)], ["Total trip expenditure", amount(totalUsage)],
      ["Profitable trip surplus", amount(trips.reduce((total, trip) => total + Math.max(0, trip.netAfterDeductions), 0))], ["Loss-making trip deficit", amount(trips.reduce((total, trip) => total + Math.max(0, -trip.netAfterDeductions), 0))],
      [net >= 0 ? "Net trip profit" : "Net trip loss", amount(Math.abs(net))], ["Owner allocation", amount(sum(trips, "ownerShare"))], ["Crew allocation", amount(sum(trips, "workersShare"))],
      ["Yearly extras (outside trips)", amount(extraCost)], ["Total expenditure including extras", amount(totalUsage + extraCost)], [net - extraCost >= 0 ? "Surplus after listed extras" : "Deficit after listed extras", amount(Math.abs(net - extraCost))],
    ] },
    { title: "Expense & usage totals", rows: [
      ["Fuel / ice cost", `${amount(sum(trips, "fuelCost"))} / ${amount(sum(trips, "iceCost"))}`], ["Diesel / petrol usage", `${sum(trips, "dieselLitres")} litres / ${sum(trips, "petrolLitres")} litres`], ["Kerosene / ice usage", `${sum(trips, "kerosineCans")} cans / ${sum(trips, "iceBlocks")} blocks`],
      ["Ration including BETA", amount(sum(trips, "rationTotal"))], ["BETA line items", amount(trips.reduce((total, trip) => total + (trip.rationItems ?? []).filter(item => /^(beta|betta)$/i.test(item.label.trim())).reduce((subtotal, item) => subtotal + item.amount, 0), 0))],
      ["Manpower agent fees", amount(sum(trips, "manpowerAgentFee"))], ["Harbour commission", amount(sum(trips, "commissionAmount"))], ["Harbour paid / pending", `${amount(trips.filter(trip => trip.harbourPaid).reduce((total, trip) => total + trip.commissionAmount, 0))} / ${amount(trips.filter(trip => !trip.harbourPaid).reduce((total, trip) => total + trip.commissionAmount, 0))}`],
      ["Travel / miscellaneous", `${amount(sum(trips, "travelExpenditure"))} / ${amount(sum(trips, "miscExpenses"))}`],
      ["Accounting notes", "Fuel and ice are trip advances already deducted from sale proceeds. Crew/owner allocations are not deducted again. Equipment extras are shown separately. Salary allocations do not prove payment. Missing historical fields are not reconstructed."],
    ] },
  ];
  for (const trip of [...trips].sort((left, right) => left.startDate.localeCompare(right.startDate))) {
    const knownExpenses = trip.fuelCost + trip.iceCost + trip.rationTotal + trip.commissionAmount + trip.travelExpenditure + trip.miscExpenses + (trip.manpowerAgentFee ?? 0);
    const remainder = Math.round((trip.fishSoldAmount - trip.netAfterDeductions - knownExpenses) * 100) / 100;
    sections.push({ title: `Trip #${trip.tripNumber} · ${trip.startDate} → ${trip.endDate}`, rows: [
      ["Trip ID / vessel ID", `${trip.id} / ${trip.vesselId}`], ["Dates / duration", `${trip.startDate} to ${trip.endDate} · ${trip.days} days`], ["Workers / owners", `${trip.workers} / ${trip.owners}`],
      ["Crew attendance", trip.crewMembers ? trip.crewMembers.map(member => `${member.name} (${member.role})`).join(", ") || "No crew listed" : "Names not recorded for this older trip"],
      ["Fish-sale proceeds", amount(trip.fishSoldAmount)],
      ["Diesel usage × unit price", `${trip.dieselLitres ?? 0} L × ${amount(trip.dieselPricePerLitre ?? 0)}`], ["Kerosene usage × unit price", `${trip.kerosineCans ?? 0} cans × ${amount(trip.kerosinePricePerCan ?? 0)}`], ["Petrol usage × unit price", `${trip.petrolLitres ?? 0} L × ${amount(trip.petrolPricePerLitre ?? 0)}`], ["Total fuel advance", amount(trip.fuelCost)], ["Ice usage × unit price", `${trip.iceBlocks ?? 0} blocks × ${amount(trip.icePricePerBlock ?? 0)}`], ["Ice advance", amount(trip.iceCost)],
      ...((trip.rationItems ?? []).map(item => [`${trip.rationTitle || "Ration"} · ${item.label}`, amount(item.amount)] as Row)), ["Ration total (includes BETA)", amount(trip.rationTotal)],
      ["Manpower agent", trip.manpowerAgentName || "Not recorded"], ["Agent fee", trip.manpowerAgentFee === undefined ? "Not separately recorded in this older trip" : amount(trip.manpowerAgentFee)],
      ["Harbour rate / commission", trip.harbourCommissionType === "fixed" ? `Fixed / ${amount(trip.commissionAmount)}` : `${trip.harbourCommissionPct}% / ${amount(trip.commissionAmount)}`], ["Harbour payment status", trip.harbourPaid ? "Paid" : "Pending"], ["Travel", amount(trip.travelExpenditure)], ["Miscellaneous", amount(trip.miscExpenses)],
      ...(remainder ? [["Other / unreconciled legacy deductions", amount(remainder)] as Row] : []), ["Total trip expenditure", amount(trip.fishSoldAmount - trip.netAfterDeductions)], [trip.netAfterDeductions >= 0 ? "Trip profit" : "Trip loss", amount(Math.abs(trip.netAfterDeductions))],
      ["Distribution rule", trip.vallam_perShare === undefined ? `BOAT: owners ${trip.ownerPct}% / workers ${trip.workerPct}%` : `VALLAM: equal worker shares; engine ${trip.vallam_engineShares ?? 1}, vessel ${trip.vallam_vallamShares ?? 1}, owner extra ${trip.vallam_ownerExtraShares ?? 1}`], ["Owners total / each", `${amount(trip.ownerShare)} / ${amount(trip.perOwnerShare)}`], ["Workers total / each", `${amount(trip.workersShare)} / ${amount(trip.perWorkerShare)}`],
      ...(trip.vallam_perShare === undefined ? [] : [["VALLAM equal share value", amount(trip.vallam_perShare)] as Row]),
    ] });
  }
  sections.push({ title: "Yearly equipment & capital extras · outside trip expenses", rows: extras.length ? extras.flatMap(item => [[`${item.date} · ${item.name}`, amount(item.cost)], ["Category / frequency / record ID", `${item.category} / ${item.frequency} / ${item.id}`]] as Row[]) : [["Equipment extras", "None in this report. Monthly exports exclude yearly extras; yearly exports include recorded purchases for the selected year."]] });
  return sections;
}

export async function createReportPDF(trips: Trip[], extras: EquipmentPurchase[], period: string, vessel?: Vessel): Promise<Blob> {
  return createBrandedPDF(reportSections(trips, extras, vessel), period);
}

export async function createBrandedPDF(sections: ReportSection[], period: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const [brand] = await Promise.all([
    loadBrandImages().catch(() => null),
    preparePDFFonts(document.fonts),
  ]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  const generated = new Date().toLocaleString("en-IN");
  const width = 794; const height = 1123; const margin = 42; const bottom = 1052;
  const canvas = document.createElement("canvas"); canvas.width = width * 2; canvas.height = height * 2;
  const context = canvas.getContext("2d"); if (!context) throw new Error("PDF rendering is unavailable in this browser.");
  context.scale(2, 2);
  const pages: string[] = [];
  let cursor = 0;
  const font = (size: number, weight = 500) => { context.font = `${weight} ${size}px Nunito, "Kanaku Tamil", "Kanaku Malayalam", sans-serif`; };
  const wrap = (value: string, maxWidth: number) => {
    const lines: string[] = []; let line = "";
    for (const character of Array.from(value)) {
      if (character === "\n") { lines.push(line); line = ""; }
      else if (line && context.measureText(line + character).width > maxWidth) {
        const space = line.lastIndexOf(" ");
        if (space > 0) { lines.push(line.slice(0, space)); line = (line.slice(space + 1) + character).trimStart(); }
        else { lines.push(line); line = character; }
      } else line += character;
    }
    if (line || !lines.length) lines.push(line); return lines;
  };
  const startPage = () => {
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, width, height);
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, width, 105);
    if (brand) {
      const logoWidth = 275;
      const logoHeight = logoWidth * brand.logo.naturalHeight / brand.logo.naturalWidth;
      context.drawImage(brand.logo, margin, (103 - logoHeight) / 2, logoWidth, logoHeight);
    } else {
      font(31, 900); context.fillStyle = "#0A2540"; context.fillText("KANAKU", margin, 49);
      font(12, 700); context.fillStyle = "#007f78"; context.fillText("Your Vessel. Our Accounts.", margin, 74);
    }
    context.fillStyle = "#00B4A6"; context.fillRect(0, 103, width, 3);
    font(12, 700); context.fillStyle = "#0A1628"; context.fillText(period, 420, 47);
    font(10); context.fillStyle = "#4a6080"; context.fillText(`Generated: ${generated}`, 420, 70);
    cursor = 133;
  };
  const finishPage = () => {
    context.strokeStyle = "#d6e0eb"; context.beginPath(); context.moveTo(margin, 1070); context.lineTo(width - margin, 1070); context.stroke();
    font(10); context.fillStyle = "#4a6080"; context.fillText("KANAKU · Recorded accounting data · Amounts in INR", margin, 1091); context.fillText(`Page ${pages.length + 1}`, width - 90, 1091);
    pages.push(canvas.toDataURL("image/jpeg", 0.94));
  };
  startPage();
  for (const section of sections) {
    font(16, 800); const titleLines = wrap(section.title, width - margin * 2);
    if (cursor + titleLines.length * 23 + 65 > bottom) { finishPage(); startPage(); }
    font(16, 800);
    context.fillStyle = "#007f78";
    for (const line of titleLines) { context.fillText(line, margin, cursor); cursor += 23; }
    cursor += 5;
    for (const [label, value] of section.rows) {
      font(12, 700); const labels = wrap(label, 235); font(12); const values = wrap(value, 438);
      const lineCount = Math.max(labels.length, values.length);
      for (let index = 0; index < lineCount; index++) {
        if (cursor + 26 > bottom) { finishPage(); startPage(); font(12, 800); context.fillStyle = "#007f78"; context.fillText("Continued · " + section.title.slice(0, 75), margin, cursor); cursor += 26; }
        font(12, 700); context.fillStyle = "#4a6080"; context.fillText(labels[index] ?? "", margin + 6, cursor + 15);
        font(12); context.fillStyle = "#0A1628"; context.fillText(values[index] ?? "", margin + 260, cursor + 15);
        cursor += 19;
      }
      cursor += 7; context.strokeStyle = "#e5ebf2"; context.beginPath(); context.moveTo(margin, cursor); context.lineTo(width - margin, cursor); context.stroke(); cursor += 7;
    }
    cursor += 22;
  }
  finishPage();
  pages.forEach((page, index) => { if (index) pdf.addPage(); pdf.addImage(page, "JPEG", 0, 0, 595.28, 841.89); });
  pdf.setProperties({ title: `KANAKU ${period}`, subject: "Vessel accounts and recorded transactions", author: "KANAKU" });
  return pdf.output("blob");
}
