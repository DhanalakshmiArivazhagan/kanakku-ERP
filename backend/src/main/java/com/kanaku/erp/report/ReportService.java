package com.kanaku.erp.report;

import com.kanaku.erp.entity.*;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import com.lowagie.text.Document;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

@Service
public class ReportService {

    private final TripRepository tripRepo;
    private final EquipmentPurchaseRepository equipRepo;
    private final TransactionRepository txRepo;
    private final AccessGuard accessGuard;

    public ReportService(
            TripRepository tripRepo,
            EquipmentPurchaseRepository equipRepo,
            TransactionRepository txRepo,
            AccessGuard accessGuard) {
        this.tripRepo = tripRepo;
        this.equipRepo = equipRepo;
        this.txRepo = txRepo;
        this.accessGuard = accessGuard;
    }

    public Map<String, Object> vesselSummary(Long vesselId, LocalDate from, LocalDate to) {
        accessGuard.requirePermission("report.export");
        VesselEntity vessel = accessGuard.requireVesselRead(vesselId, "REPORTS");

        List<TripEntity> trips = (from != null && to != null)
                ? tripRepo.findByVesselIdAndEndDateBetween(vesselId, from, to)
                : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId);

        BigDecimal totalFishSold = BigDecimal.ZERO;
        BigDecimal totalFuel = BigDecimal.ZERO;
        BigDecimal totalIce = BigDecimal.ZERO;
        BigDecimal totalRation = BigDecimal.ZERO;
        BigDecimal totalCommission = BigDecimal.ZERO;
        BigDecimal totalNet = BigDecimal.ZERO;
        BigDecimal totalOwnerShare = BigDecimal.ZERO;
        BigDecimal totalWorkersShare = BigDecimal.ZERO;

        for (TripEntity t : trips) {
            totalFishSold = totalFishSold.add(nz(t.getFishSoldAmount()));
            totalFuel = totalFuel.add(nz(t.getFuelCost()));
            totalIce = totalIce.add(nz(t.getIceCost()));
            totalRation = totalRation.add(nz(t.getRationTotal()));
            totalCommission = totalCommission.add(nz(t.getCommissionAmount()));
            totalNet = totalNet.add(nz(t.getNetAfterDeductions()));
            totalOwnerShare = totalOwnerShare.add(nz(t.getOwnerShare()));
            totalWorkersShare = totalWorkersShare.add(nz(t.getWorkersShare()));
        }

        List<EquipmentPurchaseEntity> equipment = equipRepo.findByVesselIdOrderByPurchaseDateDescIdDesc(vesselId);
        BigDecimal totalEquipment = equipment.stream()
                .map(EquipmentPurchaseEntity::getCost)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return Map.ofEntries(
                Map.entry("vesselId", String.valueOf(vessel.getId())),
                Map.entry("vesselName", vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName()),
                Map.entry("category", vessel.getCategory()),
                Map.entry("tripCount", trips.size()),
                Map.entry("totalFishSold", totalFishSold),
                Map.entry("totalFuel", totalFuel),
                Map.entry("totalIce", totalIce),
                Map.entry("totalRation", totalRation),
                Map.entry("totalCommission", totalCommission),
                Map.entry("totalNet", totalNet),
                Map.entry("totalOwnerShare", totalOwnerShare),
                Map.entry("totalWorkersShare", totalWorkersShare),
                Map.entry("totalEquipment", totalEquipment),
                Map.entry("netProfitAfterEquipment", totalOwnerShare.subtract(totalEquipment))
        );
    }

    public byte[] exportTripsCsv(Long vesselId, LocalDate from, LocalDate to) {
        accessGuard.requirePermission("report.export");
        accessGuard.requireVesselRead(vesselId, "REPORTS");
        List<TripEntity> trips = (from != null && to != null)
                ? tripRepo.findByVesselIdAndEndDateBetween(vesselId, from, to)
                : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId);
        StringBuilder sb = new StringBuilder("Trip#,Start,End,Days,Workers,FishSold,Fuel,Ice,Ration,Commission,Net,OwnerShare,WorkersShare\n");
        for (TripEntity t : trips) {
            sb.append(csv(t.getTripNumber())).append(',')
              .append(t.getStartDate()).append(',')
              .append(t.getEndDate()).append(',')
              .append(t.getDays()).append(',')
              .append(t.getWorkers()).append(',')
              .append(nz(t.getFishSoldAmount())).append(',')
              .append(nz(t.getFuelCost())).append(',')
              .append(nz(t.getIceCost())).append(',')
              .append(nz(t.getRationTotal())).append(',')
              .append(nz(t.getCommissionAmount())).append(',')
              .append(nz(t.getNetAfterDeductions())).append(',')
              .append(nz(t.getOwnerShare())).append(',')
              .append(nz(t.getWorkersShare())).append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] exportTripsXlsx(Long vesselId, LocalDate from, LocalDate to) {
        accessGuard.requirePermission("report.export");
        VesselEntity vessel = accessGuard.requireVesselRead(vesselId, "REPORTS");
        List<TripEntity> trips = (from != null && to != null)
                ? tripRepo.findByVesselIdAndEndDateBetween(vesselId, from, to)
                : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId);
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Trips");
            Row header = sheet.createRow(0);
            String[] cols = {"Trip#", "Start", "End", "Days", "Workers", "Fish Sold", "Fuel", "Ice", "Ration", "Commission", "Net", "Owner Share", "Workers Share"};
            for (int i = 0; i < cols.length; i++) header.createCell(i).setCellValue(cols[i]);
            int r = 1;
            for (TripEntity t : trips) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(t.getTripNumber());
                row.createCell(1).setCellValue(String.valueOf(t.getStartDate()));
                row.createCell(2).setCellValue(String.valueOf(t.getEndDate()));
                row.createCell(3).setCellValue(t.getDays() != null ? t.getDays() : 0);
                row.createCell(4).setCellValue(t.getWorkers() != null ? t.getWorkers() : 0);
                row.createCell(5).setCellValue(nz(t.getFishSoldAmount()).doubleValue());
                row.createCell(6).setCellValue(nz(t.getFuelCost()).doubleValue());
                row.createCell(7).setCellValue(nz(t.getIceCost()).doubleValue());
                row.createCell(8).setCellValue(nz(t.getRationTotal()).doubleValue());
                row.createCell(9).setCellValue(nz(t.getCommissionAmount()).doubleValue());
                row.createCell(10).setCellValue(nz(t.getNetAfterDeductions()).doubleValue());
                row.createCell(11).setCellValue(nz(t.getOwnerShare()).doubleValue());
                row.createCell(12).setCellValue(nz(t.getWorkersShare()).doubleValue());
            }
            wb.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate XLSX report for " + vessel.getName(), ex);
        }
    }

    public byte[] exportTripsPdf(Long vesselId, LocalDate from, LocalDate to) {
        accessGuard.requirePermission("report.export");
        VesselEntity vessel = accessGuard.requireVesselRead(vesselId, "REPORTS");
        List<TripEntity> trips = (from != null && to != null)
                ? tripRepo.findByVesselIdAndEndDateBetween(vesselId, from, to)
                : tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId);
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document();
            PdfWriter.getInstance(doc, out);
            doc.open();
            doc.add(new Paragraph("KANAKU ERP - Vessel Trip Report: " + (vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName())));
            doc.add(new Paragraph("Category: " + vessel.getCategory() + " | Total Trips: " + trips.size()));
            doc.add(new Paragraph(" "));
            PdfPTable table = new PdfPTable(6);
            table.addCell("Trip#");
            table.addCell("Dates");
            table.addCell("Fish Sold");
            table.addCell("Net");
            table.addCell("Owner Share");
            table.addCell("Workers Share");
            for (TripEntity t : trips) {
                table.addCell(t.getTripNumber());
                table.addCell(t.getStartDate() + " - " + t.getEndDate());
                table.addCell(nz(t.getFishSoldAmount()).toPlainString());
                table.addCell(nz(t.getNetAfterDeductions()).toPlainString());
                table.addCell(nz(t.getOwnerShare()).toPlainString());
                table.addCell(nz(t.getWorkersShare()).toPlainString());
            }
            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate PDF report", ex);
        }
    }

    public Map<String, Object> monthlyReport(Long vesselId, int year) {
        accessGuard.requirePermission("report.export");
        VesselEntity vessel = accessGuard.requireVesselRead(vesselId, "REPORTS");
        LocalDate from = LocalDate.of(year, 1, 1);
        LocalDate to = LocalDate.of(year, 12, 31);
        List<TripEntity> trips = tripRepo.findByVesselIdAndEndDateBetween(vesselId, from, to);

        List<Map<String, Object>> months = new ArrayList<>();
        for (int m = 1; m <= 12; m++) {
            final int monthNum = m;
            List<TripEntity> monthTrips = trips.stream()
                    .filter(t -> t.getEndDate() != null && t.getEndDate().getMonthValue() == monthNum)
                    .toList();
            months.add(aggregateTrips(String.format("%04d-%02d", year, m), monthTrips));
        }
        return Map.of(
                "vesselId", String.valueOf(vessel.getId()),
                "vesselName", vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName(),
                "year", year,
                "months", months
        );
    }

    public Map<String, Object> yearlyReport(Long vesselId) {
        accessGuard.requirePermission("report.export");
        VesselEntity vessel = accessGuard.requireVesselRead(vesselId, "REPORTS");
        List<TripEntity> trips = tripRepo.findByVesselIdOrderByStartDateDescIdDesc(vesselId);

        Map<Integer, List<TripEntity>> byYear = new TreeMap<>(Comparator.reverseOrder());
        for (TripEntity t : trips) {
            if (t.getEndDate() != null) {
                byYear.computeIfAbsent(t.getEndDate().getYear(), k -> new ArrayList<>()).add(t);
            }
        }
        List<Map<String, Object>> years = new ArrayList<>();
        for (var entry : byYear.entrySet()) {
            years.add(aggregateTrips(String.valueOf(entry.getKey()), entry.getValue()));
        }
        return Map.of(
                "vesselId", String.valueOf(vessel.getId()),
                "vesselName", vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName(),
                "years", years
        );
    }

    private Map<String, Object> aggregateTrips(String period, List<TripEntity> trips) {
        BigDecimal fishSold = BigDecimal.ZERO;
        BigDecimal fuel = BigDecimal.ZERO;
        BigDecimal ice = BigDecimal.ZERO;
        BigDecimal ration = BigDecimal.ZERO;
        BigDecimal commission = BigDecimal.ZERO;
        BigDecimal net = BigDecimal.ZERO;
        BigDecimal ownerShare = BigDecimal.ZERO;
        BigDecimal workersShare = BigDecimal.ZERO;
        for (TripEntity t : trips) {
            fishSold = fishSold.add(nz(t.getFishSoldAmount()));
            fuel = fuel.add(nz(t.getFuelCost()));
            ice = ice.add(nz(t.getIceCost()));
            ration = ration.add(nz(t.getRationTotal()));
            commission = commission.add(nz(t.getCommissionAmount()));
            net = net.add(nz(t.getNetAfterDeductions()));
            ownerShare = ownerShare.add(nz(t.getOwnerShare()));
            workersShare = workersShare.add(nz(t.getWorkersShare()));
        }
        return Map.ofEntries(
                Map.entry("period", period),
                Map.entry("tripCount", trips.size()),
                Map.entry("fishSold", fishSold),
                Map.entry("fuelCost", fuel),
                Map.entry("iceCost", ice),
                Map.entry("rationTotal", ration),
                Map.entry("commission", commission),
                Map.entry("net", net),
                Map.entry("ownerShare", ownerShare),
                Map.entry("workersShare", workersShare)
        );
    }

    private String csv(String v) {
        if (v == null) return "";
        if (v.startsWith("=") || v.startsWith("+") || v.startsWith("-") || v.startsWith("@")) {
            v = "'" + v;
        }
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }

    private BigDecimal nz(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
